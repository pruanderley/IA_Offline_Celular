@echo off
chcp 65001 >nul
title IA Off Celular - navegador
cd /d "%~dp0"

echo.
echo   IA Off Celular no navegador
echo   ---------------------------
echo.

REM  Nao da para abrir o index.html com dois cliques. O WebAssembly so usa
REM  varias threads se a pagina vier com os cabecalhos COOP e COEP, e
REM  arquivo aberto direto nao tem cabecalho nenhum. O servidor.py manda.
set PYCMD=
for %%P in (py python python3) do (
  if not defined PYCMD (
    %%P --version >nul 2>&1 && set PYCMD=%%P
  )
)
if not defined PYCMD (
  echo   Nao encontrei o Python.
  echo   Instale em https://python.org e marque "Add to PATH".
  echo.
  pause
  exit /b 1
)

%PYCMD% servidor.py
pause
