import pytest

from ingestlib.mapping import control_totals, map_tables
from ingestlib.parse import AMBIGUOUS, EXACT, FAILED
from ingestlib.templates import TemplateError, get_template, load_templates, resolve_params

SOURCE = {'doc_id': 'test-doc-00000000', 'title': 'Test PBB', 'issuer': 'County Government of Nyamira', 'date': '2025-07',
          'url': None, 'sha256': '0' * 64, 'file_name': 'test.pdf'}

PBB_TABLE = {'page': 43, 'table_index': 0, 'method': 'table', 'rows': [
    ['Sub-County', 'Ward', 'Project', 'Budget'],
    ['Borabu', 'Esise Ward', 'Construction of Esise ECDE classroom', 'Kshs 2,500,000'],
    ['', '', 'Purchase of avocado seedlings', '500,000'],
    ['Borabu', 'Esisse', 'Fencing of Esise market', '1,000,000.50'],
    ['Borabu', 'Gesusu', 'Water spring protection', '300,000'],
    ['', '', 'Sub-Total', '4,300,000'],
    ['Borabu', 'Mekenene', 'Bridge works', 'abc'],
]}


def test_every_required_template_exists():
    names = set(load_templates())
    assert {'pbb-ward-projects', 'cob-county-summary', 'ngcdf-allocations', 'oag-county-findings', 'table-to-rows'} <= names
    assert get_template('budget-table-18')['name'] == 'pbb-ward-projects'


def test_params_are_checked():
    t = get_template('pbb-ward-projects')
    with pytest.raises(TemplateError):
        resolve_params(t, {'county': 'nyamira'})  # fy missing
    with pytest.raises(TemplateError):
        resolve_params(t, {'county': 'nyamira', 'fy': '2025/27'})
    with pytest.raises(TemplateError):
        resolve_params(t, {'county': 'nairobi', 'fy': '2025/26'})
    assert resolve_params(t, {'county': 'Nyamira', 'fy': '2025/2026'}) == {'county': 'nyamira', 'fy': '2025/26', 'kind': 'budgeted'}


def map_pbb(register, tables=None):
    t = get_template('pbb-ward-projects')
    params = resolve_params(t, {'county': 'nyamira', 'fy': '2025/26', 'department': 'Agriculture'})
    return map_tables(tables or [PBB_TABLE], t, params, register, SOURCE)


def test_pbb_rows_and_flags(register):
    out = map_pbb(register)
    rows = out['rows']
    assert [r['row_id'] for r in rows] == ['r0001', 'r0002', 'r0003', 'r0004', 'r0005']
    r1, r2, r3, r4, r5 = rows
    assert r1['fields']['ward'] == 'esise' and r1['fields']['amount'] == 2_500_000 and r1['confidence']['amount'] == EXACT
    assert r1['raw']['amount'] == 'Kshs 2,500,000'
    # Merged ward cell: carried down, but flagged for the reviewer.
    assert r2['fields']['ward'] == 'esise' and r2['confidence']['ward'] == AMBIGUOUS
    # Close spelling: filled in, flagged.
    assert r3['fields']['ward'] == 'esise' and r3['confidence']['ward'] == AMBIGUOUS
    assert r3['fields']['amount'] == 1_000_001 and r3['amount_recorded']['amount'] == '1000000.5'
    # Not a Nyamira ward: never guessed.
    assert r4['fields']['ward'] is None and r4['confidence']['ward'] == FAILED and r4['raw']['ward'] == 'Gesusu'
    assert r4['suggestions']['ward']
    # Bad amount: failed, raw kept.
    assert r5['fields']['amount'] is None and r5['confidence']['amount'] == FAILED and r5['raw']['amount'] == 'abc'
    reasons = [s['reason'] for s in out['skipped']]
    assert any('header' in x for x in reasons) and any('total' in x for x in reasons)
    total = next(s for s in out['skipped'] if 'total' in s['reason'])
    assert total['printed_amounts'] == [4_300_000]


def test_provenance_on_every_row(register):
    for r in map_pbb(register)['rows']:
        assert r['source_document']['sha256'] and r['source_document']['title']
        assert r['page'] == 43 and r['table_index'] == 0 and isinstance(r['row_index'], int)
        assert r['verification_status'] == 'OFFICIAL_RECORD'
        assert r['target_table'] == 'budget_line' and r['target_file'] == 'src/data/wardspend.json'
        assert set(r['confidence']) == set(r['fields'])
        assert r['fields']['fy'] == '2025/26' and r['fields']['county'] == 'nyamira'
        assert all(c in (EXACT, AMBIGUOUS, FAILED) for c in r['confidence'].values())


