# Cria a chave que assina o APK. Rode UMA VEZ, no PowerShell, no seu PC.
#
# POR QUE ISTO EXISTE
# Todo APK precisa sair com a MESMA assinatura. O Android so instala uma
# versao por cima da outra se a assinatura bater; com chave diferente, quem
# ja tem o app precisa desinstalar -- e desinstalar apaga o modelo baixado,
# que pode ser 1,6 GB.
#
# O runner do GitHub e descartavel: sem uma chave sua, o Gradle inventa uma
# nova e aleatoria a cada compilacao. Por isso a chave nasce aqui, no seu
# computador, e so a copia em base64 vai para os secrets do repositorio.
#
# ONDE A CHAVE FICA
# Em %USERPROFILE%\chaves-ia-off-celular\ -- FORA da pasta do projeto, de
# proposito: dentro dela, um dia ela acabaria num commit.
#
# GUARDE E FACA COPIA. Perder esta chave significa nunca mais conseguir
# atualizar o app de quem ja o instalou. Nao ha como recuperar.
#
# USO:  powershell -ExecutionPolicy Bypass -File .github\criar-chave.ps1

$ErrorActionPreference = 'Stop'

$ALIAS  = 'iaoffcelular'
$PASTA  = Join-Path $env:USERPROFILE 'chaves-ia-off-celular'
$CHAVE  = Join-Path $PASTA 'chave.jks'
$B64    = Join-Path $PASTA 'chave-base64.txt'

Write-Host ''
Write-Host '  Chave de assinatura do IA Off Celular' -ForegroundColor Cyan
Write-Host '  -------------------------------------'
Write-Host ''

# ---- 1. o keytool existe? ----
$keytool = Get-Command keytool -ErrorAction SilentlyContinue
if (-not $keytool) {
    Write-Host '  O comando keytool nao foi encontrado.' -ForegroundColor Yellow
    Write-Host '  Ele vem junto com o Java. Para instalar com o Scoop:'
    Write-Host ''
    Write-Host '      scoop bucket add java'
    Write-Host '      scoop install temurin21-jdk'
    Write-Host ''
    Write-Host '  Feche e reabra o PowerShell e rode este script de novo.'
    exit 1
}
Write-Host ("  keytool: " + $keytool.Source)

# ---- 2. ja existe uma chave? ----
if (Test-Path $CHAVE) {
    Write-Host ''
    Write-Host '  JA EXISTE uma chave em:' -ForegroundColor Yellow
    Write-Host ("      " + $CHAVE)
    Write-Host ''
    Write-Host '  Se voce ja publicou um APK com ela, NAO crie outra: quem'
    Write-Host '  instalou nao conseguiria atualizar. Use a que esta ai.'
    Write-Host ''
    $r = Read-Host '  Digite APAGAR para criar uma nova mesmo assim, ou Enter para sair'
    if ($r -ne 'APAGAR') { exit 0 }
    Remove-Item $CHAVE -Force
}

New-Item -ItemType Directory -Force -Path $PASTA | Out-Null

# ---- 3. gerar ----
Write-Host ''
Write-Host '  O keytool vai pedir uma senha. Escolha uma e ANOTE --' -ForegroundColor Cyan
Write-Host '  voce vai precisar dela daqui a pouco, nos secrets.'
Write-Host '  Quando ele perguntar nome, cidade e pais, pode deixar em'
Write-Host '  branco; so o ultimo "esta correto?" precisa de um "sim".'
Write-Host ''

# A senha NAO passa pela linha de comando de proposito: ali ela ficaria no
# historico do PowerShell. O keytool pergunta, e o que voce digita nao e
# gravado em lugar nenhum.
& keytool -genkeypair -v -keystore $CHAVE -alias $ALIAS `
          -keyalg RSA -keysize 4096 -validity 10000

if (-not (Test-Path $CHAVE)) {
    Write-Host ''
    Write-Host '  A chave nao foi criada. Nada foi alterado.' -ForegroundColor Red
    exit 1
}

# ---- 4. base64 para o secret ----
# -w0 do Linux nao existe aqui, e o certutil quebra em linhas e poe
# cabecalho. Isto da uma linha so, limpa.
[Convert]::ToBase64String([IO.File]::ReadAllBytes($CHAVE)) |
    Set-Content -Path $B64 -NoNewline -Encoding ASCII

$tam = (Get-Item $B64).Length

Write-Host ''
Write-Host '  Pronto.' -ForegroundColor Green
Write-Host ''
Write-Host ('  chave:   ' + $CHAVE)
Write-Host ('  base64:  ' + $B64 + '   (' + $tam + ' caracteres)')
Write-Host ''
Write-Host '  AGORA, no GitHub:' -ForegroundColor Cyan
Write-Host '  Settings > Secrets and variables > Actions > New repository secret'
Write-Host ''
Write-Host '    ANDROID_KEYSTORE_BASE64     todo o conteudo de chave-base64.txt'
Write-Host '    ANDROID_KEYSTORE_PASSWORD   a senha que voce acabou de escolher'
Write-Host ('    ANDROID_KEY_ALIAS           ' + $ALIAS)
Write-Host '    ANDROID_KEY_PASSWORD        a mesma senha'
Write-Host ''
Write-Host '  Depois disso, Actions > APK > Run workflow.'
Write-Host ''
Write-Host '  E GUARDE A PASTA chaves-ia-off-celular EM OUTRO LUGAR TAMBEM.' -ForegroundColor Yellow
Write-Host '  Perder essa chave = nunca mais atualizar o app de quem instalou.'
Write-Host ''

explorer.exe $PASTA
