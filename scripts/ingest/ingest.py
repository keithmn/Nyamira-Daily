#!/usr/bin/env python3
"""Gusii Daily ingestion and cleaning agent: government PDFs -> candidate rows -> human review.

It never publishes and never writes to the database. Approved rows reach src/data only through
merge-approved.mjs (dry run unless --write), and Neon only through scripts/db/load.mjs.

  python scripts/ingest/ingest.py templates
  python scripts/ingest/ingest.py extract PDF --template pbb-ward-projects --pages 43-50 --by ed1 \
      --param county=nyamira --param fy=2025/26 --title "..." --issuer "..." --date 2025-07 --url https://...
  python scripts/ingest/ingest.py review
  python scripts/ingest/ingest.py review show BATCH
  python scripts/ingest/ingest.py fix BATCH r0003 ward=esise --as rv2
  python scripts/ingest/ingest.py approve BATCH [--rows r0001 r0002] --as rv2 [--solo-founder]
  python scripts/ingest/ingest.py reject BATCH [--rows r0004] --as rv2 --reason "subtotal misread"
  python scripts/ingest/ingest.py merge BATCH [--write]

Full owner steps: docs/INGEST.md.
"""
from __future__ import annotations

import argparse
import datetime as dt
import os
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from ingestlib.assist import suggest  # noqa: E402
from ingestlib.extract import extract_tables, sha256_file  # noqa: E402
from ingestlib.mapping import control_totals, map_tables  # noqa: E402
from ingestlib.names import load_register  # noqa: E402
from ingestlib.review_queue import (REPO_ROOT, ReviewError, decide, find_batch, fix_field, format_rows,  # noqa: E402
                                    load_batch, now_stamp, pending_summary, review_dir, write_inbox_batch)
from ingestlib.templates import TemplateError, get_template, load_templates, resolve_params  # noqa: E402

TOOL_VERSION = 'ingest 1.0'
DEFAULT_PDF_DIR = r'C:\Users\Master_007\GusiiData\civic-pdfs'
REGISTER = REPO_ROOT / 'src' / 'data' / 'ward-register.json'


def pdf_dir():
    return Path(os.environ.get('INGEST_PDF_DIR') or DEFAULT_PDF_DIR)


def resolve_pdf(arg):
    p = Path(arg)
    if not p.exists() and not p.is_absolute():
        p = pdf_dir() / arg
    if not p.exists():
        raise SystemExit(f'PDF not found: {arg} (put source PDFs in {pdf_dir()}, or set INGEST_PDF_DIR)')
    p = p.resolve()
    try:
        p.relative_to(REPO_ROOT.resolve())
        raise SystemExit(f'{p} is inside the repo. Source PDFs are never kept in the repo: move it to {pdf_dir()}.')
    except ValueError:
        pass
    return p


def slug(text):
    return re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')[:40] or 'doc'


def parse_kv(items):
    out = {}
    for item in items or []:
        if '=' not in item:
            raise SystemExit(f'--param needs key=value, got {item!r}')
        k, v = item.split('=', 1)
        out[k.strip()] = v.strip()
    return out


def build_batch(pdf_path, template, params, tables, extracted_by, meta, pages_spec, assist='off', log=print):
    sha = sha256_file(pdf_path)
    doc_id = f'{slug(pdf_path.stem)}-{sha[:8]}'
    source_document = {
        'doc_id': doc_id,
        'title': meta.get('title') or pdf_path.stem,
        'title_from_file_name': not meta.get('title'),
        'issuer': meta.get('issuer'),
        'date': meta.get('date'),
        'url': meta.get('url'),
        'sha256': sha,
        'file_name': pdf_path.name,
    }
    register = load_register(str(REGISTER))
    mapped = map_tables(tables, template, params, register, source_document)
    rows = suggest(mapped['rows'], assist, log=log)
    stamp = dt.datetime.now(dt.timezone.utc).strftime('%Y%m%dT%H%M%S')
    pages_tag = re.sub(r'[^0-9\-]+', '_', str(pages_spec or 'all'))
    batch = {
        'batch_id': f'{doc_id}/{template["name"]}-p{pages_tag}-{stamp}',
        'doc_id': doc_id,
        'template': template['name'],
        'pages': pages_spec,
        'params': params,
        'source_document': source_document,
        'extracted_by': extracted_by,
        'extracted_at': now_stamp(),
        'tool_version': TOOL_VERSION,
        'assist': assist or 'off',
        'verification_status': template['verification_status'],
        'target': template.get('target'),
        'rows': rows,
        'skipped': mapped['skipped'],
        'control_totals': control_totals(rows),
        'note': 'Candidate rows. Nothing here is public. Review every row against the page before approving.',
    }
    return batch


