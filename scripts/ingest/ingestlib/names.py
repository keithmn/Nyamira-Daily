"""Ward, constituency and county name matching against src/data/ward-register.json.

A name is accepted automatically only when it matches the register exactly after normalising
(case, punctuation, the words 'ward' and 'constituency'). A close spelling at or above the
threshold, with a clear lead over the next candidate, is filled in but flagged 'ambiguous' so a
reviewer confirms it. Anything else is 'failed': the value stays None and the raw text is kept.
Names are never guessed, and matching is always limited to one county when the county is known.
"""
from __future__ import annotations

import json
import re
from difflib import SequenceMatcher
from functools import lru_cache
from pathlib import Path

from .parse import AMBIGUOUS, EXACT, FAILED

FUZZY_THRESHOLD = 0.88  # below this a name is never filled in
FUZZY_MARGIN = 0.06     # the best match must beat the runner-up by this much
COUNTIES = ('kisii', 'nyamira')

_STOP = re.compile(r'\b(ward|wards|constituency|sub[\s\-]*county|county|cdf|ng[\s\-]*cdf)\b', re.I)


def normalise(name):
    s = ('' if name is None else str(name)).lower()
    s = _STOP.sub(' ', s)
    s = re.sub(r'[^a-z0-9]+', '', s)
    return s


@lru_cache(maxsize=4)
def load_register(path):
    data = json.loads(Path(path).read_text(encoding='utf-8'))
    return data


def _candidates(register, level, county):
    if level == 'ward':
        items = register['wards']
        out = []
        for w in items:
            if county and w['county'] != county:
                continue
            names = {w['name'], w.get('boundaryName') or w['name'], w['slug']}
            out.append((w['slug'], w['county'], w.get('constituency'), names))
        return out
    if level == 'constituency':
        return [(c['name'], c['county'], c['name'], {c['name']}) for c in register['constituencies']
                if not county or c['county'] == county]
    if level == 'county':
        return [(k, k, None, {v['name'], k}) for k, v in register['counties'].items()]
    raise ValueError(f'unknown level {level}')


def match_name(raw, level, register, county=None, threshold=FUZZY_THRESHOLD, margin=FUZZY_MARGIN):
    """Match a printed name. Returns dict: value, county, constituency, confidence, score, note, suggestions."""
    key = normalise(raw)
    result = {'value': None, 'county': None, 'constituency': None, 'confidence': FAILED, 'score': 0.0,
              'note': None, 'suggestions': []}
    if not key:
        result['note'] = f'no {level} name printed'
        return result
    cands = _candidates(register, level, county)
    scored = []
    for value, cty, cons, names in cands:
        best = max(SequenceMatcher(None, key, normalise(n)).ratio() for n in names)
        if any(normalise(n) == key for n in names):
            best = 1.0
        scored.append((best, value, cty, cons))
    scored.sort(key=lambda t: (-t[0], t[1]))
    result['suggestions'] = [{'value': v, 'county': c, 'score': round(s, 3)} for s, v, c, _ in scored[:3]]
    if not scored:
        result['note'] = f'no {level} candidates for county {county!r}'
        return result
    top = scored[0]
    second = scored[1][0] if len(scored) > 1 else 0.0
    exact_hits = [t for t in scored if t[0] == 1.0]
    if len(exact_hits) > 1:
        result['note'] = f'{raw!r} matches more than one {level} ({", ".join(t[1] for t in exact_hits)}); give the county'
        return result
    if top[0] == 1.0:
        result.update(value=top[1], county=top[2], constituency=top[3], confidence=EXACT, score=1.0)
        return result
    result['score'] = round(top[0], 3)
    if top[0] >= threshold and top[0] - second >= margin:
        result.update(value=top[1], county=top[2], constituency=top[3], confidence=AMBIGUOUS,
                      note=f'{raw!r} read as {level} {top[1]!r} (similarity {top[0]:.2f}); confirm')
        return result
    result['note'] = (f'{raw!r} is not a {level} in the register'
                      + (f' for {county}' if county else '')
                      + f'; closest {top[1]!r} at {top[0]:.2f} (not accepted below {threshold})'
                      if top[0] < threshold else
                      f'{raw!r} is close to more than one {level}; not guessed')
    return result
