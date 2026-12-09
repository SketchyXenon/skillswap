$projectDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting backend..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$projectDir\backend'; .\.venv\Scripts\Activate.ps1; python manage.py runserver"

Write-Host "Starting frontend..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$projectDir\frontend'; npm run dev"

Write-Host "Both servers are starting up...".

Read-Host "Press Enter to close this window"