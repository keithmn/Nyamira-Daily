"""Deterministic cell parsers: money, percentages, financial years, totals rows.

Every parser returns (value, confidence, note). Confidence is one of:
  exact      the cell parsed cleanly and unambiguously
  ambiguous  a value was read but a person must check it (odd grouping, OCR spacing, carried down)
  failed     nothing usable was read; the value is None and the raw cell is kept
"""
from __future__ import annotations

import re
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

EXACT, AMBIGUOUS, FAILED = 'exact', 'ambiguous', 'failed'
CONFIDENCE_LEVELS = (EXACT, AMBIGUOUS, FAILED)

# Currency words and symbols printed around figures in Kenyan government documents.
_CURRENCY = re.compile(r'\b(?:k\s*\.?\s*shs?\.?|kes|ksh(?:s)?\.?|shs?\.?)\s*', re.I)
_NIL = {'', '-', '–', '—', 'nil', 'n/a', 'na', '--'}
_GROUPED = re.compile(r'^\d{1,3}(?:,\d{3})+(?:\.\d+)?$')
_PLAIN = re.compile(r'^\d+(?:\.\d+)?$')
_SPACED = re.compile(r'^\d{1,3}(?: \d{3})+(?:\.\d+)?$')


def parse_money(raw, unit=1, required=False):
    """Parse a printed amount into whole Kenya shillings (int).

    unit: multiplier for the table's unit (1 for KSh, 1_000_000 for "KSh million").
    Returns (amount_kes, confidence, note, recorded) where recorded is the exact decimal
    string in shillings (keeps cents) or None.
    Negatives: a leading minus or accounting brackets, e.g. (1,234).
    """
    text = '' if raw is None else str(raw)
    s = text.strip().replace(' ', ' ').replace('\n', ' ')
    s = _CURRENCY.sub('', s).strip()
    s = s.rstrip('/=').rstrip('/-').strip()
    if s.lower() in _NIL:
        if required:
            return None, FAILED, 'no amount printed', None
        return None, EXACT, 'no amount printed', None
    negative = False
    if s.startswith('(') and s.endswith(')'):
        negative, s = True, s[1:-1].strip()
    if s.startswith('-') or s.startswith('−'):
        negative, s = True, s[1:].strip()
    confidence, note = EXACT, None
    if _GROUPED.match(s) or _PLAIN.match(s):
        digits = s.replace(',', '')
    elif _SPACED.match(s):
        digits = s.replace(' ', '')
        confidence, note = AMBIGUOUS, 'digits grouped with spaces; check against the page'
    elif re.match(r'^[\d,]+(?:\.\d+)?$', s):
        digits = s.replace(',', '')
        confidence, note = AMBIGUOUS, f'unusual comma grouping in {text.strip()!r}; check against the page'
    else:
        return None, FAILED, f'not a number: {text.strip()!r}', None
    try:
        value = Decimal(digits) * Decimal(unit)
    except InvalidOperation:
        return None, FAILED, f'not a number: {text.strip()!r}', None
    if negative:
        value = -value
    kes = int(value.quantize(Decimal('1'), rounding=ROUND_HALF_UP))
    recorded = format(value.normalize(), 'f') if value != value.to_integral_value() else str(kes)
    if value != value.to_integral_value() and note is None:
        note = f'cents printed; rounded to {kes} shillings, exact figure kept'
    return kes, confidence, note, recorded


def parse_percent(raw, required=False):
    """Parse '45%', '45.2', '45.2 %' into a float percentage."""
    s = ('' if raw is None else str(raw)).strip().replace('%', '').strip()
    if s.lower() in _NIL:
        return None, (FAILED if required else EXACT), 'no figure printed'
    if not _PLAIN.match(s):
        return None, FAILED, f'not a percentage: {raw!r}'
    value = float(s)
    if value > 100.5:
        return value, AMBIGUOUS, 'above 100 percent; check against the page'
    return value, EXACT, None


_FY = re.compile(r'^(?:fy\s*)?(\d{4})\s*[/\-–]\s*(\d{2}|\d{4})$', re.I)
FY_CANONICAL = re.compile(r'^\d{4}/\d{2}$')


def parse_fy(raw):
    """Normalise a financial year to YYYY/YY. '2025/2026', 'FY 2025-26' -> '2025/26'.

    The second year must follow the first. Anything else fails; a period that is not a
    financial year (for example 'as at 30 Jun 2025') is never guessed into one.
    """
    s = ('' if raw is None else str(raw)).strip()
    m = _FY.match(s)
    if not m:
        return None, FAILED, f'not a financial year (YYYY/YY): {s!r}'
    start, end = int(m.group(1)), m.group(2)
    end_full = int(end) if len(end) == 4 else (start // 100) * 100 + int(end)
    if len(end) == 2 and end_full < start:
        end_full += 100
    if end_full != start + 1:
        return None, FAILED, f'second year does not follow the first: {s!r}'
    return f'{start}/{str(end_full)[-2:]}', EXACT, (None if s == f'{start}/{str(end_full)[-2:]}' else f'normalised from {s!r}')


def is_valid_fy(value):
    return isinstance(value, str) and FY_CANONICAL.match(value) is not None and parse_fy(value)[0] == value


DEFAULT_TOTAL_PATTERNS = [
    r'^\s*(grand\s+|sub[\s\-]*)?totals?\s*(:|-|$|for\b|of\b|\()',
    r'^\s*(ward|county|vote|department|programme)\s+totals?\s*$',
]


def is_total_row(cells, patterns=None):
    """True when any text cell reads like a total or subtotal line ('Total', 'Sub-total', 'Grand Total',
    'Total for Esise', 'Ward total'). A project named 'Total rehabilitation of ...' is not a total."""
    pats = [re.compile(p, re.I) for p in (patterns or DEFAULT_TOTAL_PATTERNS)]
    for cell in cells:
        text = clean_text(cell)
        if not text or re.fullmatch(r'[\d,.\s()\-%]+', text):
            continue
        if any(p.search(text) for p in pats):
            return True
    return False


def clean_text(raw):
    s = ('' if raw is None else str(raw)).replace(' ', ' ')
    return re.sub(r'\s+', ' ', s).strip()
