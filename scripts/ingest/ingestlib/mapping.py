"""Map extracted tables to candidate rows using a template. Pure functions, no file or network access.

A table is a dict: {"page": int, "table_index": int, "method": "table"|"text"|"ocr", "rows": [[cell, ...], ...]}.
Each candidate row keeps every field, the raw cell text, a confidence per field, notes, the source
document, the page and table index, and its verification status. Nothing here totals across counties.
"""
from __future__ import annotations

import re

from .names import match_name
from .parse import (AMBIGUOUS, EXACT, FAILED, clean_text, is_total_row, parse_fy, parse_money,
                    parse_percent)
from .templates import MONEY_UNITS

PARAM_FIELDS = ('county', 'fy', 'department', 'kind', 'entity', 'section')


def _is_header(cells, pattern):
    if not pattern:
        return False
    rx = re.compile(pattern, re.I)
    texts = [clean_text(c) for c in cells if clean_text(c)]
    if not texts:
        return False
    hits = sum(1 for t in texts if rx.match(t.rstrip(':').strip()))
    return hits * 2 >= len(texts)


def _slug(text, fallback):
    s = re.sub(r'[^a-z0-9]+', '_', clean_text(text).lower()).strip('_')
    return s or fallback


def _money_unit(column, params):
    if 'money_unit' in params:
        return MONEY_UNITS[str(params['money_unit']).lower()]
    return column.get('unit', 1)


def map_cell(column, raw, params, register, county):
    """Return (value, confidence, note, extra) for one cell. extra holds side facts (county, recorded)."""
    kind = column['type']
    required = column.get('required', False)
    text = clean_text(raw)
    extra = {}
    if kind == 'text':
        if not text:
            return None, (FAILED if required else EXACT), ('required text missing' if required else None), extra
        return text, EXACT, None, extra
    if kind == 'money':
        kes, conf, note, recorded = parse_money(text, unit=_money_unit(column, params), required=required)
        extra['recorded'] = recorded
        return kes, conf, note, extra
    if kind == 'percent':
        value, conf, note = parse_percent(text, required=required)
        return value, conf, note, extra
    if kind == 'int':
        if re.fullmatch(r'\d+', text):
            return int(text), EXACT, None, extra
        return None, (FAILED if required or text else EXACT), (f'not a whole number: {text!r}' if text else None), extra
    if kind == 'fy':
        if not text and column.get('param_fallback') and params.get(column['param_fallback']):
            return params[column['param_fallback']], EXACT, 'financial year given at extraction', extra
        if not text and not required:
            return None, EXACT, None, extra
        value, conf, note = parse_fy(text)
        return value, conf, note, extra
    if kind in ('ward', 'constituency', 'county'):
        if not text and not required:
            return None, EXACT, None, extra
        m = match_name(text, kind, register, county=county if kind != 'county' else None)
        extra['county'] = m['county']
        extra['suggestions'] = m['suggestions']
        extra['score'] = m['score']
        return m['value'], m['confidence'], m['note'], extra
    raise ValueError(f'unknown column type {kind}')


def _generic_columns(header_cells, params):
    money_cols = set()
    if params.get('money_columns'):
        money_cols = {int(x) for x in str(params['money_columns']).split(',') if x.strip().isdigit()}
    cols, used = [], set()
    for i, cell in enumerate(header_cells):
        name = _slug(cell, f'col_{i}')
        while name in used:
            name = f'{name}_{i}'
        used.add(name)
        cols.append({'index': i, 'field': name, 'type': 'text'})
        if i in money_cols:
            cols.append({'index': i, 'field': f'{name}_kes', 'type': 'money', 'unit': 1})
    return cols


