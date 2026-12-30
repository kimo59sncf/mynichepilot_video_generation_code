@echo off
setlocal EnableExtensions
chcp 65001 >nul
title MyNichePilot - Studio VIP
cd /d "%~dp0"

set "PORT=47631"
if not "%~1"=="" set "PORT=%~1"

echo ============================================================
echo    MyNichePilot - Interface VIP (Studio de Production)
echo ============================================================
echo.

where python >nul 2>nul
if errorlevel 1 (
    echo [ERREUR] Python 3 introuvable dans le PATH.
    echo          Installez Python 3.10+ puis relancez ce script.
    pause
    exit /b 1
)

rem Verifie / installe les dependances
python -c "import PIL, numpy, scipy, edge_tts, arabic_reshaper, bidi, fontTools" >nul 2>nul
if errorlevel 1 (
    echo [INFO] Installation des dependances Python depuis requirements.txt...
    python -m pip install -r requirements.txt
    echo.
)

rem Style "Anime familial" : facultatif, installe seulement si Node.js est present
where node >nul 2>nul
if not errorlevel 1 if not exist "anime\node_modules" (
    echo [INFO] Installation du style Anime familial...
    pushd anime
    call npm ci
    popd
    echo.
)

echo [OK]   Demarrage du serveur sur http://127.0.0.1:%PORT%
echo [OK]   Arret du serveur : Ctrl+C dans cette fenetre.
echo.

rem Attend l'identite exacte de MyNichePilot avant d'ouvrir le navigateur
start "" /b python scripts\open_when_ready.py "http://127.0.0.1:%PORT%"

python server.py --port %PORT%

pause