/* ===================================================================
   PONTE — o mesmo app, com outro motor por baixo

   O IA Off Celular do telefone fala com o llama-cpp-capacitor: C++
   compilado para arm64, alcancado por JNI. No navegador isso nao existe.

   Mas o app so toca no nativo atraves de um punhado de chamadas:
   initContext, completion, chat, stopCompletion, addListener e pouco
   mais. Entao, em vez de reescrever o app, este arquivo finge ser a
   ponte do Capacitor e implementa aquelas chamadas por cima do wllama --
   o proprio llama.cpp compilado para WebAssembly.

   O resultado: www/index.html e pwa/index.html sao quase o mesmo
   arquivo. Conversa, Markdown, anexos, PDF, temas, a janela de contexto
   -- tudo que ja estava provado continua igual, sem uma segunda copia
   para manter.

   O QUE MUDA DE VERDADE

   - "Caminho do arquivo" aqui nao e caminho de disco. O navegador nao
     tem um. Um modelo baixado e identificado pela URL de onde veio, e um
     modelo escolhido do computador, por uma chave que aponta para o Blob
     guardado na memoria. O app passa a string adiante sem olhar dentro,
     entao funciona.

   - Quem guarda os modelos e o cacheManager do proprio wllama, que usa o
     armazenamento do navegador. Nao ha pasta para escolher, entao o
     cartao de destino some.

   - Varias threads dependem do SharedArrayBuffer, que o navegador so
     libera com os cabecalhos COOP e COEP. Quem os manda e o servidor.py
     ao lado. Sem ele, roda numa thread so, varias vezes mais devagar --
     e a tela diz qual dos dois aconteceu.
   =================================================================== */