def test_cob_keeps_only_our_counties_each_on_its_own(register):
    t = get_template('cob-county-summary')
    params = resolve_params(t, {'fy': '2024/25'})
    table = {'page': 9, 'table_index': 0, 'method': 'table', 'rows': [
        ['County', 'Budget', 'Expenditure', 'Absorption'],
        ['Kakamega', '18,000.00', '15,000.00', '83.3%'],
        ['Kisii', '12,904.50', '10,500.10', '81.4%'],
        ['Nyamira', '7,420.10', '5,650.00', '76.1%'],
        ['Nyamra', '1.0', '1.0', '1%'],
        ['Total', '38,324.60', '31,150.10', '81%'],
    ]}
    out = map_tables([table], t, params, register, SOURCE)
    rows = out['rows']
    by_county = {r['fields']['county']: r for r in rows if r['confidence'].get('county') == EXACT}
    assert by_county['kisii']['fields']['budget'] == 12_904_500_000
    assert by_county['kisii']['target_file'] == 'src/data/counties/kisii/money.json'
    assert by_county['nyamira']['fields']['spent'] == 5_650_000_000
    assert by_county['nyamira']['target_file'] == 'src/data/money.json'
    # A near miss of an own-county name is kept for review (flagged), other counties are skipped.
    assert any(r['raw']['county'] == 'Nyamra' and r['confidence']['county'] != EXACT for r in rows)
    assert not any(r['raw'].get('county') == 'Kakamega' for r in rows)
    assert any('not Kisii or Nyamira' in s['reason'] for s in out['skipped'])


def test_never_summed_across_counties(register):
    t = get_template('cob-county-summary')
    params = resolve_params(t, {'fy': '2024/25'})
    table = {'page': 9, 'table_index': 0, 'method': 'table', 'rows': [
        ['Kisii', '100', '90', '90%'], ['Nyamira', '50', '40', '80%']]}
    totals = control_totals(map_tables([table], t, params, register, SOURCE)['rows'])
    assert totals == {
        'kisii | 2024/25 | budget': 100_000_000, 'kisii | 2024/25 | spent': 90_000_000,
        'nyamira | 2024/25 | budget': 50_000_000, 'nyamira | 2024/25 | spent': 40_000_000,
    }
    assert not any(v == 150_000_000 for v in totals.values())


def test_ngcdf_county_from_constituency(register):
    t = get_template('ngcdf-allocations')
    table = {'page': 2, 'table_index': 0, 'method': 'table', 'rows': [
        ['Constituency', 'FY', 'Amount'], ['Borabu', '2019/2020', '137,088,879'], ['Bonchari', '2019/20', '1,000'],
        ['Kitutu Masaba CDF', '2019/20', '5']]}
    rows = map_tables([table], t, resolve_params(t, {}), register, SOURCE)['rows']
    assert rows[0]['fields'] == {'constituency': 'Borabu', 'fy': '2019/20', 'amountKsh': 137088879, 'county': 'nyamira'}
    assert rows[1]['fields']['county'] == 'kisii'
    assert rows[2]['fields']['constituency'] == 'Kitutu Masaba'


def test_audit_rows_are_audit_findings(register):
    t = get_template('oag-county-findings')
    params = resolve_params(t, {'county': 'nyamira', 'fy': '2023/24', 'entity': 'County Executive'})
    table = {'page': 12, 'table_index': 0, 'method': 'table', 'rows': [
        ['Para', 'Finding', 'Amount', 'Summary'],
        ['1.2', 'Unsupported pending bills', 'Kshs.12,500,000', 'Pending bills were not supported.']]}
    r = map_tables([table], t, params, register, SOURCE)['rows'][0]
    assert r['verification_status'] == 'AUDIT_FINDING' and r['target_table'] == 'audit_finding'
    assert r['fields']['amountKsh'] == 12_500_000 and r['fields']['ward'] is None and r['fields']['section'] == 'other'


def test_generic_table_to_rows(register):
    t = get_template('table-to-rows')
    params = resolve_params(t, {'money_columns': '1'})
    table = {'page': 1, 'table_index': 0, 'method': 'table', 'rows': [['Item', 'Cost (KSh)'], ['Desks', '12,000']]}
    r = map_tables([table], t, params, register, SOURCE)['rows'][0]
    assert r['fields'] == {'item': 'Desks', 'cost_ksh': '12,000', 'cost_ksh_kes': 12000}
    assert r['target_file'] is None and r['verification_status'] == 'OFFICIAL_RECORD'


