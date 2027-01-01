#!/usr/bin/env python3
"""
Insere o signingConfigs de release no build.gradle que o Capacitor gera.

POR QUE EXISTE
O  cap add android  refaz a pasta android/ do zero a cada compilacao, a
partir do modelo do Capacitor. Esse modelo nao tem signingConfigs: sem
ele, o Gradle assina o debug com  ~/.android/debug.keystore , que o
runner descartavel do GitHub cria NOVO, com chave aleatoria, toda vez.

Resultado: cada APK tem uma assinatura diferente, e o Android recusa
instalar por cima do anterior (INSTALL_FAILED_UPDATE_INCOMPATIBLE). Quem
ja tem o app precisa desinstalar — e desinstalar apaga o modelo baixado.

As senhas NAO sao escritas aqui: ficam em System.getenv, porque o
build.gradle aparece inteiro no log do Actions.

USO:  python3 .github/assinar-gradle.py android/app/build.gradle
"""
import io
import re
import sys

CAMINHO = sys.argv[1] if len(sys.argv) > 1 else 'android/app/build.gradle'

BLOCO = (
    "    signingConfigs {\n"
    "        release {\n"
    "            storeFile file('chave.jks')\n"
    "            storePassword System.getenv('SENHA_LOJA')\n"
    "            keyAlias System.getenv('ALIAS')\n"
    "            keyPassword System.getenv('SENHA_ALIAS')\n"
    "        }\n"
    "    }\n"
)

s = io.open(CAMINHO, encoding='utf-8').read()

if 'signingConfigs' in s:
    print('  ja tinha signingConfigs — nada a fazer')
    sys.exit(0)

if '    buildTypes {' not in s:
    sys.stderr.write('ERRO: nao achei o bloco buildTypes em %s\n' % CAMINHO)
    sys.exit(1)

s = s.replace('    buildTypes {', BLOCO + '    buildTypes {', 1)

# O  release {  de dentro do buildTypes recebe a referencia. A busca e
# ancorada no buildTypes para nao acertar o release do signingConfigs
# que acabou de entrar logo acima.
novo, n = re.subn(
    r'(buildTypes \{\s*\n\s*release \{)',
    r'\1\n            signingConfig signingConfigs.release',
    s, count=1)
if n != 1:
    sys.stderr.write('ERRO: nao achei o release dentro do buildTypes\n')
    sys.exit(1)

io.open(CAMINHO, 'w', encoding='utf-8').write(novo)
print('  signingConfigs inserido e ligado ao release')
