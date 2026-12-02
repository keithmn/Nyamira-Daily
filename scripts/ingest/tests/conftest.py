import json
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

REPO = HERE.parents[2]


@pytest.fixture(scope='session')
def register():
    return json.loads((REPO / 'src' / 'data' / 'ward-register.json').read_text(encoding='utf-8'))


@pytest.fixture
def review_tmp(tmp_path, monkeypatch):
    d = tmp_path / 'review'
    monkeypatch.setenv('INGEST_REVIEW_DIR', str(d))
    return d


def make_pdf(path, tables, title='Synthetic test document'):
    """Build a small PDF with ruled tables (one per page) using reportlab."""
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Table, TableStyle
    from reportlab.lib.styles import getSampleStyleSheet

    styles = getSampleStyleSheet()
    story = []
    for i, rows in enumerate(tables):
        story.append(Paragraph(f'{title}, page {i + 1}', styles['Normal']))
        t = Table(rows)
        t.setStyle(TableStyle([('GRID', (0, 0), (-1, -1), 0.5, colors.black)]))
        story.append(t)
        if i < len(tables) - 1:
            story.append(PageBreak())
    SimpleDocTemplate(str(path), pagesize=A4).build(story)
    return path
