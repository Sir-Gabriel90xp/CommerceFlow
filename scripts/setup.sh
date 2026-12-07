#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -f package-lock.json ]]; then npm ci; else npm install; fi
python3 -m venv qa/.venv
qa/.venv/bin/python -m pip install -r qa/requirements.txt
