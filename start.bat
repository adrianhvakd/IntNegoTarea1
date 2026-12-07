@echo off
setlocal EnableExtensions

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"
set "BACKEND_DIR=%ROOT_DIR%\backend"
set "FRONTEND_DIR=%ROOT_DIR%\frontend"
set "VENV_DIR=%BACKEND_DIR%\.venv"
set "VENV_PYTHON=%VENV_DIR%\Scripts\python.exe"
set "VENV_PIP=%VENV_DIR%\Scripts\pip.exe"
set "VENV_UVICORN=%VENV_DIR%\Scripts\uvicorn.exe"

echo ============================================================
echo   DataShield AI - Lanzador para Windows
echo ============================================================

where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python no esta instalado o no esta en el PATH.
    echo Instala Python 3.11 - 3.13 desde https://www.python.org/downloads/
    echo y marca la casilla "Add python.exe to PATH".
    pause
    exit /b 1
)

where pnpm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] pnpm no esta instalado o no esta en el PATH.
    echo Instala Node.js LTS desde https://nodejs.org/ y luego ejecuta:
    echo   npm install -g pnpm
    pause
    exit /b 1
)

if not exist "%VENV_UVICORN%" (
    echo [1/3] Creando entorno virtual Python en backend\.venv...
    python -m venv "%VENV_DIR%"
    if errorlevel 1 (
        echo [ERROR] No se pudo crear el entorno virtual de Python.
        pause
        exit /b 1
    )
    echo [2/3] Instalando dependencias del backend...
    "%VENV_PYTHON%" -m pip install --upgrade pip
    "%VENV_PIP%" install -r "%BACKEND_DIR%\requirements.txt"
    if errorlevel 1 (
        echo [ERROR] Fallo la instalacion de dependencias Python.
        pause
        exit /b 1
    )
)

if not exist "%FRONTEND_DIR%\node_modules" (
    echo [3/3] Instalando dependencias del frontend con pnpm...
    pushd "%FRONTEND_DIR%"
    call pnpm install
    if errorlevel 1 (
        popd
        echo [ERROR] Fallo la instalacion de dependencias del frontend.
        pause
        exit /b 1
    )
    popd
)

echo.
echo   Backend API : http://localhost:8000
echo   Swagger Docs: http://localhost:8000/docs
echo   Frontend UI : http://localhost:5173
echo ============================================================
echo   Abriendo Backend y Frontend en ventanas separadas...
echo   (Cierra esas dos ventanas para detener los servidores.)
echo.

start "DataShield AI - Backend (FastAPI)" cmd /k "cd /d "%BACKEND_DIR%" && "%VENV_UVICORN%" app.main:app --host 0.0.0.0 --port 8000 --reload"
start "DataShield AI - Frontend (Vite)" cmd /k "cd /d "%FRONTEND_DIR%" && pnpm dev --host 0.0.0.0 --port 5173"

echo Listo. Abre http://localhost:5173 en tu navegador.
endlocal