def cmd_templates(_args):
    for t in load_templates().values():
        target = t.get('target')
        where = f'{target["file"]} ({target["part"]})' if target else 'no target file'
        print(f'{t["name"]:<22} {t["verification_status"]:<16} -> {where}')
        print(f'{"":<22} {t["description"]}')
        params = ', '.join(f'{k}{"*" if v.get("required") else ""}' for k, v in t.get('params', {}).items())
        if params:
            print(f'{"":<22} params: {params}' + ('   (* required)' if '*' in params else ''))


def cmd_extract(args):
    extracted_by = args.by or os.environ.get('INGEST_USER')
    if not extracted_by:
        raise SystemExit('give your reviewer id with --by (or set INGEST_USER); it is recorded as extracted_by')
    template = get_template(args.template)
    given = parse_kv(args.param)
    params = resolve_params(template, given)
    pdf_path = resolve_pdf(args.pdf)
    tables, _ = extract_tables(pdf_path, args.pages, min_cells=2)
    meta = {'title': args.title, 'issuer': args.issuer, 'date': args.date, 'url': args.url}
    batch = build_batch(pdf_path, template, params, tables, extracted_by, meta, args.pages, args.assist)
    path = write_inbox_batch(batch)
    counts = {}
    for r in batch['rows']:
        for c in r['confidence'].values():
            counts[c] = counts.get(c, 0) + 1
    print(f'{len(batch["rows"])} candidate row(s), {len(batch["skipped"])} skipped (headers, totals, other counties).')
    print(f'Field flags: {counts}')
    for key, total in batch['control_totals'].items():
        print(f'  extracted sum  {key}: {total:,}   (compare with the printed total; one county at a time)')
    print(f'Batch: {batch["batch_id"]}')
    print(f'Written to {path}')
    print('Next: python scripts/ingest/ingest.py review show ' + batch['batch_id'])


def cmd_review(args):
    if args.action == 'show':
        if not args.batch:
            raise SystemExit('usage: ingest.py review show BATCH')
        batch = load_batch(args.batch)
        sd = batch['source_document']
        print(f'{batch["batch_id"]}  template {batch["template"]}  pages {batch["pages"]}  extracted by {batch["extracted_by"]} on {batch["extracted_at"][:10]}')
        print(f'Source: {sd["title"]} | {sd.get("issuer") or "issuer not given"} | {sd.get("date") or "date not given"} | {sd.get("url") or "no url"}')
        print(f'sha256 {sd["sha256"]}   params {batch["params"]}')
        print(format_rows(batch))
        if batch['skipped']:
            print(f'\nSkipped ({len(batch["skipped"])}):')
            for s in batch['skipped']:
                extra = f'  printed {s["printed_amounts"]}' if s.get('printed_amounts') else ''
                print(f'  p.{s["page"]} t{s["table_index"]} row {s["row_index"]}: {s["reason"]}: {" | ".join(s["cells"])[:90]}{extra}')
        return
    rows = pending_summary()
    if not rows:
        print(f'No pending batches in {review_dir() / "inbox"}.')
        return
    print(f'{"batch":<70} {"template":<20} {"rows":>4} {"ok":>4} {"check":>5} {"fail":>4}  by')
    for r in rows:
        print(f'{r["batch"]:<70} {r["template"]:<20} {r["rows"]:>4} {r["exact"]:>4} {r["ambiguous"]:>5} {r["failed"]:>4}  {r["extracted_by"]} {r["extracted_at"]}')


def _row_list(values):
    out = []
    for v in values or []:
        out.extend(x for x in re.split(r'[,\s]+', v) if x)
    return out or None


