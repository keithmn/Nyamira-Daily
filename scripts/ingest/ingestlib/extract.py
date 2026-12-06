"""Read tables out of a PDF with pdfplumber; OCR with Tesseract only when it is installed.

Order per page: pdfplumber's table finder; if it finds no table but the page has text, the text
layout split on runs of two or more spaces ('text'); if the page has no text layer, OCR with the
tesseract command when it is on PATH ('ocr'), otherwise the page is skipped with a clear message.
"""
from __future__ import annotations

import hashlib
import re
import shutil
import subprocess
import tempfile
from pathlib import Path


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def parse_pages(spec, page_count=None):
    """'54-61' or '7' or '3,5-6' -> sorted 1-based page numbers."""
    if not spec:
        if page_count is None:
            raise ValueError('--pages is required when the page count is unknown')
        return list(range(1, page_count + 1))
    pages = set()
    for part in str(spec).split(','):
        part = part.strip()
        m = re.fullmatch(r'(\d+)(?:\s*-\s*(\d+))?', part)
        if not m:
            raise ValueError(f'bad page range {spec!r}; use A-B, e.g. 54-61')
        a, b = int(m.group(1)), int(m.group(2) or m.group(1))
        if a < 1 or b < a:
            raise ValueError(f'bad page range {spec!r}')
        pages.update(range(a, b + 1))
    if page_count is not None and max(pages) > page_count:
        raise ValueError(f'page {max(pages)} is past the end of the PDF ({page_count} pages)')
    return sorted(pages)


def split_layout_lines(text, min_cells=2):
    """Turn layout text into rows: cells are separated by two or more spaces."""
    rows = []
    for line in (text or '').splitlines():
        if not line.strip():
            continue
        cells = [c.strip() for c in re.split(r'\s{2,}', line.strip())]
        if len(cells) >= min_cells:
            rows.append(cells)
    return rows


def tesseract_path():
    return shutil.which('tesseract')


def ocr_page(page, resolution=300):
    exe = tesseract_path()
    if not exe:
        return None
    with tempfile.TemporaryDirectory() as tmp:
        png = Path(tmp) / 'page.png'
        page.to_image(resolution=resolution).original.save(png)
        out = subprocess.run([exe, str(png), 'stdout', '--psm', '6'], capture_output=True, text=True, timeout=300)
        if out.returncode != 0:
            raise RuntimeError(f'tesseract failed: {out.stderr.strip()[:200]}')
        return out.stdout


def ngcdf_feed_tables(json_path):
    """Table of [constituency, financial year, amount] rows from a saved NG-CDF Board allocations feed
    (the JSON behind the Allocations table on ngcdf.go.ke/allocations/). The file is hashed like a PDF.
    Every row is read from the feed's own text; page 1 stands for the whole feed."""
    import json
    payload = json.loads(Path(json_path).read_text(encoding='utf8'))['PAYLOAD']
    name = next((item['Allocations'] for item in payload if 'Allocations' in item), None)
    if not name:
        raise SystemExit(f'{json_path}: not an NG-CDF allocations feed (no "Allocations" name)')
    rows = [[name, item['FY'], item['Amount']] for item in payload if 'FY' in item and 'Amount' in item]
    return [{'page': 1, 'table_index': 0, 'method': 'api-json', 'rows': rows}], []


def extract_tables(pdf_path, pages_spec, min_cells=2, log=print):
    if str(pdf_path).lower().endswith('.json'):
        return ngcdf_feed_tables(pdf_path)
    try:
        import pdfplumber
    except ImportError as exc:  # pragma: no cover
        raise SystemExit('pdfplumber is not installed. Run: python -m pip install pdfplumber==0.11.4') from exc
    tables, messages = [], []
    with pdfplumber.open(str(pdf_path)) as pdf:
        pages = parse_pages(pages_spec, len(pdf.pages))
        for number in pages:
            page = pdf.pages[number - 1]
            found = [t for t in (page.extract_tables() or []) if t]
            if found:
                for i, t in enumerate(found):
                    tables.append({'page': number, 'table_index': i, 'method': 'table',
                                   'rows': [[c if c is not None else '' for c in row] for row in t]})
                continue
            if page.chars:
                rows = split_layout_lines(page.extract_text(layout=True), min_cells)
                if rows:
                    tables.append({'page': number, 'table_index': 0, 'method': 'text', 'rows': rows})
                    messages.append(f'page {number}: no ruled table found; rows read from the text layout (check columns)')
                else:
                    messages.append(f'page {number}: text but no table-like rows')
                continue
            if tesseract_path():
                rows = split_layout_lines(ocr_page(page), min_cells)
                tables.append({'page': number, 'table_index': 0, 'method': 'ocr', 'rows': rows})
                messages.append(f'page {number}: no text layer; read by OCR (every value marked for checking)')
            else:
                messages.append(f'page {number}: no text layer (a scan) and Tesseract is not installed, so OCR was '
                                'skipped. Install Tesseract OCR and put tesseract on PATH to read scanned pages.')
    for m in messages:
        log(m)
    return tables, messages
