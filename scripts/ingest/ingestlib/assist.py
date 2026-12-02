"""Optional local-model assist. OFF by default; the deterministic templates are the default and the record.

`--assist local` runs a command named in the environment variable INGEST_LOCAL_MODEL_CMD (for example a
llama.cpp wrapper script on this computer). The command gets one JSON row on stdin and may print JSON
suggestions on stdout, e.g. {"ward": "esise"}. Suggestions are stored beside the row under
"assist_suggestions" for the reviewer to read. They never change a field, never raise a confidence
flag, and never approve anything. There is no paid API and no network call here: if no command is
configured, assist is skipped with a message.
"""
from __future__ import annotations

import json
import os
import shlex
import subprocess

ENV_VAR = 'INGEST_LOCAL_MODEL_CMD'


def assist_available():
    return bool(os.environ.get(ENV_VAR, '').strip())


def suggest(rows, mode='off', log=print, timeout=120):
    if mode in (None, 'off'):
        return rows
    if mode != 'local':
        raise ValueError('--assist accepts only "off" (the default) or "local"')
    cmd = os.environ.get(ENV_VAR, '').strip()
    if not cmd:
        log(f'--assist local: no local model configured ({ENV_VAR} is not set); using the deterministic template only.')
        return rows
    # Windows takes the command line as one string; elsewhere it is split like a shell would.
    args = cmd if os.name == 'nt' else shlex.split(cmd)
    for row in rows:
        payload = {'fields': row['fields'], 'raw': row['raw'], 'confidence': row['confidence']}
        try:
            out = subprocess.run(args, input=json.dumps(payload), capture_output=True, text=True, timeout=timeout)
            data = json.loads(out.stdout) if out.returncode == 0 and out.stdout.strip() else None
        except (OSError, subprocess.TimeoutExpired, json.JSONDecodeError) as exc:
            log(f'{row["row_id"]}: local assist gave nothing usable ({type(exc).__name__})')
            continue
        if isinstance(data, dict) and data:
            row['assist_suggestions'] = {str(k): v for k, v in data.items()}
    return rows