def map_tables(tables, template, params, register, source_document):
    """Map tables to candidate rows. Returns {"rows": [...], "skipped": [...]}."""
    rows, skipped = [], []
    status = template['verification_status']
    target = template.get('target')
    county_param = params.get('county')
    row_filter = template.get('row_filter')
    for table in tables:
        carried = {}
        columns = template['columns']
        body = table['rows']
        if template.get('generic'):
            if not body:
                continue
            columns = _generic_columns(body[0], params)
            body = body[1:]
            start = 1
        else:
            start = 0
        for offset, cells in enumerate(body):
            row_index = offset + start
            where = {'page': table['page'], 'table_index': table['table_index'], 'row_index': row_index}
            cells = list(cells or [])
            if not any(clean_text(c) for c in cells):
                continue
            if _is_header(cells, template.get('header_pattern')):
                skipped.append({**where, 'reason': 'header row', 'cells': [clean_text(c) for c in cells]})
                continue
            if is_total_row(cells, template.get('total_patterns')):
                printed = [parse_money(c)[0] for c in cells if parse_money(c)[1] == EXACT and parse_money(c)[0] is not None]
                skipped.append({**where, 'reason': 'total or subtotal row (never imported; use to check the rows)',
                                'cells': [clean_text(c) for c in cells], 'printed_amounts': printed})
                continue
            filled = len([c for c in cells if clean_text(c)]) + sum(
                1 for col in columns
                if col['field'] in template.get('carry_down', []) and carried.get(col['field'])
                and not clean_text(cells[col['index']] if col['index'] < len(cells) else None))
            if filled < min(template.get('min_cells', 1), len(columns) or 1) and not template.get('generic'):
                skipped.append({**where, 'reason': 'too few cells for this template', 'cells': [clean_text(c) for c in cells]})
                continue
            fields, raw, confidence, notes, extras = {}, {}, {}, {}, {}
            row_county = county_param
            for col in columns:
                cell = cells[col['index']] if col['index'] < len(cells) else None
                cell_text = clean_text(cell)
                carried_note = None
                if not cell_text and col['field'] in template.get('carry_down', []) and carried.get(col['field']):
                    cell_text = carried[col['field']]
                    carried_note = 'blank cell (merged in the PDF); value carried down from the row above'
                elif cell_text and col['field'] in template.get('carry_down', []):
                    carried[col['field']] = cell_text
                value, conf, note, extra = map_cell(col, cell_text, params, register, row_county)
                if carried_note and conf == EXACT:
                    conf, note = AMBIGUOUS, carried_note
                fields[col['field']] = value
                raw[col['field']] = clean_text(cell) if cell is not None else None
                confidence[col['field']] = conf
                if note:
                    notes[col['field']] = note
                if extra.get('recorded') is not None:
                    extras.setdefault('recorded', {})[col['field']] = extra['recorded']
                if extra.get('suggestions') and conf != EXACT:
                    extras.setdefault('suggestions', {})[col['field']] = extra['suggestions']
                if col['type'] in ('constituency', 'county') and extra.get('county') and not county_param:
                    row_county = extra['county']
            if row_filter:
                f = row_filter['field']
                if confidence.get(f) == FAILED:
                    near = max((s['score'] for s in extras.get('suggestions', {}).get(f, [])), default=0)
                    if near < row_filter.get('near_miss_score', 1):
                        skipped.append({**where, 'reason': f'{f} not Kisii or Nyamira (other counties are not imported)',
                                        'cells': [clean_text(c) for c in cells]})
                        continue
            for key in PARAM_FIELDS:
                if key in params and key not in fields:
                    fields[key] = params[key]
                    raw[key] = None
                    confidence[key] = EXACT
                    notes[key] = 'given at extraction'
            if fields.get('county') is None and row_county:
                fields['county'] = row_county
                raw.setdefault('county', None)
                confidence['county'] = EXACT
                notes.setdefault('county', 'from the register entry of the matched name')
            if table.get('method') == 'ocr':
                for k, c in list(confidence.items()):
                    if c == EXACT and raw.get(k) is not None:
                        confidence[k] = AMBIGUOUS
                        notes.setdefault(k, 'read by OCR; check against the page image')
            row = {
                'row_id': None,
                'status': 'pending',
                'target_table': target['table'] if target else None,
                'target_file': (target.get('per_county_file', {}).get(fields.get('county')) or target['file']) if target else None,
                'target_part': target['part'] if target else None,
                'fields': fields,
                'raw': raw,
                'confidence': confidence,
                'notes': notes,
                'source_document': source_document,
                'page': table['page'],
                'table_index': table['table_index'],
                'row_index': row_index,
                'extraction_method': table.get('method', 'table'),
                'money_fields': [c['field'] for c in columns if c['type'] == 'money'],
                'verification_status': status,
            }
            if extras.get('recorded'):
                row['amount_recorded'] = extras['recorded']
            if extras.get('suggestions'):
                row['suggestions'] = extras['suggestions']
            rows.append(row)
    for i, row in enumerate(rows, 1):
        row['row_id'] = f'r{i:04d}'
    return {'rows': rows, 'skipped': skipped}


def row_flags(row):
    """Short list of review flags for one row."""
    flags = []
    for field, conf in row['confidence'].items():
        if conf != EXACT:
            flags.append(f'{field}:{conf}')
    if row.get('extraction_method') in ('text', 'ocr'):
        flags.append(f'method:{row["extraction_method"]}')
    return flags


def worst_confidence(row):
    values = set(row['confidence'].values())
    return FAILED if FAILED in values else AMBIGUOUS if AMBIGUOUS in values else EXACT


def control_totals(rows):
    """Sums of each money field for checking against printed totals, one group per county,
    financial year and field. Kisii and Nyamira are never added together: a row without a
    county is grouped under 'county not set', never folded into another county."""
    totals = {}
    for row in rows:
        county = row['fields'].get('county') or 'county not set'
        fy = row['fields'].get('fy') or 'year not set'
        for field in row.get('money_fields', []):
            value = row['fields'].get(field)
            if isinstance(value, int):
                key = f'{county} | {fy} | {field}'
                totals[key] = totals.get(key, 0) + value
    return totals
