$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "../qa")
.\.venv\Scripts\python.exe -m pytest --html=reports/report.html --self-contained-html @args
exit $LASTEXITCODE
