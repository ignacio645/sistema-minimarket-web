@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo No se encontro Node.js. Instale la version LTS desde https://nodejs.org y vuelva a abrir este archivo.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Instalando dependencias, esto puede tardar un minuto...
  call npm install
  if errorlevel 1 (
    echo Fallo la instalacion. Revise su conexion a internet.
    pause
    exit /b 1
  )
)
if not exist data\minimarket.db (
  echo Creando la base de datos con los minimarkets de ejemplo...
  call npm run seed
)
start "" http://localhost:5500
echo Sistema iniciado. Para detenerlo, cierre esta ventana o presione Ctrl+C.
call npm start
pause
