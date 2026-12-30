$ErrorActionPreference = "Stop"
$env:SIR_ROOT = Join-Path $PSScriptRoot "spend_it_right"
$python = "C:\Users\sg238\.sir_venv\Scripts\python.exe"
if (-not (Test-Path $python)) {
    throw "Python venv not found at $python"
}
Write-Host "Starting Spend It Right FastAPI ML backend on http://localhost:8000 ..."
& $python -m uvicorn api:app --app-dir $env:SIR_ROOT --host 0.0.0.0 --port 8000
