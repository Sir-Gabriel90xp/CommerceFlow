$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
if (Test-Path package-lock.json) { npm ci } else { npm install }
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
python -m venv qa\.venv
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
qa\.venv\Scripts\python.exe -m pip install -r qa\requirements.txt
exit $LASTEXITCODE
