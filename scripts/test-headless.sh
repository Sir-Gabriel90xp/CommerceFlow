#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../qa"
.venv/bin/python -m pytest --html=reports/report.html --self-contained-html "$@"
