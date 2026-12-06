import json
import subprocess
import sys

import pytest

import ingest
from conftest import REPO, make_pdf
from ingestlib.assist import suggest
from ingestlib.extract import parse_pages, split_layout_lines
from ingestlib.review_queue import ReviewError, decide, fix_field, load_batch, pending_summary
from ingestlib.templates import get_template

# A synthetic PBB ward-projects page. FY 2030/31 has no published ward totals, so a dry-run merge is clean.
PBB_ROWS = [
    ['Sub-County', 'Ward', 'Project', 'Budget'],
    ['Borabu', 'Esise', 'Construction of Esise test classroom', 'Kshs 2,500,000'],
    ['', '', 'Purchase of test avocado seedlings', '500,000'],
    ['Borabu', 'Mekenene', 'Test borehole', '1,200,000.00'],
    ['Borabu', 'Gesusu', 'Not a Nyamira ward', '300,000'],
    ['Borabu', 'Esisse', 'Fencing of test market', '750,000'],
    ['', '', 'Sub-Total', '5,250,000'],
]


def extract(tmp_path, by='ed1', rows=PBB_ROWS, fy='2030/31', county='nyamira'):
    pdf = make_pdf(tmp_path / 'synthetic-pbb.pdf', [rows])
    code = ingest.main(['extract', str(pdf), '--template', 'pbb-ward-projects', '--pages', '1', '--by', by,
                        '--param', f'county={county}', '--param', f'fy={fy}', '--param', 'department=Test Department',
                        '--title', 'Synthetic PBB (test)', '--issuer', 'Test issuer', '--date', '2030-07'])
    assert code in (None, 0)
    [summary] = pending_summary()
    return summary['batch']


def test_extract_from_synthetic_pdf(tmp_path, review_tmp):
    batch_id = extract(tmp_path)
    batch = load_batch(batch_id)
    assert (review_tmp / 'inbox' / batch['doc_id']).is_dir()
    assert batch['extracted_by'] == 'ed1' and batch['assist'] == 'off'
    sd = batch['source_document']
    assert len(sd['sha256']) == 64 and sd['title'] == 'Synthetic PBB (test)' and sd['issuer'] == 'Test issuer'
    rows = batch['rows']
    assert len(rows) == 5
    assert rows[0]['fields']['amount'] == 2_500_000 and rows[0]['extraction_method'] == 'table'
    assert rows[0]['page'] == 1 and rows[0]['table_index'] == 0
    assert rows[1]['confidence']['ward'] == 'ambiguous'  # carried down
    assert rows[3]['fields']['ward'] is None and rows[3]['confidence']['ward'] == 'failed'
    assert any('total' in s['reason'] for s in batch['skipped'])
    assert batch['control_totals'] == {'nyamira | 2030/31 | amount': 2_500_000 + 500_000 + 1_200_000 + 300_000 + 750_000}


def test_self_approval_refused(tmp_path, review_tmp):
    batch_id = extract(tmp_path, by='ed1')
    with pytest.raises(ReviewError, match='may not review'):
        decide(batch_id, 'approve', 'ed1')
    with pytest.raises(ReviewError, match='may not review'):
        decide(batch_id, 'reject', 'ed1', reason='x')
    assert ingest.main(['approve', batch_id, '--as', 'ed1']) == 2


def test_solo_founder_is_recorded(tmp_path, review_tmp):
    batch_id = extract(tmp_path, by='founder')
    moved, _left, _ = decide(batch_id, 'approve', 'founder', rows=['r0001'], solo_founder=True)
    assert moved[0]['solo_founder'] is True and moved[0]['reviewed_by'] == 'founder' == moved[0]['extracted_by']
    log = (review_tmp / 'log.jsonl').read_text(encoding='utf-8')
    assert '"solo_founder": true' in log


def test_bulk_approve_takes_only_exact_rows(tmp_path, review_tmp):
    batch_id = extract(tmp_path)
    moved, left, messages = decide(batch_id, 'approve', 'rv2')
    assert [r['row_id'] for r in moved] == ['r0001', 'r0003']
    assert {r['row_id'] for r in left} == {'r0002', 'r0004', 'r0005'}
    assert any('failed' in m for m in messages) and any('ambiguous' in m for m in messages)
    approved = load_batch(batch_id, 'approved')
    assert all(r['reviewed_by'] == 'rv2' and r['extracted_by'] == 'ed1' and r['reviewed_on'] for r in approved['rows'])


def test_failed_rows_need_a_fix_or_reject(tmp_path, review_tmp):
    batch_id = extract(tmp_path)
    moved, _, messages = decide(batch_id, 'approve', 'rv2', rows=['r0004'])
    assert not moved and 'failed' in messages[0]
    template = get_template('pbb-ward-projects')
    with pytest.raises(ReviewError, match='not a ward'):
        fix_field(batch_id, 'r0004', 'ward', 'bomariba', 'rv2', template)  # a Kisii ward in a Nyamira document
    row = fix_field(batch_id, 'r0004', 'ward', 'nyansiongo', 'rv2', template)
    assert row['confidence']['ward'] == 'reviewer_set' and row['edits'][0]['from'] is None
    moved, _, _ = decide(batch_id, 'approve', 'rv2', rows=['r0004'])
    assert moved and moved[0]['fields']['ward'] == 'nyansiongo'
    moved, _, _ = decide(batch_id, 'reject', 'rv2', rows=['r0002'], reason='seedlings line belongs to another ward')
    assert (review_tmp / 'rejected').is_dir() and moved[0]['review_reason']


