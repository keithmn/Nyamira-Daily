"""Load and check extraction templates (JSON files in scripts/ingest/templates/)."""
from __future__ import annotations

import json
from pathlib import Path

from .parse import parse_fy

TEMPLATE_DIR = Path(__file__).resolve().parent.parent / 'templates'
COLUMN_TYPES = {'text', 'money', 'percent', 'fy', 'ward', 'constituency', 'county', 'int'}
STATUSES = {'OFFICIAL_RECORD', 'AUDIT_FINDING'}
MONEY_UNITS = {'shillings': 1, 'kes': 1, 'ksh': 1, 'million': 1_000_000, 'thousand': 1_000}


class TemplateError(ValueError):
    pass


def check_template(t, source='template'):
    for key in ('name', 'description', 'verification_status', 'columns'):
        if key not in t:
            raise TemplateError(f'{source}: missing "{key}"')
    if t['verification_status'] not in STATUSES:
        raise TemplateError(f'{source}: verification_status must be one of {sorted(STATUSES)}')
    if not t.get('generic') and not t['columns']:
        raise TemplateError(f'{source}: a non-generic template needs columns')
    seen = set()
    for c in t['columns']:
        if c.get('type') not in COLUMN_TYPES:
            raise TemplateError(f'{source}: column {c.get("field")} has unknown type {c.get("type")}')
        if not isinstance(c.get('index'), int) or c['index'] < 0:
            raise TemplateError(f'{source}: column {c.get("field")} needs a zero-based index')
        if c['field'] in seen:
            raise TemplateError(f'{source}: field {c["field"]} appears twice')
        seen.add(c['field'])
    target = t.get('target')
    if target is not None and not {'table', 'file', 'part'} <= set(target):
        raise TemplateError(f'{source}: target needs table, file and part (or null for no target)')
    return t


def load_templates(directory=TEMPLATE_DIR):
    out = {}
    for path in sorted(Path(directory).glob('*.json')):
        t = check_template(json.loads(path.read_text(encoding='utf-8')), path.name)
        out[t['name']] = t
    return out


def get_template(name, directory=TEMPLATE_DIR):
    templates = load_templates(directory)
    if name in templates:
        return templates[name]
    for t in templates.values():
        if name in t.get('aliases', []):
            return t
    raise TemplateError(f'unknown template {name!r}; available: {", ".join(sorted(templates))}')


def resolve_params(template, given):
    """Check --param values against the template. Returns the full parameter dict."""
    spec = template.get('params', {})
    out = {}
    unknown = set(given) - set(spec) - {'title', 'issuer', 'date', 'url'}
    if unknown:
        raise TemplateError(f'unknown parameter(s) for {template["name"]}: {", ".join(sorted(unknown))}')
    for key, rule in spec.items():
        value = given.get(key, rule.get('default'))
        if value in (None, '') and rule.get('required'):
            raise TemplateError(f'{template["name"]} needs --param {key}=... ({rule.get("help", "")})'.rstrip(' ()'))
        if value not in (None, '') and rule.get('type') == 'fy':
            fy, conf, note = parse_fy(value)
            if fy is None:
                raise TemplateError(f'--param {key}: {note}')
            value = fy
        if key == 'county' and value not in (None, ''):
            value = str(value).lower()
            if value not in ('kisii', 'nyamira'):
                raise TemplateError('--param county must be kisii or nyamira')
        if key == 'money_unit' and value not in (None, ''):
            if str(value).lower() not in MONEY_UNITS:
                raise TemplateError(f'--param money_unit must be one of {", ".join(MONEY_UNITS)}')
        if value not in (None, ''):
            out[key] = value
    return out