def cmd_decide(args, action):
    moved, left, messages = decide(args.batch, action, args.reviewer, rows=_row_list(args.rows),
                                   solo_founder=args.solo_founder, reason=getattr(args, 'reason', None))
    for m in messages:
        print(m)
    if args.solo_founder and moved and moved[0].get('solo_founder'):
        print('Recorded: solo-founder self-review (on each row and in review/log.jsonl).')
    stage = 'approved' if action == 'approve' else 'rejected'
    print(f'{len(moved)} row(s) moved to review/{stage}; {len(left)} still pending.')
    if action == 'approve' and moved:
        print(f'Next: python scripts/ingest/ingest.py merge {moved[0].get("batch_id") or args.batch}   (dry run)')


def cmd_fix(args):
    if '=' not in args.assignment:
        raise SystemExit('usage: ingest.py fix BATCH ROW field=value --as REVIEWER')
    field, value = args.assignment.split('=', 1)
    batch = load_batch(args.batch)
    template = get_template(batch['template'])
    row = fix_field(args.batch, args.row, field.strip(), value.strip(), args.reviewer, template)
    print(f'{args.row}: {field} = {row["fields"][field.strip()]!r} (set by {args.reviewer}; the old value is kept in "edits")')


def cmd_merge(args):
    batch_id = find_batch(args.batch, 'approved')
    doc_id, name = batch_id.split('/', 1)
    path = review_dir() / 'approved' / doc_id / f'{name}.json'
    cmd = ['node', str(REPO_ROOT / 'scripts' / 'ingest' / 'merge-approved.mjs'), str(path)]
    if args.write:
        cmd.append('--write')
    return subprocess.call(cmd, cwd=str(REPO_ROOT))


def main(argv=None):
    ap = argparse.ArgumentParser(description='Ingestion agent: PDFs to reviewed rows (never publishes on its own).')
    sub = ap.add_subparsers(dest='command', required=True)
    sub.add_parser('templates', help='list templates')
    ex = sub.add_parser('extract', help='extract candidate rows from a PDF into review/inbox')
    ex.add_argument('pdf')
    ex.add_argument('--template', '-t', required=True)
    ex.add_argument('--pages', '-p', required=True, help='page range, e.g. 54-61 (1-based, as the PDF viewer counts)')
    ex.add_argument('--by', help='your reviewer id (recorded as extracted_by); default INGEST_USER')
    ex.add_argument('--param', action='append', help='template parameter key=value (repeatable)')
    ex.add_argument('--title')
    ex.add_argument('--issuer')
    ex.add_argument('--date')
    ex.add_argument('--url')
    ex.add_argument('--assist', choices=['off', 'local'], default='off', help='optional local-model suggestions (off by default)')
    rv = sub.add_parser('review', help='list pending batches, or show one')
    rv.add_argument('action', nargs='?', choices=['show'])
    rv.add_argument('batch', nargs='?')
    for name in ('approve', 'reject'):
        p = sub.add_parser(name)
        p.add_argument('batch')
        p.add_argument('--rows', nargs='+', help='row ids (default: every row; approve then takes only fully exact rows)')
        p.add_argument('--as', dest='reviewer', required=True, help='reviewer id')
        p.add_argument('--solo-founder', action='store_true', help='allow self-review while the founder works alone (logged)')
        if name == 'reject':
            p.add_argument('--reason', required=True)
    fx = sub.add_parser('fix', help='set one field after checking the page')
    fx.add_argument('batch')
    fx.add_argument('row')
    fx.add_argument('assignment', help='field=value')
    fx.add_argument('--as', dest='reviewer', required=True)
    mg = sub.add_parser('merge', help='merge an approved batch into src/data (dry run unless --write)')
    mg.add_argument('batch')
    mg.add_argument('--write', action='store_true')
    args = ap.parse_args(argv)
    try:
        if args.command == 'templates':
            return cmd_templates(args)
        if args.command == 'extract':
            return cmd_extract(args)
        if args.command == 'review':
            return cmd_review(args)
        if args.command in ('approve', 'reject'):
            return cmd_decide(args, args.command)
        if args.command == 'fix':
            return cmd_fix(args)
        if args.command == 'merge':
            return cmd_merge(args)
    except (ReviewError, TemplateError, ValueError) as exc:
        print(f'Refused: {exc}', file=sys.stderr)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main() or 0)
