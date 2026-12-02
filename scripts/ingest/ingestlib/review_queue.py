"""The local review queue: review/inbox -> review/approved or review/rejected.

Rows only move by a named reviewer's decision. The person who ran the extraction may not approve
their own rows unless --solo-founder is passed, and that is written into the row and the log.
"""
from __future__ import annotations

import datetime as dt
import json
import os
from pathlib import Path

from .mapping import row_flags, worst_confidence
from .parse import AMBIGUOUS, EXACT, FAILED, parse_fy, parse_money, parse_percent

REPO_ROOT = Path(__file__).resolve().parents[3]
REVIEWER_SET = 'reviewer_set'


class ReviewError(ValueError):
    pass


def review_dir():
    return Path(os.environ.get('INGEST_REVIEW_DIR') or (REPO_ROOT / 'review'))


def today():
    return dt.date.today().isoformat()


def now_stamp():
    return dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def _write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix('.json.tmp')
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    tmp.replace(path)


def log_event(event):
    path = review_dir() / 'log.jsonl'
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'a', encoding='utf-8') as fh:
        fh.write(json.dumps({'at': now_stamp(), **event}, ensure_ascii=False) + '\n')


def batch_path(stage, batch_id):
    doc_id, name = batch_id.split('/', 1)
    return review_dir() / stage / doc_id / f'{name}.json'


def write_inbox_batch(batch):
    path = batch_path('inbox', batch['batch_id'])
    if path.exists():
        raise ReviewError(f'batch {batch["batch_id"]} already exists')
    _write_json(path, batch)
    log_event({'event': 'extracted', 'batch': batch['batch_id'], 'by': batch['extracted_by'], 'rows': len(batch['rows'])})
    return path


def _all_batches(stage):
    root = review_dir() / stage
    if not root.exists():
        return []
    return sorted(p for p in root.glob('*/*.json'))


def _batch_id_of(path):
    return f'{path.parent.name}/{path.stem}'


def find_batch(ref, stage='inbox'):
    """Resolve a batch id, or a unique prefix of one (the doc-id part may be left out)."""
    ids = [_batch_id_of(p) for p in _all_batches(stage)]
    if ref in ids:
        return ref
    hits = [i for i in ids if i.startswith(ref) or i.split('/', 1)[1].startswith(ref)]
    if len(hits) == 1:
        return hits[0]
    if not hits:
        raise ReviewError(f'no {stage} batch matches {ref!r}')
    raise ReviewError(f'{ref!r} matches more than one batch: {", ".join(hits)}')


def load_batch(ref, stage='inbox'):
    batch_id = find_batch(ref, stage)
    return json.loads(batch_path(stage, batch_id).read_text(encoding='utf-8'))


def pending_summary():
    out = []
    for path in _all_batches('inbox'):
        b = json.loads(path.read_text(encoding='utf-8'))
        counts = {EXACT: 0, AMBIGUOUS: 0, FAILED: 0}
        for r in b['rows']:
            counts[worst_confidence(r)] += 1
        out.append({'batch': b['batch_id'], 'template': b['template'], 'rows': len(b['rows']), **counts,
                    'extracted_by': b['extracted_by'], 'extracted_at': b['extracted_at'][:10]})
    return out


def _confidence_after_edits(row):
    return {k: (EXACT if v == REVIEWER_SET else v) for k, v in row['confidence'].items()}


def decide(ref, action, reviewer, rows=None, solo_founder=False, reason=None):
    """Approve or reject rows of an inbox batch. Returns (moved, left, messages)."""
    if action not in ('approve', 'reject'):
        raise ReviewError('action must be approve or reject')
    if not reviewer or not reviewer.strip():
        raise ReviewError('give the reviewer id with --as')
    batch_id = find_batch(ref, 'inbox')
    path = batch_path('inbox', batch_id)
    batch = json.loads(path.read_text(encoding='utf-8'))
    extracted_by = batch['extracted_by']
    if reviewer == extracted_by:
        if not solo_founder:
            raise ReviewError(f'{reviewer} ran this extraction and may not review it. Ask another reviewer, or, '
                              'only while the founder works alone, pass --solo-founder (it is recorded on every row and in the log).')
    if action == 'reject' and not reason:
        raise ReviewError('give a reason with --reason when rejecting')
    by_id = {r['row_id']: r for r in batch['rows']}
    if rows:
        missing = [r for r in rows if r not in by_id]
        if missing:
            raise ReviewError(f'not pending in {batch_id}: {", ".join(missing)}')
        chosen = [by_id[r] for r in rows]
    else:
        chosen = list(batch['rows'])
    messages, moving = [], []
    for row in chosen:
        conf = _confidence_after_edits(row)
        if action == 'approve':
            if FAILED in conf.values():
                bad = [k for k, v in conf.items() if v == FAILED]
                messages.append(f'{row["row_id"]}: not approved, failed field(s) {", ".join(bad)}; fix them with "fix" or reject the row')
                continue
            if AMBIGUOUS in conf.values() and not rows:
                messages.append(f'{row["row_id"]}: left pending, ambiguous field(s); approve it by naming it with --rows after checking the page')
                continue
        moving.append(row)
    stamp = {'reviewed_by': reviewer, 'reviewed_on': today(), 'extracted_by': extracted_by,
             'solo_founder': bool(solo_founder and reviewer == extracted_by)}
    if moving:
        stage = 'approved' if action == 'approve' else 'rejected'
        dest = batch_path(stage, batch_id)
        if dest.exists():
            out = json.loads(dest.read_text(encoding='utf-8'))
        else:
            out = {k: v for k, v in batch.items() if k != 'rows'}
            out['rows'] = []
        stamped = []
        for row in moving:
            row = dict(row)
            row.update(stamp)
            row['status'] = 'approved' if action == 'approve' else 'rejected'
            if reason:
                row['review_reason'] = reason
            stamped.append(row)
        out['rows'].extend(stamped)
        _write_json(dest, out)
        ids = {r['row_id'] for r in moving}
        batch['rows'] = [r for r in batch['rows'] if r['row_id'] not in ids]
        if batch['rows']:
            _write_json(path, batch)
        else:
            path.unlink()
            try:
                path.parent.rmdir()
            except OSError:
                pass
        log_event({'event': action, 'batch': batch_id, 'by': reviewer, 'rows': sorted(ids), **({'reason': reason} if reason else {}),
                   **({'solo_founder': True} if stamp['solo_founder'] else {})})
        moving = stamped
    return moving, batch['rows'], messages