(() => {
  'use strict';

  /* A chave e 'default', e nao 'wasm'. O proprio pacote mostra a diferenca
     em wasm-from-cdn.js: o build principal usa { default: ... } e so o
     build de compatibilidade usa { wasm: ... }. Trocar os dois nao da erro
     ao criar a instancia -- da na hora de carregar o modelo, com a
     mensagem '"default" is missing from pathConfig'. */
  const CAMINHOS = { default: './vendor/wllama/wllama.wasm' };

  let wllama = null;          // a instancia, criada na primeira carga
  let carregado = null;       // qual "caminho" esta carregado agora
  let abortando = null;       // AbortController da geracao em curso
  let paradoPorNos = false;   // true so quando o proprio app mandou parar
  const blobs = new Map();    // chave -> Blob, para arquivo do computador
  const ouvintes = new Map(); // evento -> Set de funcoes

  // ---------- eventos, no formato que o app ja espera ----------
  function emitir(evento, dados){
    const s = ouvintes.get(evento);
    if(!s) return;
    for(const f of Array.from(s)){
      try{ f(dados); }catch(e){ console.error(e); }
    }
  }
  function addListener(evento, fn){
    if(!ouvintes.has(evento)) ouvintes.set(evento, new Set());
    ouvintes.get(evento).add(fn);
    return Promise.resolve({ remove: () => { ouvintes.get(evento).delete(fn); } });
  }

  // ---------- a instancia ----------
  async function instancia(){
    if(wllama) return wllama;
    const mod = await import('./vendor/wllama/wllama.js');
    wllama = new mod.Wllama(CAMINHOS, { allowOffline: true });
    // O compat vem de um CDN. Este app tem que funcionar sem internet, e
    // desligar isso e o que garante que nada seja buscado fora.
    try{ wllama.setCompat(null); }catch(e){}
    return wllama;
  }

  const ehBlob = c => typeof c === 'string' && c.startsWith('arquivo:');

  /* O QUE ESTE NAVEGADOR CONSEGUE FAZER

     Os numeros vem do proprio wllama (RPC_CONFIG, no index.js dele):

       autoMinSize   2,5 GB  abaixo disso cabe numa instancia so
       mainMemMax    3,5 GB  acima disso ele espalha por workers de RPC
       singleThread  4 GB    sem varias threads, falha acima disso

     Espalhar por workers exige JSPI no navegador OU o build de
     compatibilidade. Este app nao carrega o compat -- sao 17 MB, e todo
     Chrome e Edge atual tem JSPI -- entao o que manda aqui e o JSPI.

     Por isso o veto nao e mais um numero fixo. Ele era 3,5 GB sempre, e
     isso barrava modelos que funcionam neste navegador. */
  function capacidades(){
    const jspi = typeof WebAssembly !== 'undefined' && !!WebAssembly.Suspending;
    const simd = (() => {
      try{
        return WebAssembly.validate(new Uint8Array([
          0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,15,1,13,0,
          65,0,253,15,65,0,253,15,253,128,2,11]));
      }catch(e){ return false; }
    })();
    const varias = !!self.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined';
    // Espalhar por workers precisa das duas coisas.
    const espalha = varias && jspi;
    const teto = espalha ? Infinity : (varias ? 3.5 * 1073741824 : 3.9 * 1073741824);
    return { jspi, simd, varias, espalha, teto };
  }

  /* POR QUE ESTA FUNCAO EXISTE

     A primeira versao fazia  if(/abort/i.test(erro)) engolir  para ignorar
     quando o proprio app manda parar. Mas o Emscripten chama ABORT quando
     fica sem memoria -- entao o filtro engolia, em silencio, justamente o
     erro que precisava ser lido. O sintoma na tela era uma resposta vazia,
     '(sem resposta)', sem nenhuma pista do motivo.

     Agora so o que NOS mandamos parar e ignorado, pela marca paradoPorNos.
     Qualquer outra coisa sobe -- e, quando e um ABORT do Emscripten, sobe
     traduzida, porque '(ABORT)' sozinho nao diz nada a ninguem. */
  /* O TEXTO DO PEDACO.

     Aqui estava o bug que calava o modelo. A ponte lia  c.content , porque
     e isso que o .d.ts do pacote descreve em ChatCompletionChunk. Mas os
     tipos descrevem outra coisa: o que chega no onData e o pedaco CRU que
     o llama.cpp devolve, no formato da OpenAI. O texto mora em

         choices[0].delta.content     numa conversa
         choices[0].text              numa completion bruta

     Como  c.content  era sempre undefined, nada acumulava, e a propria
     guarda que eu tinha posto disparava dizendo que o modelo nao gerou
     token nenhum. Ele gerava: a resposta era jogada fora na entrada.

     Le-se das quatro formas de proposito. Custa nada e sobrevive a uma
     mudanca de formato numa versao seguinte. */
  function textoDoPedaco(c){
    if(!c) return '';
    const e = Array.isArray(c.choices) ? c.choices[0] : null;
    if(e){
      if(e.delta && typeof e.delta.content === 'string') return e.delta.content;
      if(typeof e.text === 'string') return e.text;
      if(e.message && typeof e.message.content === 'string') return e.message.content;
    }
    if(typeof c.content === 'string') return c.content;
    if(typeof c.text === 'string') return c.text;
    return '';
  }

  /* Quantos tokens, e a que velocidade -- pelo que o motor mede, e nao
     pelo relogio do JavaScript dividido por uma estimativa. */
  function medidas(c){
    if(!c) return null;
    const u = c.usage || {};
    const t = c.timings || {};
    const toks = Number(u.completion_tokens) || Number(t.predicted_n) || 0;
    const porSeg = Number(t.predicted_per_second) ||
      (t.predicted_ms && toks ? toks / (t.predicted_ms / 1000) : 0);
    return toks ? { toks, porSeg } : null;
  }

  /* AS PARADAS.

     O app sempre mandou uma lista 'stop' nos parametros, e a ponte jogava
     fora. No Android isso nem importava: o plugin nativo tambem descartava
     -- o jni.cpp so lia n_predict e temperature -- e foi preciso um patch
     no build para a lista passar a valer.

     Aqui nao precisa de patch nenhum: o wllama expoe 'stop' na sua API
     compativel com a da OpenAI. Era so repassar. */
  function paradas(p){
    const v = p && p.stop;
    if(!v) return undefined;
    const lista = (Array.isArray(v) ? v : [v])
      .map(x => String(x || '').trim()).filter(Boolean);
    return lista.length ? lista : undefined;
  }

  function traduzir(e){
    const m = String((e && e.message) || e || '');
    if(/\bABORT\b|out of memory|OOM|memory access out of bounds|Cannot enlarge memory/i.test(m)){
      return new Error(
        'o WebAssembly ficou sem memoria. Uma instancia tem teto de 4 GB, e dentro ' +
        'dele precisa caber o modelo, o cache de atencao do contexto e as threads. ' +
        'Tente um modelo menor, um contexto menor (1024) ou menos threads.');
    }
    return e instanceof Error ? e : new Error(m || 'falhou sem dizer o motivo');
  }

  /* O armazenamento do navegador pode simplesmente nao responder: janela
     anonima, permissao negada, perfil novo. Medido aqui: em Chrome sem
     perfil, cacheManager.list() fica pendente para sempre.

     Como o app consulta a lista de modelos guardados logo na abertura, uma
     promessa que nunca resolve deixaria a tela parada em "carregando" sem
     dizer por que. Entao tudo que toca o armazenamento passa por aqui:
     depois do prazo, desiste e segue com a lista vazia, que e um estado
     valido e visivel. */
  function comPrazo(promessa, ms, oque){
    return Promise.race([
      promessa,
      new Promise((_, x) => setTimeout(() => x(new Error('o armazenamento do navegador nao respondeu (' + oque + ')')), ms))
    ]);
  }

  // ---------- LlamaCpp ----------
  const LlamaCpp = {
    async initContext({ params }){
      const w = await instancia();
      if(carregado){ try{ await w.exit(); }catch(e){} carregado = null; }

      const carga = {
        n_ctx: Number(params.n_ctx) || 2048,
        n_threads: Number(params.n_threads) || undefined,
        n_batch: 256,
        /* UM SLOT SO. Sem isto o llama.cpp pode reservar o cache de
           atencao para varias conversas em paralelo, e o cache e o que
           mais cresce depois dos pesos. Num teto de 4 GB, reservar o
           dobro ou o triplo do necessario e a diferenca entre carregar e
           morrer na primeira geracao -- que foi o sintoma aqui: o modelo
           entrou e a resposta saiu vazia. */
        n_parallel: 1,
        /* O cache de atencao todo num bloco so, em vez de um por
           sequencia. Mesma razao: menos memoria reservada. */
        kv_unified: true,
        // O app pede flash_attn e cache quantizado. O wllama nao expoe os
        // dois com esses nomes, entao o que nao existir aqui simplesmente
        // nao e passado -- e a tela vai dizer "seguro" em vez de "rapido".
        progressCallback: ({ loaded, total }) => {
          if(!total) return;
          emitir('@LlamaCpp_onInitContextProgress',
                 { contextId: 1, progress: Math.round(loaded / total * 100) });
        }
      };

      /* TETO DO WEBASSEMBLY. Uma instancia wasm tem 4 GB de memoria. O
         wllama 4 consegue espalhar um modelo maior por varias instancias,
         mas isso depende de recursos que este app nao carrega: ou o JSPI
         do navegador, ou o build de compatibilidade, que tem 16 MB e foi
         deixado de fora de proposito -- ele existiria para rodar modelos
         que uma maquina de 8 GB nao roda bem de qualquer forma.

         Sem o aviso, um arquivo de 4,4 GB falha no meio da carga com uma
         mensagem de memoria que nao explica nada. Melhor dizer antes. */
      const cap = capacidades();
      const tam = Number(params.tamanho) || 0;
      if(tam > cap.teto && !params.forcar){
        const g = (tam/1073741824).toFixed(1);
        throw new Error(
          'este modelo tem ' + g + ' GB e este navegador nao consegue espalha-lo ' +
          'por varias instancias WebAssembly' +
          (!cap.varias ? ' porque a pagina nao esta isolada (abra pelo servidor.py)'
                       : !cap.jspi ? ' porque falta o JSPI (atualize o navegador)' : '') +
          '. Escolha uma versao menor, ou marque "Tentar modelos acima do limite" ' +
          'se quiser que ele tente assim mesmo.');
      }

      const caminho = params.model;
      try{
        if(ehBlob(caminho)){
          const b = blobs.get(caminho);
          if(!b) throw new Error('o arquivo escolhido nao esta mais na memoria; escolha de novo');
          await w.loadModel([b], carga);
        }else{
          // Ja baixado antes: o cacheManager devolve sem ir a rede.
          await w.loadModelFromUrl(caminho, carga);
        }
      }catch(e){ throw traduzir(e); }
      carregado = caminho;

      // O wllama nao informa a contagem de parametros, entao o campo fica
      // de fora em vez de receber um numero inventado. O que ele informa
      // -- camadas e contexto de treino -- diz mais, e o numero de threads
      // mostra na hora se o COOP/COEP pegou.
      const meta = w.getModelMetadata() || {};
      const hp = meta.hparams || {};
      const info = w.getLoadedContextInfo ? w.getLoadedContextInfo() : {};
      return {
        model: {
          desc: (meta.meta && meta.meta['general.name']) || '',
          nLayer: hp.nLayer, nCtxTrain: hp.nCtxTrain,
          nThreads: w.getNumThreads(), multithread: w.isMultithread(),
          nCtx: info && info.n_ctx
        }
      };
    },

    async releaseContext(){
      if(!wllama) return;
      try{ await wllama.exit(); }catch(e){}
      carregado = null;
    },

    async stopCompletion(){
      paradoPorNos = true;
      if(abortando){ try{ abortando.abort(); }catch(e){} }
    },

    async completion({ params }){
      const w = await instancia();
      abortando = new AbortController();
      paradoPorNos = false;
      let saiu = '';
      try{
        await w.createCompletion({
          prompt: params.prompt,
          max_tokens: Number(params.n_predict) || 64,
          temperature: Number(params.temperature) || 0,
          stop: paradas(params),
          abortSignal: abortando.signal,
          stream: true,
          onData: c => {
            const t = textoDoPedaco(c);
            if(!t) return;
            saiu += t;
            emitir('@LlamaCpp_onToken', { contextId: 1, token: t });
          }
        });
      }catch(e){
        if(!paradoPorNos) throw traduzir(e);
      }finally{ abortando = null; paradoPorNos = false; }
      return { text: saiu, tokens_predicted: saiu ? undefined : 0 };
    },

    async chat({ system, messages, params }){
      const w = await instancia();
      abortando = new AbortController();
      const lista = [];
      if(system) lista.push({ role:'system', content: system });
      for(const m of (messages || [])) lista.push({ role:m.role, content:m.content });

      let saiu = '', pedacos = 0;
      paradoPorNos = false;
      const t0 = Date.now();

      // Alguns GGUF vem sem molde de conversa. Sem ele o createChatCompletion
      // nao tem como montar o prompt, e a resposta sai vazia -- que foi
      // exatamente o sintoma aqui. Neste caso monta-se o prompt a mao.
      let temMolde = true;
      try{
        const info = w.getLoadedContextInfo ? w.getLoadedContextInfo() : null;
        if(info && info.has_chat === false) temMolde = false;
      }catch(e){}

      let ultimo = null;
      const aoPedaco = c => {
        ultimo = c;
        const t = textoDoPedaco(c);
        if(!t) return;
        saiu += t; pedacos++;
        emitir('@LlamaCpp_onToken', { contextId: 1, token: t });
      };

      try{
        if(temMolde){
          await w.createChatCompletion({
            messages: lista,
            max_tokens: Number(params.n_predict) || 512,
            temperature: Number(params.temperature) || 0.7,
            stop: paradas(params),
            // O MESMO motivo da janela de conversa do app: com o prefixo
            // intacto, so o que mudou e reprocessado.
            cache_prompt: true,
            abortSignal: abortando.signal,
            stream: true,
            onData: aoPedaco
          });
        }else{
          const texto = lista.map(m =>
            (m.role === 'system' ? '' : (m.role === 'user' ? 'Usuario: ' : 'Assistente: ')) +
            m.content).join('\n\n') + '\n\nAssistente:';
          await w.createCompletion({
            prompt: texto,
            max_tokens: Number(params.n_predict) || 512,
            temperature: Number(params.temperature) || 0.7,
            stop: paradas(params),
            abortSignal: abortando.signal,
            stream: true,
            onData: aoPedaco
          });
        }
      }catch(e){
        if(!paradoPorNos) throw traduzir(e);
      }finally{ abortando = null; paradoPorNos = false; }

      const seg = (Date.now() - t0) / 1000;
      // O motor mede melhor que o relogio do JavaScript. Quando ele nao
      // informa, o numero de pedacos do stream e a melhor aproximacao.
      const m = medidas(ultimo);
      const toks = (m && m.toks) || pedacos ||
                   (saiu ? Math.max(1, Math.round(saiu.length / 3.5)) : 0);
      if(!saiu && !paradoPorNos){
        throw new Error('o modelo carregou mas nao gerou nenhum token' +
          (temMolde ? '' : ' (este arquivo nao traz molde de conversa)') + '.');
      }
      return { text: saiu, tokens_predicted: toks,
               timings: { predicted_per_second: (m && m.porSeg) || (seg ? toks / seg : 0) } };
    },

    // Visao: o wllama tem suporte a modalidade, mas depende do modelo
    // carregado trazer o projetor junto. Enquanto isso nao e montado aqui,
    // a resposta honesta e dizer que nao ha.
    async initMultimodal(){ throw new Error('visao ainda nao disponivel no navegador'); },
    async getMultimodalSupport(){ return { vision:false, audio:false }; },
    async releaseMultimodal(){},
    async isMultimodalEnabled(){ return false; },

    // O download e feito pelo cacheManager do wllama, nao por aqui.
    async downloadModel(){ throw new Error('use o botao Baixar'); },
    async getDownloadProgress(){ return { progress: 0 }; },
    async cancelDownload(){},
    async getAvailableModels(){ return []; },

    addListener
  };

  // ---------- Filesystem, o minimo que o app usa ----------
  /* O app pergunta quais modelos ja estao guardados. No navegador quem
     sabe disso e o cacheManager do wllama, entao readdir responde com o
     que ele tem -- e o resto das operacoes de arquivo nao faz sentido
     aqui e diz isso em vez de fingir que deu certo. */
  const Filesystem = {
    async readdir(){
      try{
        const w = await instancia();
        const lista = await comPrazo(w.cacheManager.list(), 8000, 'listar');
        // CacheEntry traz name e size; a URL de origem vive em metadata.
        return { files: (lista || []).map(m => {
          const url = (m.metadata && m.metadata.originalURL) || m.name;
          return {
            name: String(url).split('/').pop() || m.name,
            size: m.size || (m.metadata && m.metadata.originalSize) || 0,
            uri: url,
            type: 'file'
          };
        }) };
      }catch(e){ return { files: [] }; }
    },
    async getUri({ path }){ return { uri: path }; },
    async writeFile(){ throw new Error('sem sistema de arquivos no navegador'); },
    async appendFile(){ throw new Error('sem sistema de arquivos no navegador'); },
    async downloadFile(){ throw new Error('sem sistema de arquivos no navegador'); },
    addListener
  };

  // ---------- a ponte ----------
  const PLUGINS = { LlamaCpp, Filesystem };

  window.Capacitor = {
    // O app usa isto para decidir se ha motor. Aqui ha -- e de verdade,
    // so que em WebAssembly.
    isNativePlatform: () => true,
    getPlatform: () => 'navegador (WebAssembly)',
    // O app pergunta por aqui, e nao olhando dentro de Plugins. Sem este
    // metodo ele conclui que nao ha motor e fica so com a tela.
    isPluginAvailable: nome => Object.prototype.hasOwnProperty.call(PLUGINS, nome),
    Plugins: PLUGINS
  };

  // ---------- o que o index.html do navegador usa a mais ----------
  window.PonteWeb = {
    instancia,
    // Guarda um arquivo escolhido no computador e devolve a chave que faz
    // as vezes de caminho.
    guardarArquivo(file){
      const chave = 'arquivo:' + file.name;
      blobs.set(chave, file);
      return chave;
    },
    // Baixa com progresso e deixa no cache do navegador. Depois disso,
    // initContext acha sem rede.
    async baixar(url, aoAndar){
      const w = await instancia();
      await w.cacheManager.download(url, {
        progressCallback: ({ loaded, total }) => aoAndar && aoAndar(loaded, total)
      });
      return url;
    },
    async apagar(url){
      const w = await instancia();
      try{ await comPrazo(w.cacheManager.delete(url), 8000, 'apagar'); return true; }
      catch(e){ return false; }
    },
    async guardados(){
      const w = await instancia();
      try{
        return ((await comPrazo(w.cacheManager.list(), 8000, 'listar')) || []).map(m => ({
          url: (m.metadata && m.metadata.originalURL) || m.name,
          nome: String((m.metadata && m.metadata.originalURL) || m.name).split('/').pop(),
          tam: m.size || (m.metadata && m.metadata.originalSize) || 0
        }));
      }catch(e){ return []; }
    },
    estado(){
      // getNumThreads e isMultithread lancam antes do primeiro loadModel,
      // entao nao basta a instancia existir: so valem com modelo carregado.
      if(!wllama || !carregado) return null;
      try{
        return { threads: wllama.getNumThreads(), multithread: wllama.isMultithread() };
      }catch(e){ return null; }
    },
    // O navegador so libera SharedArrayBuffer com COOP/COEP. Saber disso
    // ANTES de carregar um modelo evita a pessoa esperar dez minutos por
    // uma resposta que seria dez vezes mais rapida com o servidor certo.
    isolado(){ return !!self.crossOriginIsolated; },
    capacidades
  };
})();
