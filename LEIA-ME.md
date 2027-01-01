# IA Offline — Celular

Teste de viabilidade: rodar um modelo de linguagem **dentro do aparelho**,
sem internet e sem servidor nenhum.

## O que este repositório prova

Que dá para embutir o `llama.cpp` num app Capacitor — o mesmo tipo de app
do [Chat PC](https://github.com/pruanderley/Chat_IA), que é HTML num WebView.

Isso não era óbvio: **WebView não roda llama.cpp.** É preciso código nativo
compilado para ARM. A ponte é o plugin `llama-cpp-capacitor`, que traz a
biblioteca em C++ e uma camada JNI.

## O que o app faz

A tela principal é uma conversa. Todo o resto — achar, baixar, importar,
carregar, aparência, diagnóstico — mora na folha de ajustes, no ⋮.

- Procura no Hugging Face por nome, ou vai direto aos arquivos de um
  `autor/modelo`. Pergunta quais `.gguf` existem em vez de adivinhar nome.
- Baixa por três caminhos, nessa ordem: o `fetch` do WebView, o Filesystem e
  o plugin. Cada queda vai para o registro com o motivo, porque eles falham
  de formas diferentes em redes diferentes.
- Importa um `.gguf` que já esteja no aparelho, pelo seletor do Android.
- Carrega o modelo e o recarrega sozinho ao reabrir o app.
- Responde em fluxo, palavra por palavra, e mostra no fim quanto tempo levou
  até a primeira palavra e quantos tokens por segundo depois dela.

## Limites reais, medidos antes de começar

| Item | Valor |
|---|---|
| Arquiteturas compiladas | só `arm64-v8a` |
| NDK exigido pelo plugin | 29.0.13113456 |
| CMake exigido | 3.22.1 |
| Java | 21 |

Num aparelho de 8 GB de RAM física, o Android reserva boa parte para si.
Modelos até ~1,6 GB entram com folga; de 1,6 a 3 GB ficam apertados; acima
disso o sistema tende a matar o app antes de terminar de carregar. Por isso
a lista de arquivos marca cada um com **ok**, **justo** ou **grande**.

## Três defeitos do plugin, corrigidos no build

O plugin é a base, mas tem problemas que aparecem só no aparelho. O build
corrige os três, e cada correção confere a si mesma antes de deixar a
compilação seguir.

### 1. A resposta nunca terminava

O laço de geração em `jni.cpp` decidia o fim assim:

```cpp
if (token_output.tok == 2) { // Most models use 2 as EOS token
```

O token 2 é o fim-de-sequência do Llama. Gemma termina o turno no 107, Qwen
no 151645. Para esses o teste nunca é verdadeiro. Pior: o laço ignorava o
`has_next_token`, que o próprio `cap-completion.cpp` mantém e que já leva em
conta EOS, palavras de parada e limite. Sem ele, o laço seguia pedindo tokens
depois do fim — vinham vazios, o texto não crescia, mas a conta subia até o
teto. "Boa noite!" custava 512 tokens e 17 segundos.

### 2. O WebView não baixava nada

Sem um `DownloadListener` registrado no `MainActivity`, um link para arquivo
binário simplesmente não faz nada. Com ele, o pedido vai para o
`DownloadManager` do Android, que grava na pasta Downloads pública **sem
permissão nenhuma** — o dono do arquivo passa a ser o sistema —, mostra
notificação, segue com o app fechado e retoma quedas de conexão.

### 3. O ponto de desempenho

O CMake do plugin compila com `-DLM_GGML_CPU_GENERIC` e `-march=armv8-a`:
backend ARM genérico, sem o produto escalar (`dotprod`) que todo chip de
2018 em diante tem. Funciona, mas deixa velocidade na mesa.

Tirar a flag sozinha não basta — os kernels ARM de verdade moram em
`ggml-cpu/arch/arm/`, que o CMake nem compila, e o link quebra com dezenas
de símbolos ausentes. Então o workflow faz as duas coisas: troca as flags
para `armv8.2-a+dotprod+fp16` e acrescenta `quants.c` e `repack.cpp` do ARM
à lista de fontes. O `i8mm` fica de fora de propósito: exige núcleos de
2021 em diante.

## Assinatura

Todo APK precisa sair com **a mesma chave**. O Android só instala uma
versão por cima da outra se a assinatura bater; com chave diferente, quem
já tem o app precisa desinstalar — e desinstalar apaga o modelo baixado.

O runner do GitHub é descartável: sem uma chave própria, o Gradle cria uma
nova e aleatória a cada execução. Por isso a chave é gerada uma vez, por
você, e guardada nos *secrets* do repositório.

No PC, uma vez só:

```
keytool -genkeypair -v -keystore chave.jks -alias iaoffline   -keyalg RSA -keysize 4096 -validity 10000
```

Guarde o `chave.jks` e as senhas **fora** da pasta do projeto e faça
cópia. Perder essa chave significa nunca mais conseguir atualizar o app
de quem já o instalou.

Depois, em **Settings → Secrets and variables → Actions**, crie quatro:

| Secret | Valor |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | saída de `base64 -w0 chave.jks` (no Windows: `certutil -encode`) |
| `ANDROID_KEYSTORE_PASSWORD` | a senha da keystore |
| `ANDROID_KEY_ALIAS` | `iaoffline` |
| `ANDROID_KEY_PASSWORD` | a senha da chave |

O workflow para com a causa na tela se algum dos quatro faltar, em vez de
compilar um APK que ninguém consegue atualizar. Ao final ele imprime a
impressão digital SHA-256 da assinatura: ela tem que ser **a mesma** em
toda execução.

## Build

O APK sai pelo GitHub Actions, aba **Actions → APK → Run workflow**.
O `versionCode` vem do número da execução, então cada APK se anuncia como
uma versão maior que a anterior.
A compilação do C++ demora bem mais que um build web — dezenas de minutos
é o esperado, não é travamento.