def test_ocr_values_always_need_checking(register):
    table = dict(PBB_TABLE, method='ocr')
    rows = map_pbb(register, [table])['rows']
    assert rows[0]['confidence']['amount'] == AMBIGUOUS and rows[0]['confidence']['ward'] == AMBIGUOUS


def test_cob_table_2_5_reads_the_ten_column_layout(register):
    # Layout of Table 2.5 in the CoB FY 2024/25 report (PDF page 53): rec, dev, total for budget and expenditure, then three rates.
    t = get_template('cob-county-table-2-5')
    assert get_template('cob-table-2.5')['name'] == 'cob-county-table-2-5'
    params = resolve_params(t, {'fy': '2024/25'})
    table = {'page': 53, 'table_index': 0, 'method': 'table', 'rows': [
        ['County', 'Budget Estimates (Kshs.Million', None, None, 'Expenditure (Kshs.Million)', None, None, 'Rec.', 'Dev.', 'Overall'],
        [None, 'Rec', 'Dev', 'Total', 'Rec', 'Dev', 'Total', None, None, None],
        [None, 'A', 'B', 'C=A+B', 'D', 'E', 'F=D+E', 'G=D/A 100', 'H=E/B 100', 'I=F/C 100'],
        ['Garissa', '7,343.73', '4,662.07', '12,005.81', '6,774.24', '3,130.21', '9,904.45', '92', '67', '82'],
        ['Kisii', '9,009.24', '6,146.12', '15,155.35', '7,506.99', '2,456.17', '9,963.15', '83', '40', '66'],
        ['Nyamira', '5,232.29', '2,870.61', '8,102.90', '4,604.62', '1,052.12', '5,656.74', '88', '37', '70'],
    ]}
    rows = map_tables([table], t, params, register, SOURCE)['rows']
    by = {r['fields']['county']: r for r in rows}
    assert set(by) == {'kisii', 'nyamira'}
    assert by['kisii']['fields']['budget'] == 15_155_350_000 and by['kisii']['fields']['spent'] == 9_963_150_000
    assert by['kisii']['fields']['absorption'] == 66
    assert by['kisii']['target_file'] == 'src/data/counties/kisii/money.json'
    assert by['nyamira']['target_file'] == 'src/data/money.json'
    totals = control_totals(rows)
    assert not any(v == 15_155_350_000 + 8_102_900_000 for v in totals.values()), 'never summed across counties'


def test_kisii_targets_for_ward_projects_ngcdf_and_audit(register):
    for name, file in [('pbb-ward-projects', 'src/data/counties/kisii/wardspend.json'),
                       ('ngcdf-allocations', 'src/data/counties/kisii/ngcdf.json'),
                       ('oag-county-findings', 'src/data/counties/kisii/audit.json')]:
        t = get_template(name)
        assert t['target']['per_county_file']['kisii'] == file
        assert t['target']['per_county_file']['nyamira'] == t['target']['file']


def test_ngcdf_board_feed_json_is_read_as_a_table(tmp_path, register):
    import json
    from ingestlib.extract import extract_tables
    feed = {'PAYLOAD': [{'Allocations': 'BONCHARI'}, {'Amount': '182,982,585.00', 'FY': '2025/2026'}, {'Amount': '109,040,875.50', 'FY': '2018/2019'}]}
    path = tmp_path / 'NGCDF_allocations_Bonchari_constid261.json'
    path.write_text(json.dumps(feed), encoding='utf8')
    tables, _ = extract_tables(path, '1')
    t = get_template('ngcdf-allocations')
    rows = map_tables(tables, t, resolve_params(t, {'county': 'kisii'}), register, SOURCE)['rows']
    assert [r['fields']['fy'] for r in rows] == ['2025/26', '2018/19']
    assert rows[0]['fields'] == {'constituency': 'Bonchari', 'fy': '2025/26', 'amountKsh': 182982585, 'county': 'kisii'}
    assert rows[1]['amount_recorded'] == {'amountKsh': '109040875.5'}
    assert rows[0]['extraction_method'] == 'api-json' and rows[0]['target_file'] == 'src/data/counties/kisii/ngcdf.json'
