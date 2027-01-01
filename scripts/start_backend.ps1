$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$env:SIR_ROOT = Join-Path $repoRoot "spend_it_right"

$localVenv = Join-Path $repoRoot ".venv"
$localPython = Join-Path $localVenv "Scripts\python.exe"
$sharedPython = Join-Path $env:USERPROFILE ".sir_venv\Scripts\python.exe"

if (Test-Path $localPython) {
    $python = $localPython
} elseif (Test-Path $sharedPython) {
    # Reuse existing user-level venv outside OneDrive when available
    $python = $sharedPython
} else {
    Write-Host "First run: setting up Python environment in $localVenv ..."
    python -m venv $localVenv
    $python = $localPython
    & $python -m pip install -r (Join-Path $repoRoot "spend_it_right\requirements.txt")
}

# Automatically free port 8000 if an old backend process is still listening
$existing = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue
if ($existing) {
    $pids = $existing | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($p in $pids) {
        if ($p -and $p -ne 0) {
            Write-Host "Stopping existing process on port 8000 (PID $p)..."
            Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
        }
    }
    Start-Sleep -Seconds 1
}

Write-Host "Using Python: $python"
Write-Host "Starting Spend It Right FastAPI ML backend on http://localhost:8000 ..."
& $python -m uvicorn api:app --app-dir $env:SIR_ROOT --host 0.0.0.0 --port 8000
