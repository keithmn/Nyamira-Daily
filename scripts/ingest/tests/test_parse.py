import pytest

from ingestlib.parse import (AMBIGUOUS, EXACT, FAILED, is_total_row, is_valid_fy, parse_fy, parse_money,
                             parse_percent)


@pytest.mark.parametrize('raw,kes,conf', [
    ('1,234,567', 1234567, EXACT),
    ('Kshs 1,234,567', 1234567, EXACT),
    ('Kshs.1,234,567', 1234567, EXACT),
    ('KES 500000', 500000, EXACT),
    ('Ksh 2,000,000/=', 2000000, EXACT),
    ('1234567.50', 1234568, EXACT),
    ('1,234,567.49', 1234567, EXACT),
    ('-15,000', -15000, EXACT),
    ('(15,000)', -15000, EXACT),
    ('Kshs (2,500.00)', -2500, EXACT),
    ('1 234 567', 1234567, AMBIGUOUS),
    ('12,34,567', 1234567, AMBIGUOUS),
])
def test_money(raw, kes, conf):
    value, confidence, _note, _recorded = parse_money(raw)
    assert value == kes
    assert confidence == conf


def test_money_keeps_exact_cents():
    value, conf, note, recorded = parse_money('1,234,567.50')
    assert value == 1234568 and recorded == '1234567.5' and 'cents' in note


def test_money_units_are_exact():
    # Controller of Budget prints KSh million: 726.1 million is 726,100,000 exactly (no float error).
    assert parse_money('726.1', unit=1_000_000)[0] == 726_100_000
    assert parse_money('8,646.30', unit=1_000_000)[0] == 8_646_300_000


@pytest.mark.parametrize('raw', ['abc', '12a4', 'O00', '1.2.3'])
def test_money_failures_keep_none(raw):
    value, conf, note, _ = parse_money(raw)
    assert value is None and conf == FAILED and note


def test_blank_money():
    assert parse_money('-')[:2] == (None, EXACT)
    assert parse_money('', required=True)[:2] == (None, FAILED)


def test_percent():
    assert parse_percent('45.2%')[:2] == (45.2, EXACT)
    assert parse_percent('145')[1] == AMBIGUOUS
    assert parse_percent('n.a.x')[1] == FAILED


@pytest.mark.parametrize('raw,fy', [
    ('2025/26', '2025/26'), ('2025/2026', '2025/26'), ('FY 2025-26', '2025/26'), ('1999/00', '1999/00'), ('2025–26', '2025/26'),
])
def test_fy_valid(raw, fy):
    assert parse_fy(raw)[0] == fy


@pytest.mark.parametrize('raw', ['2025/27', '2025', 'as at 30 Jun 2025', '25/26', '2026/25', ''])
def test_fy_invalid(raw):
    value, conf, note = parse_fy(raw)
    assert value is None and conf == FAILED and note


def test_is_valid_fy():
    assert is_valid_fy('2024/25')
    assert not is_valid_fy('2024/2025')
    assert not is_valid_fy('2024/26')


@pytest.mark.parametrize('cells', [
    ['', '', 'Total', '1,000,000'], ['Sub-Total', '', '', '500'], ['GRAND TOTAL', '9,000'], ['', 'Total for Esise', '', '1'],
    ['', 'Ward Total', '', '7'], ['Sub total:', '5'],
])
def test_total_rows_detected(cells):
    assert is_total_row(cells)


@pytest.mark.parametrize('cells', [
    ['Borabu', 'Esise', 'Total rehabilitation of Esise dispensary', '1,000,000'],
    ['Masaba North', 'Gesima', 'Construction of totally new market', '2,000'],
])
def test_project_names_are_not_totals(cells):
    assert not is_total_row(cells)
