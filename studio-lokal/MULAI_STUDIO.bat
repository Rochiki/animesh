@echo off
title Studio Produksi Video ^& Film AI Lokal
echo ==========================================================
echo   Menyalakan Studio Produksi Video ^& Film AI Lokal...
echo ==========================================================

cd /d "%~dp0"

if not exist ".env" (
    copy ".env.example" ".env" >nul
)

if not exist "backend\.venv\Scripts\python.exe" (
    echo [1/4] Menyiapkan lingkungan Python lokal...
    python -m venv backend\.venv
    backend\.venv\Scripts\pip install -r backend\requirements.txt
)

if not exist "frontend\node_modules" (
    echo [2/4] Menyiapkan antarmuka Studio...
    pushd frontend
    call npm install
    popd
)

if not exist "frontend\.next" (
    echo [2b/4] Membangun tampilan Studio mode cepat (sekali saja)...
    pushd frontend
    call npm run build
    popd
)

echo [3/4] Menyalakan server mesin Studio...
start "Backend Studio Video AI" /min cmd /c "cd /d %~dp0backend && .venv\Scripts\uvicorn main:app --host 127.0.0.1 --port 8000"

timeout /t 3 /nobreak >nul

echo [4/4] Menyalakan tampilan Studio mode cepat dan membuka browser...
start "Frontend Studio Video AI" /min cmd /c "cd /d %~dp0frontend && npm run start"

timeout /t 4 /nobreak >nul
start http://localhost:3000

echo.
echo Studio Video AI sudah berjalan di http://localhost:3000
echo Biarkan jendela server tetap terbuka selama menggunakan studio.
pause
