/* ============================================================
   BÍBLIA — busca exata, sem passar pelo modelo

   A ideia toda está aqui: o versículo nunca é gerado, é encontrado.
   O modelo recebe o texto pronto e comenta em cima. Assim ele não tem
   como inventar uma referência, porque não é ele quem a produz.

   Duas camadas, nesta ordem de confiança:

     1. referência  "João 3:16", "Sl 23", "1Co 13.4-7"
        Acesso direto ao arquivo. Exato por construção, instantâneo,
        sem modelo envolvido.

     2. busca       "o que a bíblia diz sobre perdão"
        Varre os 31.104 versículos e devolve os que contêm os termos.
        Também exata no sentido de que só devolve texto que existe --
        o que ela erra é em *achar pouco*, nunca em inventar.

   Trabalha sobre window.bibleData_JFA como ele já é: uma lista de
   livros, cada um com name e chapters, cada capítulo uma lista de
   versículos. Números de capítulo e versículo são as posições mais um.
   Nada foi convertido.
   ============================================================ */
(function(){
  'use strict';

  const dados = () => (typeof window !== 'undefined' && window.bibleData_JFA) || null;

  /* Sem acento, sem maiúscula, sem pontuação de borda. É como todo
     nome e todo termo de busca entra: quem digita "Joao 3:16" no
     celular, com o teclado sem acento, tem que achar igual. */
  function achatar(s){
    return String(s || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().trim();
  }

  /* ---------- nomes e abreviaturas ----------
     As abreviaturas são as usuais em português. Cada livro aceita o
     nome inteiro, a abreviatura e as variantes que aparecem na boca
     das pessoas ("Cantares", "Apocalipse", "Salmo" no singular).

     Os numerados aceitam dígito, romano e o ordinal escrito:
     "1Co", "I Coríntios", "primeira aos coríntios". */
  const APELIDOS = {
    'Gênesis':['gn','gen','genesis'],
    'Êxodo':['ex','exo','exodo'],
    'Levítico':['lv','lev','levitico'],
    'Números':['nm','num','numeros'],
    'Deuteronômio':['dt','deut','deuteronomio'],
    'Josué':['js','jos','josue'],
    'Juízes':['jz','juizes','jui'],
    'Rute':['rt','rute'],
    '1 Samuel':['1sm','1sam','1samuel'],
    '2 Samuel':['2sm','2sam','2samuel'],
    '1 Reis':['1rs','1re','1reis'],
    '2 Reis':['2rs','2re','2reis'],
    '1 Crônicas':['1cr','1cron','1cronicas'],
    '2 Crônicas':['2cr','2cron','2cronicas'],
    'Esdras':['ed','esd','esdras'],
    'Neemias':['ne','nee','neemias'],
    'Ester':['et','est','ester'],
    'Jó':['jó','job'],
    'Salmos':['sl','sal','salmo','salmos','ps'],
    'Provérbios':['pv','prov','proverbios','pr'],
    'Eclesiastes':['ec','ecl','eclesiastes'],
    'Cantares de Salomão':['ct','cant','cantares','canticos','cantico dos canticos'],
    'Isaías':['is','isa','isaias'],
    'Jeremias':['jr','jer','jeremias'],
    'Lamentações de Jeremias':['lm','lam','lamentacoes'],
    'Ezequiel':['ez','eze','ezequiel'],
    'Daniel':['dn','dan','daniel'],
    'Oséias':['os','ose','oseias'],
    'Joel':['jl','joe','joel'],
    'Amós':['am','amo','amos'],
    'Obadias':['ob','oba','obadias'],
    'Jonas':['jn','jon','jonas'],
    'Miquéias':['mq','miq','miqueias'],
    'Naum':['na','nau','naum'],
    'Habacuque':['hc','hab','habacuque'],
    'Sofonias':['sf','sof','sofonias'],
    'Ageu':['ag','age','ageu'],
    'Zacarias':['zc','zac','zacarias'],
    'Malaquias':['ml','mal','malaquias'],
    'Mateus':['mt','mat','mateus'],
    'Marcos':['mc','mar','marcos'],
    'Lucas':['lc','luc','lucas'],
    'João':['jo','joao','jh'],
    'Atos dos Apóstolos':['at','ato','atos'],
    'Romanos':['rm','rom','romanos'],
    '1 Coríntios':['1co','1cor','1corintios'],
    '2 Coríntios':['2co','2cor','2corintios'],
    'Gálatas':['gl','gal','galatas'],
    'Efésios':['ef','efe','efesios'],
    'Filipenses':['fp','fil','filipenses'],
    'Colossenses':['cl','col','colossenses'],
    '1 Tessalonicenses':['1ts','1tes','1tessalonicenses'],
    '2 Tessalonicenses':['2ts','2tes','2tessalonicenses'],
    '1 Timóteo':['1tm','1tim','1timoteo'],
    '2 Timóteo':['2tm','2tim','2timoteo'],
    'Tito':['tt','tit','tito'],
    'Filemom':['fm','flm','filemom','filemon'],
    'Hebreus':['hb','heb','hebreus'],
    'Tiago':['tg','tia','tiago'],
    '1 Pedro':['1pe','1ped','1pedro'],
    '2 Pedro':['2pe','2ped','2pedro'],
    '1 João':['1jo','1joao'],
    '2 João':['2jo','2joao'],
    '3 João':['3jo','3joao'],
    'Judas':['jd','jud','judas'],
    'Apocalipse':['ap','apo','apocalipse','revelacao']
  };

  /* "Jó" e "João" colidem quando se tira o acento: os dois viram "jo".
     E Jó vem antes no índice, então sem este desempate "Jo 3:16" caía
     em Jó 3:16 -- que existe, tem 26 versículos, e devolveria o texto
     errado sem erro nenhum. O tipo de falha que passa despercebida.

     Quem escreve "Jo" quer João: é a citação mais comum da Bíblia.
     Quem quer Jó escreve com acento, ou "Job". Por isso o texto cru é
     testado antes de o acento ser jogado fora. */
  const COM_ACENTO = { 'jo': 'João', 'jó': 'Jó', 'job': 'Jó' };

  let indice = null;
  function montarIndice(){
    if(indice) return indice;
    const b = dados(); if(!b) return null;
    indice = { porNome: new Map(), livros: b };
    b.forEach((livro, i) => {
      const guardar = (chave) => {
        const k = achatar(chave);
        if(k && !indice.porNome.has(k)) indice.porNome.set(k, i);
      };
      guardar(livro.name);
      guardar(String(livro.name).replace(/\s+/g, ''));
      (APELIDOS[livro.name] || []).forEach(guardar);
      /* Numerados: "1 João" responde tambem a "I João", "1João" e
         "primeira de joão". */
      const m = /^([123])\s+(.+)$/.exec(livro.name);
      if(m){
        const n = m[1], resto = m[2];
        const romano = { '1':'i', '2':'ii', '3':'iii' }[n];
        const ordinal = { '1':'primeira', '2':'segunda', '3':'terceira' }[n];
        const formas = [romano + ' ' + resto, romano + resto, n + resto, n + ' ' + resto];
        /* "primeira aos coríntios", "segunda a timóteo", "primeira de
           pedro" -- é assim que se fala em voz alta, e o teclado do
           celular não muda isso. */
        ['', 'de ', 'aos ', 'a ', 'dos ', 'carta aos '].forEach(lig => {
          formas.push(ordinal + ' ' + lig + resto);
        });
        formas.forEach(guardar);
      }
    });
    return indice;
  }

  function acharLivro(nome){
    const ix = montarIndice(); if(!ix) return -1;
    const cru = String(nome || '').toLowerCase().trim();
    if(COM_ACENTO[cru] !== undefined){
      const alvo = COM_ACENTO[cru];
      const i = ix.livros.findIndex(L => L.name === alvo);
      if(i >= 0) return i;
    }
    const k = achatar(nome);
    if(ix.porNome.has(k)) return ix.porNome.get(k);
    if(ix.porNome.has(k.replace(/\s+/g,''))) return ix.porNome.get(k.replace(/\s+/g,''));
    return -1;
  }

  /* ---------- camada 1: referência ----------
     Aceita "João 3:16", "Jo 3.16", "Jo 3,16", "1Co 13:4-7", "Sl 23"
     (capítulo inteiro) e "Gn 1:1-3". O separador entre capítulo e
     versículo pode ser : . ou , porque as três formas circulam. */
  const RE_REF = new RegExp(
    '^\\s*' +
    '((?:[123]|i{1,3})?\\s*[a-zA-ZÀ-ÿ][a-zA-ZÀ-ÿ\\s]*?)' +  // nome do livro
    // Separador entre o nome e o capítulo: espaço, ou o ponto da
    // abreviatura colado -- "Jo.3:16", "1Co.13.4", "Sl.23" são jeitos
    // correntes de escrever, e sem isto nenhum deles era reconhecido.
    // A alternativa exige um dos dois: "João3:16", sem separador nenhum,
    // continua fora, porque aí a fronteira do nome vira adivinhação.
    '(?:\\s*\\.\\s*|\\s+)(\\d{1,3})' +                      // capítulo
    '(?:\\s*[:.,]\\s*(\\d{1,3})(?:\\s*-\\s*(\\d{1,3}))?)?' + // versículo, faixa
    '\\s*$');

  const MAX_VERSICULOS = 25;   // Salmo 119 tem 176; despejar tudo no
                               // prompt sufocaria o contexto de 2048.

  function referencia(texto){
    const ix = montarIndice(); if(!ix) return null;
    const m = RE_REF.exec(String(texto || ''));
    if(!m) return null;
    const iLivro = acharLivro(m[1]);
    if(iLivro < 0) return null;
    const livro = ix.livros[iLivro];
    const cap = parseInt(m[2], 10);
    /* Livro certo, capítulo que não existe. Devolver null jogaria a
       pergunta na busca por palavras, que responderia com versículos
       parecidos -- ruído no lugar de uma resposta. Melhor dizer o
       limite: "Gênesis tem 50 capítulos" resolve na hora. */
    if(!(cap >= 1 && cap <= livro.chapters.length)){
      return { tipo:'fora-de-faixa', ref: livro.name + ' ' + cap, versiculos: [],
               oque: 'capítulo', limite: livro.chapters.length, livro: livro.name };
    }
    const capitulo = livro.chapters[cap - 1];

    let de = m[3] ? parseInt(m[3], 10) : 1;
    let ate = m[4] ? parseInt(m[4], 10) : (m[3] ? de : capitulo.length);
    if(de < 1) de = 1;
    if(de > capitulo.length){
      return { tipo:'fora-de-faixa', ref: livro.name + ' ' + cap + ':' + de, versiculos: [],
               oque: 'versículo', limite: capitulo.length,
               livro: livro.name + ' ' + cap };
    }
    if(ate > capitulo.length) ate = capitulo.length;
    if(ate < de) ate = de;

    const cortado = (ate - de + 1) > MAX_VERSICULOS;
    if(cortado) ate = de + MAX_VERSICULOS - 1;

    const versiculos = [];
    for(let v = de; v <= ate; v++){
      versiculos.push({ livro: livro.name, cap: cap, ver: v, texto: capitulo[v - 1] });
    }
    return {
      tipo: 'referencia',
      ref: livro.name + ' ' + cap + (m[3] ? ':' + de + (ate > de ? '-' + ate : '') : ''),
      cortado: cortado,
      versiculos: versiculos
    };
  }

  /* ---------- camada 2: busca por palavras ----------
     Palavras curtas e de ligação ficam de fora: "de", "que", "o" casam
     com quase tudo e só atrapalham a ordenação. */
  const VAZIAS = new Set(('a as o os um uma uns umas de do da dos das e ou que quem qual quais ' +
    'no na nos nas em por para com sem sobre ao aos à às se sua seu suas seus meu minha ' +
    'diz disse fala falou bíblia biblia versiculo versiculos versículo versículos ' +
    'texto passagem capitulo capítulo sobre me diga fale mostre encontre procure qual é ' +
    'nao não sim ser e').split(/\s+/));

  function termosDe(pergunta){
    return achatar(pergunta)
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter(t => t.length >= 3 && !VAZIAS.has(t));
  }

  let achatados = null;   // cache do texto achatado, montado uma vez
  function montarAchatados(){
    if(achatados) return achatados;
    const ix = montarIndice(); if(!ix) return null;
    achatados = [];
    ix.livros.forEach((livro, li) => {
      livro.chapters.forEach((cap, ci) => {
        cap.forEach((v, vi) => {
          achatados.push({ li: li, ci: ci, vi: vi, plano: achatar(v), tam: v.length });
        });
      });
    });
    return achatados;
  }

  function procurar(pergunta, quantos){
    const ix = montarIndice(); if(!ix) return [];
    const termos = termosDe(pergunta);
    if(!termos.length) return [];
    const lista = montarAchatados();
    const limite = quantos || 6;
    const achados = [];

    for(let i = 0; i < lista.length; i++){
      const item = lista[i];
      let casou = 0;
      for(let t = 0; t < termos.length; t++){
        if(item.plano.indexOf(termos[t]) >= 0) casou++;
      }
      if(!casou) continue;
      /* Mais termos casados pesa muito mais que qualquer outra coisa.
         Entre dois versículos com os mesmos termos, o mais curto ganha:
         a mesma ideia em menos palavras é a passagem mais direta, e
         ainda custa menos prompt num aparelho lento. */
      const pontos = casou * 1000 - Math.min(item.tam, 900) / 10;
      achados.push({ i: i, pontos: pontos, casou: casou });
    }
    achados.sort((a, b) => b.pontos - a.pontos);

    return achados.slice(0, limite).map(a => {
      const it = lista[a.i];
      const livro = ix.livros[it.li];
      return {
        livro: livro.name, cap: it.ci + 1, ver: it.vi + 1,
        texto: livro.chapters[it.ci][it.vi],
        termos: a.casou, total: termos.length
      };
    });
  }

  /* ---------- o que vai para o modelo ----------
     Referência ganha da busca sempre: se a pessoa pediu Jo 3:16, ela
     quer Jo 3:16, e não os versículos mais parecidos com a frase. */
  function consultar(pergunta, quantos){
    if(!dados()) return { tipo: 'sem-dados', versiculos: [] };
    const r = referencia(pergunta);
    if(r) return r;   // inclui o fora-de-faixa: pediu referência, recebe
                      // resposta sobre a referência, não uma busca solta.
    const achados = procurar(pergunta, quantos);
    return achados.length
      ? { tipo: 'busca', versiculos: achados }
      : { tipo: 'nada', versiculos: [] };
  }

  const citar = v => v.livro + ' ' + v.cap + ':' + v.ver;

  /* O bloco que entra no prompt. A instrução é curta de propósito:
     num modelo pequeno, instrução longa compete com o conteúdo pela
     atenção, e o conteúdo é o que importa aqui. */
  function blocoParaModelo(consulta){
    if(!consulta || !consulta.versiculos.length) return '';
    const linhas = consulta.versiculos.map(v => citar(v) + ' — ' + v.texto);
    return 'Versículos da Bíblia (João Ferreira de Almeida, Revista e Corrigida):\n\n' +
      linhas.join('\n') +
      '\n\nResponda usando apenas estes versículos. Cite a referência ao usá-los. ' +
      'Se eles não responderem à pergunta, diga isso em vez de recorrer à memória.';
  }

  window.Biblia = {
    pronta: () => !!dados(),
    contagem: () => {
      const b = dados(); if(!b) return null;
      let c = 0, v = 0;
      b.forEach(L => { c += L.chapters.length; L.chapters.forEach(x => v += x.length); });
      return { livros: b.length, capitulos: c, versiculos: v };
    },
    referencia: referencia,
    procurar: procurar,
    consultar: consultar,
    citar: citar,
    blocoParaModelo: blocoParaModelo,
    _achatar: achatar,
    _acharLivro: acharLivro
  };
})();
