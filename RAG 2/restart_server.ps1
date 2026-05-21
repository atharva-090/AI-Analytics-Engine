# Force restart script for Windows
Write-Host "Stopping all Python processes..." -ForegroundColor Yellow
Get-Process python -ErrorAction SilentlyContinue | Stop-Process -Force

Write-Host "Cleaning Python cache..." -ForegroundColor Yellow
Remove-Item -Recurse -Force __pycache__ -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force *.pyc -ErrorAction SilentlyContinue

Write-Host "Starting server..." -ForegroundColor Green
python -m uvicorn combined_v2:app --host 0.0.0.0 --port 8001 --reload