def test_approve_then_merge_dry_run(tmp_path, review_tmp):
    batch_id = extract(tmp_path)
    decide(batch_id, 'approve', 'rv2', rows=['r0001', 'r0002', 'r0003'])
    approved = load_batch(batch_id, 'approved')
    path = review_tmp / 'approved' / approved['doc_id'] / (batch_id.split('/', 1)[1] + '.json')
    before = (REPO / 'src' / 'data' / 'wardspend.json').read_bytes()
    out = subprocess.run(['node', str(REPO / 'scripts' / 'ingest' / 'merge-approved.mjs'), str(path)],
                         capture_output=True, text=True, cwd=str(REPO))
    assert out.returncode == 0, out.stderr
    assert 'would add 3' in out.stdout and 'Nothing written' in out.stdout
    assert (REPO / 'src' / 'data' / 'wardspend.json').read_bytes() == before


def test_kisii_ward_projects_merge_to_the_kisii_file_dry_run(tmp_path, review_tmp):
    rows = [['Sub-County', 'Ward', 'Project', 'Budget'], ['Bonchari', 'Bomariba', 'Test Kisii project', '100,000']]
    batch_id = extract(tmp_path, rows=rows, county='kisii')
    decide(batch_id, 'approve', 'rv2')
    approved = load_batch(batch_id, 'approved')
    path = review_tmp / 'approved' / approved['doc_id'] / (batch_id.split('/', 1)[1] + '.json')
    out = subprocess.run(['node', str(REPO / 'scripts' / 'ingest' / 'merge-approved.mjs'), str(path)],
                         capture_output=True, text=True, cwd=str(REPO))
    assert out.returncode == 0, out.stderr
    assert 'src/data/counties/kisii/wardspend.json (kisii, wardspend.projects): would add 1' in out.stdout
    assert 'Nothing written' in out.stdout


def test_pdf_inside_repo_is_refused(review_tmp):
    with pytest.raises(SystemExit, match='inside the repo'):
        ingest.resolve_pdf(str(REPO / 'package.json'))


def test_pages_and_layout_helpers():
    assert parse_pages('54-56') == [54, 55, 56]
    assert parse_pages('3,5-6') == [3, 5, 6]
    with pytest.raises(ValueError):
        parse_pages('9-3')
    assert split_layout_lines('Esise    Classroom    1,000\nheading only') == [['Esise', 'Classroom', '1,000']]


def test_assist_is_off_by_default_and_never_changes_fields(monkeypatch, tmp_path):
    rows = [{'row_id': 'r0001', 'fields': {'ward': None}, 'raw': {'ward': 'Esisse'}, 'confidence': {'ward': 'failed'}}]
    assert suggest(rows) is rows and 'assist_suggestions' not in rows[0]
    monkeypatch.delenv('INGEST_LOCAL_MODEL_CMD', raising=False)
    messages = []
    suggest(rows, 'local', log=messages.append)
    assert 'no local model configured' in messages[0]
    fake = tmp_path / 'fake_local_model.py'
    fake.write_text('import json, sys\njson.load(sys.stdin)\nprint(json.dumps({"ward": "esise"}))\n')
    monkeypatch.setenv('INGEST_LOCAL_MODEL_CMD', f'"{sys.executable}" "{fake}"')
    suggest(rows, 'local', log=messages.append)
    assert rows[0]['assist_suggestions'] == {'ward': 'esise'}
    assert rows[0]['fields']['ward'] is None and rows[0]['confidence']['ward'] == 'failed'


def test_project_ids_match_scripts_project_ids_py():
    """merge-approved.mjs gives new ward lines the same project ids scripts/project-ids.py would."""
    import importlib.util
    spec = importlib.util.spec_from_file_location('project_ids', REPO / 'scripts' / 'project-ids.py')
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    samples = [{'ward': 'esise', 'name': 'Construction of Esise ECDE & toilets'},
               {'ward': None, 'name': 'Road routine maintenance: Nyamira - Kebirigo (2.0 km)'},
               {'ward': 'magwagwa', 'name': 'Purchase of Avocados'}, {'ward': 'itibo', 'name': "Rehabilitation of St. Mary's Itibo"}]
    script = ("import('./scripts/ingest/merge-approved.mjs').then(m => console.log(JSON.stringify("
              + json.dumps(samples) + ".map(p => m.generatedProjectId(m.projectKey(p))))))")
    out = subprocess.run(['node', '-e', script], capture_output=True, text=True, cwd=str(REPO))
    assert out.returncode == 0, out.stderr
    assert json.loads(out.stdout) == [mod.generated_id(mod.identity_key(p)) for p in samples]
