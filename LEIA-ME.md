# IA Off Celular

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
- Aceita **vários anexos** de uma vez: texto de todo tipo, **PDF** (pelo
  PDF.js, que vive em `www/vendor` e só é carregado quando o primeiro PDF
  chega) e **imagem** — esta só com um modelo de visão e o seu projetor
  carregados em Ajustes › Visão, porque um modelo de texto aceita a imagem
  e inventa a resposta.
- Mostra a resposta em **Markdown**: títulos, listas, negrito, citações e
  blocos de código com botão de copiar.

## Qual arquivo baixar faz mais diferença que o código

Medido no aparelho, num Qwen2.5-3B: **1,2 tok/s em IQ3_M**. O mesmo modelo
em Q4_0 tende a ser várias vezes mais rápido. Dois motivos se somam.

**O repack.** O llama.cpp reorganiza os pesos na carga para um formato que
as instruções do ARM processam várias linhas de uma vez — é a otimização
que o passo "Acelerar o llama.cpp para o ARM real" liga. Mas ela só existe
para alguns tipos, e a lista está no próprio código que compilamos, em
`ggml-cpu/repack.cpp`:

    F32, IQ4_NL, Q2_K, Q4_0, Q4_K, Q8_0, Q8_K

Um arquivo fora dessa lista não recebe nada desse trabalho.

**As i-quants.** Os tipos `IQ*` reconstroem cada peso por tabela de
consulta, em vez de conta direta. Comprimem mais e decodificam mais
devagar.

Junte os dois e um `IQ3_M` fica sem o repack **e** com a tabela de consulta
— o pior dos dois mundos num celular. O app agora diz isso na lista de
arquivos, antes do download, e no estado do modelo carregado.

`Q4_0` é o melhor caso: está na lista e é o tipo para o qual o caminho ARM
foi escrito.

## A janela da conversa

Aqui estava o motivo de até um “bom dia” custar caro.

O plugin guarda o cache da atenção e só reprocessa o que mudou no **começo**
do prompt — é o `common_part()` do `cap-completion.cpp`. O código mandava
`messages: slice(-8)`, uma janela deslizante. Parece barato e é o contrário:
na nona mensagem a primeira sai da janela, o começo do prompt muda, e o cache
inteiro vira lixo. Dali em diante **toda** mensagem custa como se fosse a
primeira, por mais curta que seja.

Agora o corte só anda para a frente, e quando anda, descarta metade do
histórico de uma vez. Medido numa conversa de 25 trocas: o início do prompt
mudava 21 vezes em 24 mensagens; passou a mudar 6 — e a janela ainda carrega
mais histórico do que as 8 mensagens fixas de antes.

Junto com isso, três parâmetros do `initContext` que não estavam em uso:
`flash_attn`, `cache_type_k/v` em `q8_0` (metade da memória do `f16`) e
`ctx_shift`. Nem todo modelo aceita o `flash_attn`, então há dois conjuntos:
se o rápido falhar, o seguro entra sozinho e o estado do modelo diz qual
pegou.

## O Markdown é escrito à mão, de propósito

O renderizador **nunca** usa `innerHTML`: cria nó a nó e todo texto entra por
`textContent`. Não há por onde o modelo, um PDF anexado ou o nome de um
repositório do Hugging Face injetarem HTML na tela. Uma biblioteca traria o
`innerHTML` de volta junto com um sanitizador para consertar depois; não
precisar de sanitizador é melhor do que ter um.

## Ícones

O desenho está em `.github/desenhar-icones.py`, com as medidas escritas em
vez de adivinhadas num editor; os PNG ficam em `assets/`. Como o
`cap add android` refaz a pasta `android/` a cada compilação, o workflow roda
o `@capacitor/assets` **depois** dele, toda vez — senão o APK sai com o
robozinho verde padrão.

A marca cabe dentro de 62% do lado porque o ícone adaptativo do Android só
garante os 66% centrais: fora disso, as pernas do chip seriam cortadas em
metade dos aparelhos.

## A versão para o navegador do PC (pasta `pwa/`)