def fix_field(ref, row_id, field, value, reviewer, template):
    """A reviewer sets one field after checking the page. The old value and the reviewer are kept."""
    from .names import load_register
    batch_id = find_batch(ref, 'inbox')
    path = batch_path('inbox', batch_id)
    batch = json.loads(path.read_text(encoding='utf-8'))
    row = next((r for r in batch['rows'] if r['row_id'] == row_id), None)
    if row is None:
        raise ReviewError(f'{row_id} is not pending in {batch_id}')
    if field not in row['fields']:
        raise ReviewError(f'{row_id} has no field {field}')
    col = next((c for c in template['columns'] if c['field'] == field), None)
    kind = col['type'] if col else {'fy': 'fy', 'county': 'county'}.get(field, 'text')
    if value.lower() in ('null', 'none', ''):
        new = None
    elif kind == 'money':
        new, conf, note, _ = parse_money(value)
        if conf != EXACT:
            raise ReviewError(f'{value!r}: {note}')
    elif kind == 'percent':
        new, conf, note = parse_percent(value)
        if conf != EXACT:
            raise ReviewError(f'{value!r}: {note}')
    elif kind == 'fy':
        new, conf, note = parse_fy(value)
        if new != value:
            raise ReviewError(f'give the financial year as YYYY/YY ({note or value})')
    elif kind in ('ward', 'constituency', 'county'):
        register = load_register(str(REPO_ROOT / 'src' / 'data' / 'ward-register.json'))
        county = row['fields'].get('county')
        if kind == 'ward':
            allowed = {w['slug'] for w in register['wards'] if not county or w['county'] == county}
        elif kind == 'constituency':
            allowed = {c['name'] for c in register['constituencies'] if not county or c['county'] == county}
        else:
            allowed = set(register['counties'])
        if value not in allowed:
            raise ReviewError(f'{value!r} is not a {kind} in the register{" for " + county if county and kind != "county" else ""}; '
                              f'use one of: {", ".join(sorted(allowed))}')
        new = value
    else:
        new = value
    row.setdefault('edits', []).append({'field': field, 'from': row['fields'][field], 'to': new, 'by': reviewer, 'on': today(),
                                        'confidence_before': row['confidence'].get(field)})
    row['fields'][field] = new
    row['confidence'][field] = REVIEWER_SET
    row['notes'][field] = f'set by {reviewer} after checking the page'
    _write_json(path, batch)
    log_event({'event': 'fix', 'batch': batch_id, 'row': row_id, 'field': field, 'by': reviewer})
    return row


def format_rows(batch, show_all_fields=True):
    lines = []
    for r in batch['rows']:
        flags = row_flags(r)
        status = worst_confidence({'confidence': _confidence_after_edits(r)})
        lines.append(f'{r["row_id"]}  p.{r["page"]} t{r["table_index"]} row {r["row_index"]}  [{status}]  {r["verification_status"]}')
        for k, v in r['fields'].items():
            c = r['confidence'].get(k, '')
            raw = r['raw'].get(k)
            mark = '' if c == EXACT else f'  <{c}>'
            raw_part = f'   (printed: {raw!r})' if raw is not None and str(raw) != str(v) else ''
            lines.append(f'    {k:<14} {v!r}{raw_part}{mark}')
            if r['notes'].get(k) and c != EXACT:
                lines.append(f'    {"":<14} note: {r["notes"][k]}')
            if r.get('suggestions', {}).get(k) and c != EXACT:
                sugg = ', '.join(f'{s["value"]} ({s["score"]})' for s in r['suggestions'][k])
                lines.append(f'    {"":<14} closest: {sugg}')
        if flags:
            lines.append(f'    flags: {", ".join(flags)}')
    return '\n'.join(lines)
