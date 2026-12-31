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

1. Pergunta ao Hugging Face quais arquivos `.gguf` existem num repositório —
   em vez de adivinhar nome de arquivo, que é como esses apps costumam quebrar.
2. Baixa o escolhido, com progresso e cancelamento.
3. Carrega o modelo na memória, com contexto e número de threads ajustáveis.
4. Responde uma pergunta e mostra **tokens por segundo** medidos no aparelho.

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

## Um ponto de desempenho ainda por resolver

O CMake do plugin compila com `-DLM_GGML_CPU_GENERIC`, que constrói um
backend ARM genérico, sem as instruções `dotprod` e `i8mm` que os chips
modernos têm. Funciona, mas deixa velocidade na mesa. Fica anotado para
depois de o build fechar.

## Build

O APK sai pelo GitHub Actions, aba **Actions → APK → Run workflow**.
A compilação do C++ demora bem mais que um build web — dezenas de minutos
é o esperado, não é travamento.