O mesmo app, rodando no notebook. **Não é o mesmo motor**: o
`llama-cpp-capacitor` é Código nativo ARM dentro do APK e não existe num
navegador. No lugar dele entra o [wllama](https://github.com/ngxson/wllama),
que é o próprio llama.cpp compilado para WebAssembly.

Para não manter duas cópias do app, `pwa/ponte.js` **finge ser a ponte do
Capacitor**: implementa `initContext`, `chat`, `completion`, `stopCompletion`
e os eventos de token por cima do wllama. Assim `pwa/index.html` é quase o
mesmo arquivo de `www/index.html` — conversa, Markdown, anexos, PDF, temas e
a janela de contexto são o mesmo código já provado.

### Por que tem um servidor junto

Não adianta abrir o `index.html` com dois cliques. O WebAssembly só usa
várias threads se o navegador liberar o `SharedArrayBuffer`, e ele só libera
com os cabeçalhos `Cross-Origin-Opener-Policy` e
`Cross-Origin-Embedder-Policy`. Um arquivo aberto com `file://` não tem
cabeçalho nenhum. A diferença medida publicamente num Qwen2.5 0.5B foi de
**0,9 contra 9,6 tokens por segundo**.

É também por isso que esta versão **não** fica boa no GitHub Pages: o Pages
não envia esses cabeçalhos, e o contorno conhecido é um service worker que
os injeta (`coi-serviceworker`). Servindo do próprio PC, dá para mandá-los
de verdade — mais simples e mais rápido.

Rode o `pwa\iniciar.bat`. A própria tela diz, no diagnóstico dos Ajustes,
se o isolamento pegou.

### O formato do pedaço do stream

Vale anotar porque custou caro: o `.d.ts` do wllama descreve
`ChatCompletionChunk` com um campo `content`, e **não é isso que chega no
`onData`**. O que chega é o pedaço cru que o llama.cpp devolve, no formato
da OpenAI:

```
choices[0].delta.content     numa conversa
choices[0].text              numa completion bruta
```

Lendo `c.content`, o resultado era sempre `undefined`: o modelo respondia
inteiro e a resposta era jogada fora na entrada da ponte. O sintoma na tela
era "(sem resposta)" com zero tokens. A ponte agora lê as quatro formas.

### Por que o build de compatibilidade **não** está aqui

Acima de 2,5 GB (`RPC_CONFIG.autoMinSize`) o wllama espalha o modelo por
várias instâncias WebAssembly, e esse caminho exige **JSPI** no navegador
ou o build de compatibilidade, que tem 17 MB.

Todo Chrome e Edge atual tem JSPI — dá para conferir no próprio
diagnóstico dos Ajustes, que mostra JSPI, SIMD relaxado e se dá para
espalhar. Por isso os 17 MB ficaram de fora: seriam peso permanente no
repositório para cobrir um caso que não acontece nesta máquina.

Se um dia fizer falta — um navegador antigo, ou o diagnóstico dizendo
`JSPI: não` — é uma linha: `npm pack @wllama/wllama-compat`, pôr o `.wasm`
em `pwa/vendor/wllama/` e trocar o `setCompat(null)` do `ponte.js` pelo
caminho local.

### O que não atravessa

A visão (o wllama carrega o projetor, mas a passagem de imagem ainda não
está montada aqui), a varredura de `.gguf` no aparelho e o gerenciador de
download do Android. Os modelos ficam no armazenamento do navegador, pelo
`cacheManager` do wllama: baixou uma vez, abre offline nas próximas.

E os modelos precisam ser menores — de 0,5B a 1,5B é o realista no
navegador.

## Os limites saem da máquina, não do código

Eram dois números chumbados — 1,6 GB e 3 GB — tirados de **um** aparelho.
Num PC de 32 GB isso é bobagem; num telefone de 4 GB é otimista demais.

Agora a conta sai de `navigator.deviceMemory` (RAM em GB) e de
`userAgentData.mobile` (telefone ou computador), porque o Android reserva
bem mais para si do que o Windows. No navegador entra um teto a mais, e
esse é de endereço e não de memória: **uma instância WebAssembly tem 4 GB**,
qualquer que seja o tamanho da máquina.

| Máquina | Confortável | Aperta até |
|---|---|---|
| Celular 8 GB, no APK | 1,6 GB | 3,0 GB |
| Notebook 8 GB, no navegador | 2,2 GB | 3,5 GB (teto do WASM) |
| PC 16 GB, no navegador | 3,5 GB | 3,5 GB (teto do WASM) |
| PC 32 GB, no APK | 9,0 GB | 14,4 GB |

A primeira linha reproduz o que estava medido neste LEIA-ME antes de a
fórmula existir, o que é um bom sinal de que ela não foi inventada.

**E nada disso bloqueia.** O limite é aviso: há uma caixa *"Tentar modelos
acima do limite"* nos Ajustes. O Chrome não informa mais que 8 GB de RAM,
então quem tem mais do que isso precisa mesmo passar por cima — e a tela
diz isso. Avisar é informar; impedir seria decidir no lugar de quem tem o
computador na frente.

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

O runner do GitHub é descartável: sem uma chave fixa, o Gradle inventa uma
nova e aleatória a cada compilação. Por isso há duas.

**A de teste** (`chave-de-teste.jks`) está versionada aqui e entra sozinha
quando os *secrets* não existem. Não é segredo nenhum: senha `android`,
alias `androiddebugkey`, os valores de sempre, e o arquivo está num
repositório público. Ela resolve o dia a dia — toda versão tem a mesma
assinatura, então uma instala por cima da outra e não é preciso
desinstalar a cada teste.

Para **distribuir** ela não serve: qualquer um pode assinar com ela um APK
que o Android considera este mesmo app. Aí entra **a sua**, que nasce no
seu computador e vive nos *secrets*. O workflow avisa no log, e nas notas
da release, com qual das duas o APK saiu.

Trocar de uma para a outra **quebra a atualização** de quem instalou com a
anterior. Então: use a de teste enquanto o app é só seu, e mude para a sua
**antes** de compartilhar com alguém.

No PC, uma vez só, no PowerShell, de dentro da pasta do projeto:

```
powershell -ExecutionPolicy Bypass -File .github\criar-chave.ps1
```

O script confere se o `keytool` existe (e diz como instalar pelo Scoop se
não existir), gera a chave em `%USERPROFILE%\chaves-ia-off-celular\` —
**fora** da pasta do projeto, de propósito, porque dentro dela um dia ela
acabaria num commit — e já escreve o base64 numa linha só, pronto para
colar. A senha é digitada no próprio `keytool` e não na linha de comando,
onde ficaria no histórico do PowerShell.

Guarde essa pasta **em outro lugar também**. Perder a chave significa nunca
mais conseguir atualizar o app de quem já o instalou; não há recuperação.

Depois, em **Settings → Secrets and variables → Actions**, crie quatro:

| Secret | Valor |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | o conteúdo de `chave-base64.txt` |
| `ANDROID_KEYSTORE_PASSWORD` | a senha da keystore |
| `ANDROID_KEY_ALIAS` | `iaoffcelular` |
| `ANDROID_KEY_PASSWORD` | a mesma senha (o formato PKCS12, padrão do keytool, não aceita uma senha separada para a chave) |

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
