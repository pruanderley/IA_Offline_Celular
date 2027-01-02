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

  /* ==================================================================
     ASSUNTOS  --  esta tabela e sua, escreva nela

     A busca por palavra acha o versiculo que *contem* a palavra, nao o
     versiculo que a pessoa quer. Quem digita "perdao" cai em Marcos
     3:29 -- o pecado imperdoavel -- porque e um versiculo curto, de
     frase inteira, com a palavra dentro. Nenhum ajuste de pontuacao
     conserta isso: a busca nao sabe teologia, quem sabe e voce.

     Aqui voce diz qual versiculo responde cada assunto. Quando a
     palavra digitada estiver nesta tabela, vai o versiculo que voce
     escolheu. Fora dela, a busca continua como esta.

     Uma linha por assunto. A referencia se escreve do jeito normal, e
     pode ser uma so ou varias:

       'perdao':    '1 Joao 1:9',
       'medo':      ['Isaias 41:10', '2 Timoteo 1:7'],
       'ansiedade': 'Filipenses 4:6-7',

     Acento tanto faz: 'perdao' e 'perdao' com til dao no mesmo.
     Referencia errada nao quebra o aplicativo -- cai na busca, e o
     teste .github/teste-biblia-assuntos.js aponta qual linha errou.
     ================================================================== */
  const ASSUNTOS = {
  'ansiedade':   ['Filipenses 4:6-7', '1 Pedro 5:7', 'Mateus 6:34'],
  'ansioso':     ['Filipenses 4:6-7', '1 Pedro 5:7'],
  'medo':        ['Isaías 41:10', '2 Timóteo 1:7', 'Salmos 27:1'],
  'temor':       ['Provérbios 9:10', 'Salmos 111:10'],
  'tristeza':    ['Salmos 34:18', 'Mateus 5:4', 'João 16:22'],
  'luto':        ['Apocalipse 21:4', 'Salmos 23:4', '1 Tessalonicenses 4:13'],
  'solidao':     ['Hebreus 13:5', 'Salmos 27:10', 'Deuteronômio 31:6'],
  'desanimo':    ['Gálatas 6:9', 'Isaías 40:31', '2 Coríntios 4:16'],
  'cansaco':     ['Mateus 11:28', 'Isaías 40:29'],
  'raiva':       ['Efésios 4:26', 'Tiago 1:19', 'Provérbios 15:1'],
  'ira':         ['Efésios 4:26', 'Provérbios 15:1'],
  'culpa':       ['Salmos 32:5', '1 João 1:9', 'Romanos 8:1'],
  'vergonha':    ['Romanos 10:11', 'Salmos 34:5'],
  'inveja':      ['Tiago 3:16', 'Provérbios 14:30'],
  'amargura':    ['Hebreus 12:15', 'Efésios 4:31'],
  'vinganca':    ['Romanos 12:19', 'Provérbios 20:22'],

  'perdao':      ['1 João 1:9', 'Efésios 4:32', 'Mateus 6:14', 'Colossenses 3:13'],
  'arrependimento': ['Atos 3:19', '2 Crônicas 7:14', 'Salmos 51:10'],
  'fe':          ['Hebreus 11:1', 'Romanos 10:17', 'Efésios 2:8'],
  'oracao':      ['Filipenses 4:6', '1 Tessalonicenses 5:17', 'Tiago 5:16'],
  'jejum':       ['Mateus 6:16', 'Isaías 58:6'],
  'esperanca':   ['Romanos 15:13', 'Jeremias 29:11', 'Romanos 8:24'],
  'alegria':     ['Neemias 8:10', 'Filipenses 4:4', 'Salmos 16:11'],
  'paz':         ['João 14:27', 'Filipenses 4:7', 'Isaías 26:3'],
  'gratidao':    ['1 Tessalonicenses 5:18', 'Salmos 107:1', 'Colossenses 3:17'],
  'consolo':     ['2 Coríntios 1:3-4', 'Salmos 119:50', 'Mateus 5:4'],
  'descanso':    ['Mateus 11:28', 'Salmos 23:2', 'Hebreus 4:9'],

  'amor':        ['1 Coríntios 13:4-7', 'João 13:34', '1 João 4:19'],
  'graca':       ['Efésios 2:8-9', '2 Coríntios 12:9', 'Romanos 3:24'],
  'salvacao':    ['João 3:16', 'Romanos 10:9', 'Atos 4:12'],
  'pecado':      ['Romanos 3:23', 'Romanos 6:23', '1 João 1:8'],
  'humildade':   ['Tiago 4:10', 'Filipenses 2:3', 'Provérbios 11:2'],
  'soberba':     ['Provérbios 16:18', 'Tiago 4:6'],
  'orgulho':     ['Provérbios 16:18', 'Tiago 4:6'],
  'sabedoria':   ['Tiago 1:5', 'Provérbios 3:5-6', 'Provérbios 9:10'],
  'obediencia':  ['João 14:15', '1 Samuel 15:22', 'Tiago 1:22'],
  'santidade':   ['1 Pedro 1:16', 'Hebreus 12:14'],
  'tentacao':    ['1 Coríntios 10:13', 'Tiago 1:14', 'Mateus 26:41'],
  'paciencia':   ['Tiago 1:4', 'Romanos 12:12'],
  'mansidao':    ['Mateus 5:5', 'Gálatas 5:23'],
  'bondade':     ['Gálatas 5:22', 'Efésios 4:32'],
  'verdade':     ['João 8:32', 'João 14:6', 'Efésios 4:25'],
  'mentira':     ['Provérbios 12:22', 'Efésios 4:25', 'Colossenses 3:9'],
  'hipocrisia':  ['Mateus 23:28', 'Mateus 6:1'],
  'julgar':      ['Mateus 7:1', 'Romanos 14:13'],
  'idolatria':   ['Êxodo 20:3', '1 João 5:21'],

  'sofrimento':  ['Romanos 8:18', '2 Coríntios 1:3-4', '1 Pedro 5:10'],
  'provacao':    ['Tiago 1:2-4', '1 Pedro 1:7', 'Romanos 5:3'],
  'perseguicao': ['Mateus 5:10', '2 Timóteo 3:12'],
  'doenca':      ['Tiago 5:14-15', 'Salmos 103:3'],
  'morte':       ['João 11:25', '1 Coríntios 15:55', 'Salmos 116:15'],
  'velhice':     ['Salmos 71:9', 'Provérbios 16:31'],
  'juventude':   ['1 Timóteo 4:12', 'Eclesiastes 12:1'],
  'viuva':       ['Tiago 1:27', 'Salmos 68:5'],
  'orfao':       ['Tiago 1:27', 'Salmos 68:5'],

  'lingua':      ['Tiago 3:5-6', 'Provérbios 18:21', 'Efésios 4:29'],
  'fofoca':      ['Provérbios 16:28', 'Provérbios 20:19'],
  'justica':     ['Miquéias 6:8', 'Provérbios 21:3', 'Amós 5:24'],
  'misericordia':['Lamentações de Jeremias 3:22-23', 'Mateus 5:7', 'Lucas 6:36'],
  'generosidade':['2 Coríntios 9:7', 'Provérbios 11:25', 'Atos 20:35'],
  'pobreza':     ['Provérbios 19:17', 'Tiago 2:5'],
  'riqueza':     ['1 Timóteo 6:10', 'Mateus 6:19-21', 'Provérbios 23:4'],
  'ganancia':    ['Lucas 12:15', 'Hebreus 13:5'],
  'contentamento':['Filipenses 4:11-13', '1 Timóteo 6:6'],
  'trabalho':    ['Colossenses 3:23', 'Provérbios 14:23', '2 Tessalonicenses 3:10'],
  'preguica':    ['Provérbios 6:6', 'Provérbios 13:4'],

  'casamento':   ['Gênesis 2:24', 'Efésios 5:25', 'Eclesiastes 4:9-12'],
  'familia':     ['Josué 24:15', 'Provérbios 22:6', 'Efésios 6:4'],
  'filhos':      ['Salmos 127:3', 'Provérbios 22:6', 'Efésios 6:4'],
  'pais':        ['Êxodo 20:12', 'Efésios 6:1-2'],
  'amizade':     ['Provérbios 17:17', 'Provérbios 27:17', 'João 15:13'],
  'proximo':     ['Marcos 12:31', 'Lucas 10:27', 'Romanos 13:10'],
  'inimigos':    ['Mateus 5:44', 'Romanos 12:20-21'],
  'reconciliacao':['Mateus 5:23-24', '2 Coríntios 5:18'],
  'unidade':     ['Salmos 133:1', 'Efésios 4:3', 'João 17:21'],
  'servir':      ['Marcos 10:45', 'Gálatas 5:13', 'Mateus 20:26'],
  'lideranca':   ['1 Timóteo 3:1-2', '1 Pedro 5:2-3'],
  'hospitalidade':['Hebreus 13:2', 'Romanos 12:13'],
  'conselho':    ['Provérbios 11:14', 'Provérbios 15:22'],

  'igreja':      ['Hebreus 10:25', 'Atos 2:42', 'Efésios 4:11-12'],
  'evangelismo': ['Marcos 16:15', 'Mateus 28:19-20', 'Romanos 10:14'],
  'missoes':     ['Mateus 28:19', 'Atos 1:8'],
  'palavra':     ['2 Timóteo 3:16', 'Salmos 119:105', 'Hebreus 4:12'],
  'louvor':      ['Salmos 150:6', 'Salmos 100:4', 'Hebreus 13:15'],
  'adoracao':    ['João 4:24', 'Salmos 95:6'],
  'deus':        ['Salmos 46:1', '1 João 4:8', 'Deuteronômio 6:4'],
  'jesus':       ['João 14:6', 'Colossenses 1:16', 'Hebreus 13:8'],
  'cristo':      ['João 14:6', 'Hebreus 13:8'],
  'criacao':     ['Gênesis 1:1', 'Salmos 19:1', 'João 1:3'],
  'eterna':      ['João 3:16', 'João 17:3', '1 João 5:11'],
  'guerra':      ['Efésios 6:11-12', 'Tiago 4:7', '1 Pedro 5:8'],
  'vigilancia':  ['Marcos 13:33', '1 Pedro 5:8']
  };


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
    'Cântico dos Cânticos':['ct','cant','cantares','canticos','cantares de salomao'],
    'Isaías':['is','isa','isaias'],
    'Jeremias':['jr','jer','jeremias'],
    'Lamentações':['lm','lam','lamentacoes de jeremias'],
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
    'Atos':['at','ato','atos dos apostolos'],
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

  /* A referencia colada no meio do texto. Quem manda o versiculo junto
     com a referencia -- "O SENHOR e o meu pastor... Salmos 23.1" -- caia
     na busca por palavras, que devolvia uma penca de versiculos com
     "pastor" no lugar do salmo que a pessoa ja tinha na mao.
     O nome do livro aqui vai de uma a tres palavras, e quem decide se
     vale e o acharLivro, que so aceita nome conhecido: o regex sozinho
     aceitaria "meu pastor 23" como livro. */
  /* NO MEIO DO TEXTO, O VERSICULO E OBRIGATORIO

     Quando a mensagem inteira e a referencia, "Sl 23" basta -- nao ha o
     que confundir. No meio de uma frase, nome seguido de numero nao
     prova nada, e metade dos livros da Biblia sao nomes de gente:

       "o irmao Marcos 45 anos de igreja"  -> Marcos 45
       "o Lucas 15 anos de batizado"       -> Lucas 15
       "o Daniel 7 filhos"                 -> Daniel 7
       "li o salmo 23 vezes esta semana"   -> Salmos 23

     Oito de nove frases assim viravam consulta. Daniel 7 e Lucas 15 sao
     capitulos reais: entravam inteiros no prompt e a IA respondia sobre
     outra coisa. Num consultor pastoral, onde se fala de gente pelo nome
     o tempo todo, isso dispara toda hora.

     Exigir o separador de versiculo resolve os nove casos. O preco e
     honesto e pequeno: "leia Salmos 23 para mim" deixa de ser
     reconhecido. Capitulo inteiro passa a pedir que a mensagem seja so a
     referencia -- "Salmos 23" sozinho continua trazendo o capitulo. */
  const RE_REF_SOLTA = /((?:[123]\s*)?\p{L}+(?:\s+\p{L}+){0,2})(?:\s*\.\s*|\s+)(\d{1,3})\s*[:.,]\s*(\d{1,3})(?:\s*-\s*(\d{1,3}))?(?![\p{L}\p{N}])/giu;

  function refSolta(texto){
    const s = String(texto || '');
    RE_REF_SOLTA.lastIndex = 0;
    let m;
    while((m = RE_REF_SOLTA.exec(s)) !== null){
      let nome = m[1];
      /* Tenta o nome inteiro e vai jogando fora a palavra da frente:
         "me faltara Salmos" -> "faltara Salmos" -> "Salmos". */
      for(;;){
        if(acharLivro(nome) >= 0) return [null, nome, m[2], m[3], m[4]];
        const corte = nome.replace(/^\s*\S+\s+/, '');
        if(corte === nome) break;
        nome = corte;
      }
    }
    return null;
  }

  function referencia(texto){
    const ix = montarIndice(); if(!ix) return null;
    /* RE_REF so casa quando a mensagem INTEIRA e a referencia, e essa
       diferenca decide se vale chamar o modelo. "Joao 3:16" sozinho e
       pedido de texto: o texto ja vai aparecer na tela, e nao ha o que
       um modelo acrescentar esperando um minuto. "explique Joao 3:16" e
       outra coisa -- ali a pergunta e o comentario, e o versiculo e so
       a base dele. */
    /* A expressao ancorada aceita nome de livro com espacos, entao em
       "explique Joao 3:16" ela casa a mensagem inteira e entrega
       "explique Joao" como nome. Isso nao resolve -- e a versao anterior
       desistia ali, sem tentar o caminho do meio do texto, que acharia
       "Joao" jogando a primeira palavra fora. O resultado era mudo:
       "explique Joao 3:16" simplesmente nao consultava nada.

       Casar nao basta; tem que resolver. Se o nome da ancorada nao e um
       livro, a busca no meio do texto ainda tem chance. */
    let m = RE_REF.exec(String(texto || ''));
    let iLivro = m ? acharLivro(m[1]) : -1;
    let inteira = iLivro >= 0;
    if(iLivro < 0){
      m = refSolta(texto);
      if(!m) return null;
      iLivro = acharLivro(m[1]);
      if(iLivro < 0) return null;
    }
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
      inteira: inteira,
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
    'nao não sim ser e ' +
    /* Palavras de pedido. "me fale apenas um versiculo sobre fe"
       procurava tambem por "apenas", e trazia 1 Corintios 15:19 --
       que fala de esperanca e por acaso tem a palavra. */
    'apenas somente unicamente quero gostaria preciso poderia pode favor ' +
    'escreva traga cite conhece sabe melhor bom bons boa boas').split(/\s+/));

  const NUMERO = { um:1, uma:1, dois:2, duas:2, tres:3, quatro:4, cinco:5, seis:6 };

  /* Quantos versiculos a pessoa quer. "me fale apenas um versiculo sobre
     fe" pedia um e recebia seis -- a busca devolvia seis e o modelo
     recitava os seis. Sem numero no pedido, um so: o padrao antigo de
     seis transformava qualquer palavra numa enxurrada. */
  const RE_PEDIDO = /\b(?:apenas|somente|unicamente|so)?\s*(\d{1,2}|um|uma|dois|duas|tres|quatro|cinco|seis|alguns|varios|uns)\s+(?:bons?\s+|outros?\s+|melhores?\s+)?versiculos?\b/;

  function quantosPedidos(pergunta){
    const m = achatar(pergunta).match(RE_PEDIDO);
    if(!m) return 1;
    if(NUMERO[m[1]] !== undefined) return NUMERO[m[1]];
    if(m[1] === 'alguns' || m[1] === 'varios' || m[1] === 'uns') return 3;
    const n = parseInt(m[1], 10);
    return (n >= 1 && n <= 10) ? n : 1;
  }

  /* "seis versiculos sobre paz" procurava tambem por "seis", e trazia
     "em bois, trinta e seis mil". O numero e o pedido, nao o assunto. */
  function semOPedido(pergunta){
    return achatar(pergunta).replace(RE_PEDIDO, ' ');
  }

  function termosDe(pergunta){
    const palavras = achatar(pergunta)
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter(t => t && !VAZIAS.has(t));
    /* "fe" tem duas letras. Descartar tudo abaixo de tres tirava "de" e
       "os" do caminho, mas levava a fe junto -- e so nao se via quando a
       palavra vinha sozinha, porque ai a regra de baixo a devolvia. Numa
       frase inteira sempre ha palavra maior, entao "um resumo sobre a
       palavra fe" perdia o "fe" e sobrava "palavra", que e outro assunto
       da tabela: a resposta vinha sobre a Escritura.

       Palavra curta que esta na tabela de assuntos nao e palavra de
       ligacao -- e assunto que o pastor escreveu la. Essa fica. */
    const mapa = mapaAssuntos();
    const boas = palavras.filter(t => t.length >= 3 || mapa.has(t));
    return boas.length ? boas : palavras.filter(t => t.length >= 2);
  }

  /* O texto ja vem achatado: so a-z e 0-9 sobram de letra. */
  function corpoDePalavra(c){
    return !!c && ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9'));
  }

  /* O indexOf cru casava no meio da palavra: "fe" achava "perfeito",
     "sofre" e "feito". Termo curto agora exige a palavra inteira; termo
     de quatro letras ou mais basta comecar a palavra, que e o que pega
     plural e flexao ("amor" acha "amores"). */
  function casa(plano, termo){
    const inteiro = termo.length < 4;
    let i = plano.indexOf(termo);
    while(i >= 0){
      if(!corpoDePalavra(i === 0 ? '' : plano.charAt(i - 1))){
        if(!inteiro || !corpoDePalavra(plano.charAt(i + termo.length))) return true;
      }
      i = plano.indexOf(termo, i + 1);
    }
    return false;
  }

  let achatados = null;   // cache do texto achatado, montado uma vez
  function montarAchatados(){
    if(achatados) return achatados;
    const ix = montarIndice(); if(!ix) return null;
    achatados = [];
    ix.livros.forEach((livro, li) => {
      livro.chapters.forEach((cap, ci) => {
        cap.forEach((v, vi) => {
          achatados.push({ li: li, ci: ci, vi: vi, plano: achatar(v), tam: v.length,
                           frase: /^[^a-z\u00e0-\u00ff]*[A-Z\u00c0-\u00dd]/.test(v) });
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
        if(casa(item.plano, termos[t])) casou++;
      }
      if(!casou) continue;
      /* Mais termos casados pesa muito mais que qualquer outra coisa.
         Entre dois versículos com os mesmos termos, o mais curto ganha:
         a mesma ideia em menos palavras é a passagem mais direta, e
         ainda custa menos prompt num aparelho lento. */
      /* Quantos termos casaram manda em tudo. Depois vem comecar com
         maiuscula, que e sinal de frase inteira e nao do rabo de uma
         ("desconheceram o caminho da paz."), e o tamanho perto de cem
         letras, que e o de quem diz a coisa sem ser retalho nem sermao.
         Premiar a palavra repetida foi tentado e saiu pior: trazia quem
         discute o assunto (Ezequiel 34:2 para "pastor") no lugar de
         quem o diz (1 Pedro 2:25). */
      const pontos = casou * 1000
        + (item.frase ? 60 : 0)
        - Math.abs(Math.min(item.tam, 320) - 105) / 4;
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
  let assuntosPlanos = null;
  function mapaAssuntos(){
    if(assuntosPlanos) return assuntosPlanos;
    assuntosPlanos = new Map();
    Object.keys(ASSUNTOS).forEach(k => {
      const v = ASSUNTOS[k];
      assuntosPlanos.set(achatar(k), Array.isArray(v) ? v.slice() : [v]);
    });
    return assuntosPlanos;
  }

  const chaveDe = v => v.livro + ' ' + v.cap + ':' + v.ver;

  /* Os versiculos que voce escolheu para o assunto, na ordem em que
     escreveu. Para quando a tabela nao cobre o assunto ou nao enche o
     numero pedido, a busca completa depois. */
  /* PALAVRAS QUE APONTAM PARA O ASSUNTO EM VEZ DE SEREM O ASSUNTO

     "a palavra fe" fala de fe. "palavra" esta ali so para dizer que se
     trata da palavra fe -- mas "palavra" tambem e um assunto da tabela,
     o da Palavra de Deus, e vinha antes na frase. Resultado: "a palavra
     fe", "a palavra amor" e "a palavra perdao" devolviam todas 2
     Timoteo 3:16, "Toda a Escritura e inspirada por Deus".

     Elas so sao descartadas quando ha outro assunto na frase: quem
     pergunta so sobre "a palavra" quer mesmo a Palavra. */
  const META = new Set(['palavra','palavras','assunto','tema','topico',
                        'significado','sentido','conceito','definicao',
                        'estudo','resumo','explicacao','ideia']);

  /* Em portugues "sobre" marca o assunto: "o que Jesus disse SOBRE
     perdao" fala de perdao, e nao de Jesus -- e "jesus" vinha antes. */
  const RE_SOBRE = /\b(?:sobre|a respeito de|acerca de|referente a)\b/;

  /* Qual dos assuntos da frase e o assunto. Antes era o primeiro que
     aparecia, que e so a ordem das palavras, nao o sentido delas. */
  function ordenarAssuntos(limpo, candidatos){
    let fila = candidatos;
    const m = RE_SOBRE.exec(limpo);
    if(m){
      const depois = limpo.slice(m.index + m[0].length);
      const apos = fila.filter(c => casa(depois, c));
      if(apos.length) fila = apos;
    }
    const semMeta = fila.filter(c => !META.has(c));
    if(semMeta.length) fila = semMeta;
    /* O escolhido na frente; os outros continuam valendo para completar
       o numero pedido, menos os meta, que nunca foram o assunto. */
    const resto = candidatos.filter(c => c !== fila[0] && !META.has(c));
    return [fila[0]].concat(resto);
  }

  function porAssunto(pergunta, quantos){
    const mapa = mapaAssuntos();
    if(!mapa.size) return [];
    const limpo = semOPedido(pergunta);
    const candidatos = termosDe(limpo).filter(t => mapa.has(t));
    if(!candidatos.length) return [];
    const termos = ordenarAssuntos(limpo, candidatos);
    const saida = [], vistos = new Set();
    for(let i = 0; i < termos.length && saida.length < quantos; i++){
      const refs = mapa.get(termos[i]);
      if(!refs) continue;
      for(let j = 0; j < refs.length && saida.length < quantos; j++){
        const r = referencia(refs[j]);
        /* Referencia errada na tabela nao derruba nada: fica de fora e
           a busca assume. O conferirAssuntos diz qual e. */
        if(!r || r.tipo !== 'referencia') continue;
        for(let k = 0; k < r.versiculos.length && saida.length < quantos; k++){
          const v = r.versiculos[k];
          if(vistos.has(chaveDe(v))) continue;
          vistos.add(chaveDe(v));
          saida.push(v);
        }
      }
    }
    return saida;
  }

  /* Confere a tabela inteira contra o arquivo da Biblia. Devolve as
     linhas cuja referencia nao existe -- erro de digitacao, capitulo
     que o livro nao tem, nome de livro que nao e nome de livro. */
  /* As chaves de APELIDOS sao nomes de livro, e eu escrevi esses nomes de
     memoria em vez de ler o arquivo. Tres nao batiam -- "Cantares de
     Salomao" onde o arquivo diz "Cantico dos Canticos", "Lamentacoes de
     Jeremias" onde diz "Lamentacoes", "Atos dos Apostolos" onde diz
     "Atos". A consequencia passou meses invisivel: o livro continuava
     achavel pelo nome inteiro, mas as abreviaturas nunca foram
     registradas. "At 2:42" nao funcionava, e Atos e dos livros mais
     citados no pulpito.

     Falhar calado assim e o pior tipo de defeito numa ferramenta de
     consulta. Esta funcao existe para que a proxima vez faca barulho. */
  function conferirApelidos(){
    const b = dados(); if(!b) return ['sem dados para conferir'];
    const nomes = new Set(b.map(L => L.name));
    return Object.keys(APELIDOS).filter(k => !nomes.has(k));
  }

  function conferirAssuntos(){
    const ruins = [];
    mapaAssuntos().forEach((refs, assunto) => {
      refs.forEach(ref => {
        const r = referencia(ref);
        if(!r || r.tipo !== 'referencia' || !r.versiculos.length){
          ruins.push(assunto + ' -> ' + ref);
        }
      });
    });
    return ruins;
  }

  /* QUANDO CONSULTAR, E QUANDO FICAR QUIETO

     Com a consulta ligada, toda mensagem virava busca bíblica. "Bom dia"
     devolvia Números 3:1, porque o versículo contém "dia". "Meu carro
     quebrou" devolvia 1 Reis 7:33, por causa de "quebrou".

     E não era só o ridículo do versículo solto: o bloco ainda mandava o
     modelo responder *sobre aquele texto*. Um cumprimento virava uma
     exposição de Números.

     A busca por palavra não tem como saber se a pessoa quer Escritura --
     ela casa letra com letra, e a Bíblia tem 31.104 versículos, então
     quase toda frase casa com alguma coisa. Por isso a decisão não pode
     ficar com ela. A consulta agora exige prova de intenção:

       - a mensagem é uma referência; ou
       - uma das palavras está na tabela de assuntos, que o pastor
         escreveu justamente para dizer "isto é assunto bíblico"; ou
       - há pedido explícito: bíblia, versículo, escritura, passagem.

     Fora disso, conversa é conversa, e o modelo responde sozinho. */
  /* PEDIR RESUMO NAO E PEDIR VERSICULO

     "Me faca um resumo sobre a palavra perdao" recebia 1 Joao 1:9 e,
     no lugar do resumo, uma frase sobre aquele versiculo. O pedido era
     resumo.

     A regra anterior tratava "resumo", "fale", "explique" e o ponto de
     interrogacao como prova de que a pessoa queria Escritura. Nao e:
     quem pede resumo pede resumo, quem pergunta pergunta, e nenhum dos
     dois esta pedindo versiculo. Era eu confundindo "a pessoa quer uma
     resposta" com "a pessoa quer um texto biblico".

     O versiculo entra quando e pedido pelo nome -- uma referencia, ou
     uma palavra que nomeia o proprio texto (versiculo, passagem,
     salmo, escritura), ou a pergunta direta do que a Biblia diz. Fora
     disso o modelo responde sozinho, que e o que foi pedido.

     A tabela de assuntos nao sumiu: ela continua escolhendo QUAL
     versiculo, quando um versiculo for pedido. Ela diz qual texto
     responde o assunto, nunca que a pessoa quer um texto. */
  const PEDE_BIBLIA = new RegExp('(^|[^\\p{L}])(' + [
    'versiculo','versiculos','passagem','passagens',
    'escritura','escrituras','nas escrituras',
    'salmo','salmos','proverbio','proverbios',
    'texto biblico','texto sagrado','citacao biblica','palavra de deus',
    'o que a biblia diz','o que diz a biblia','que a biblia diz',
    'segundo a biblia','na biblia','biblia diz'
  ].join('|') + ')([^\\p{L}]|$)', 'u');

  function querBiblia(pergunta){
    return PEDE_BIBLIA.test(achatar(pergunta));
  }

  /* CONFERIR O QUE O MODELO ESCREVEU

     O cartao verde garante que o versiculo EXIBIDO nunca foi gerado --
     foi encontrado no arquivo. Mas a resposta que vem depois dele nao
     passava por garantia nenhuma, e um modelo de 2B nao tem a Biblia na
     cabeca: tem o FORMATO de um versiculo, e preenche com o que soa
     certo. Pedido "5 atitudes com fundamento biblico", ele devolveu
     cinco citacoes entre aspas, com cinco referencias, e as cinco eram
     inventadas. Uma delas punha "minha igreja" na boca de Deus em
     Deuteronomio, onde a igreja ainda nao existe.

     Aqui a mesma garantia passa a valer para o texto inteiro: toda
     referencia que o modelo escrever e procurada no arquivo, e o que
     ele poe entre aspas e comparado com o que esta escrito. Isso nao
     depende de o modelo obedecer a ordem nenhuma. */

  const ASPAS_ABRE = '"\u201c\u201e\u00ab\u2018';
  const ASPAS_FECHA = '"\u201d\u201c\u00bb\u2019';

  /* A citacao costuma vir antes da referencia -- "...texto" (Exodo
     19:5) -- e as vezes depois, quando a referencia abre a frase:
     Joao 3:16 diz: "...texto".

     A distancia e curta de proposito. Numa lista de cinco atitudes, com
     cinco citacoes, olhar 500 caracteres para tras pegava a aspa da
     frase anterior e acusava de falsa uma citacao verdadeira. Entre a
     aspa e a referencia cabem um parenteses, um ponto e um espaco --
     nao cabe uma frase inteira. */
  const VAO = 24;

  function citacaoPerto(texto, ini, fim){
    /* Para tras: a aspa que fecha tem que estar a poucos caracteres, e
       sem quebra de linha no meio. Numa lista de cinco atitudes a aspa
       da atitude anterior ficava perto o bastante, e uma citacao
       verdadeira era acusada de falsa por causa da vizinha. */
    const vaoAntes = texto.slice(Math.max(0, ini - VAO), ini);
    if(vaoAntes.indexOf('\n') < 0){
      const f = Math.max.apply(null, ASPAS_FECHA.split('').map(c => vaoAntes.lastIndexOf(c)));
      if(f >= 0){
        const posF = Math.max(0, ini - VAO) + f;
        const antes = texto.slice(Math.max(0, posF - 800), posF);
        const a = Math.max.apply(null, ASPAS_ABRE.split('').map(c => antes.lastIndexOf(c)));
        if(a >= 0){
          const dentro = antes.slice(a + 1);
          if(dentro.replace(/\s/g, '').length >= 12) return dentro;
        }
      }
    }
    /* Para a frente: "Joao 3:16 diz: ..." -- a referencia abre a frase. */
    const vaoDepois = texto.slice(fim, fim + VAO);
    if(vaoDepois.indexOf('\n') >= 0) return '';
    const aa = vaoDepois.search(new RegExp('[' + ASPAS_ABRE + ']'));
    if(aa >= 0){
      const resto = texto.slice(fim + aa + 1, fim + aa + 1 + 800);
      const z = resto.search(new RegExp('[' + ASPAS_FECHA + ']'));
      if(z > 0){
        const dentro = resto.slice(0, z);
        if(dentro.replace(/\s/g, '').length >= 12) return dentro;
      }
    }
    return '';
  }

  /* Quanto do que foi posto entre aspas esta mesmo no versiculo. Conta
     por palavra de quatro letras ou mais, que e onde mora o sentido:
     "de", "que" e "os" casariam com qualquer coisa. Citacao de um
     pedaco do versiculo da 1, que e o certo -- o que se procura aqui e
     a citacao que nao tem nada a ver. */
  function quantoBate(citado, real){
    const pal = t => achatar(t).replace(/[^\p{L}\p{N}\s]/gu, ' ')
                      .split(/\s+/).filter(x => x.length >= 4);
    const a = pal(citado);
    if(!a.length) return 1;
    const b = new Set(pal(real));
    let n = 0;
    for(let i = 0; i < a.length; i++) if(b.has(a[i])) n++;
    return n / a.length;
  }

  function conferirCitacoes(texto){
    if(!dados() || !texto) return [];
    const s = String(texto);
    const re = new RegExp(RE_REF_SOLTA.source, 'giu');
    const achados = [], vistos = new Set();
    let m;
    while((m = re.exec(s)) !== null){
      let nome = m[1];
      let vale = false;
      for(;;){
        if(acharLivro(nome) >= 0){ vale = true; break; }
        const corte = nome.replace(/^\s*\S+\s+/, '');
        if(corte === nome) break;
        nome = corte;
      }
      if(!vale) continue;
      /* Sem capitulo:versiculo nao e citacao, e numero solto atras de
         um nome de livro ("Joao 20 pessoas"). */
      if(!m[3]) continue;
      const r = referencia(nome + ' ' + m[2] + ':' + m[3] + (m[4] ? '-' + m[4] : ''));
      if(!r) continue;
      const rotulo = r.ref || (nome + ' ' + m[2] + ':' + m[3]);
      if(vistos.has(rotulo + '|' + m.index)) continue;
      vistos.add(rotulo + '|' + m.index);
      if(r.tipo === 'fora-de-faixa'){
        achados.push({ ref: rotulo, situacao: 'inexistente', citado: '', real: '',
                       oque: r.oque, limite: r.limite, livro: r.livro });
        continue;
      }
      const real = r.versiculos.map(v => v.texto).join(' ');
      const citado = citacaoPerto(s, m.index, m.index + m[0].length);
      if(!citado){
        achados.push({ ref: rotulo, situacao: 'sem-citacao', citado: '', real: real });
        continue;
      }
      const bate = quantoBate(citado, real);
      achados.push({ ref: rotulo, situacao: bate >= 0.5 ? 'confere' : 'nao-bate',
                     citado: citado.trim(), real: real, bate: bate });
    }
    return achados;
  }

  function consultar(pergunta, quantos){
    if(!dados()) return { tipo: 'sem-dados', versiculos: [] };
    const r = referencia(pergunta);
    if(r) return r;   // inclui o fora-de-faixa: pediu referência, recebe
                      // resposta sobre a referência, não uma busca solta.
    if(!querBiblia(pergunta)) return { tipo: 'fora-de-assunto', versiculos: [] };
    const n = quantos || quantosPedidos(pergunta);
    const achados = porAssunto(pergunta, n);
    const daTabela = achados.length;
    if(achados.length < n){
      const vistos = new Set(achados.map(chaveDe));
      const busca = procurar(semOPedido(pergunta), n + daTabela);
      for(let i = 0; i < busca.length && achados.length < n; i++){
        if(!vistos.has(chaveDe(busca[i]))) achados.push(busca[i]);
      }
    }
    return achados.length
      ? { tipo: 'busca', versiculos: achados, daTabela: daTabela }
      : { tipo: 'nada', versiculos: [] };
  }

  const citar = v => v.livro + ' ' + v.cap + ':' + v.ver;

  /* O bloco que entra no prompt. A instrução é curta de propósito:
     num modelo pequeno, instrução longa compete com o conteúdo pela
     atenção, e o conteúdo é o que importa aqui. */
  function blocoParaModelo(consulta){
    if(!consulta || !consulta.versiculos.length) return '';
    const linhas = consulta.versiculos.map(v => citar(v) + ' — ' + v.texto);
    /* O VERSICULO JA ESTA NA TELA, E ISSO MUDA O PEDIDO

       O cartao aparece antes de o modelo comecar, com referencia e texto
       exato. Mandar o modelo "responder com o versiculo" fazia ele
       reimprimir o que o usuario ja estava lendo -- 43 tokens e 50
       segundos para repetir 1 Joao 1:9 palavra por palavra.

       O versiculo nao e a resposta do modelo: e a base dela. Ele precisa
       saber onde o texto esta para comentar, nao para recitar. */
    if(consulta.tipo === 'referencia'){
      return 'Texto bíblico que já está na tela do usuário (Almeida Revista e ' +
        'Corrigida):\n\n' + linhas.join('\n') +
        '\n\nNão repita nem reformule o versículo: o usuário acabou de lê-lo. ' +
        'Acrescente — diga o que este texto exige, promete ou muda na vida de ' +
        'quem o lê. No máximo três frases. Cite só a referência. Não traga ' +
        'outros versículos de memória.';
    }
    /* "apenas estes versículos" queria dizer "nenhum outro", e o modelo
       entendia "recite os seis". Agora a lista é material de escolha, e
       o número está dito. */
    const um = linhas.length === 1;
    return 'Versículos da Bíblia já exibidos ao usuário (Almeida Revista e ' +
      'Corrigida):\n\n' + linhas.join('\n') +
      /* "Não copie de volta" deu paráfrase: o modelo reescreveu o
         versículo com outras palavras e gastou 84 tokens para dizer o que
         o cartão já dizia. Proibir a cópia não bastou porque não disse o
         que fazer no lugar. Agora o pedido é de acréscimo, com tarefa
         concreta -- o que o texto exige, promete ou muda --, que é coisa
         que não dá para cumprir reescrevendo o versículo. */
      '\n\nNão repita nem reformule ' + (um ? 'o versículo' : 'os versículos') +
      ': o usuário acabou de ' + (um ? 'lê-lo' : 'lê-los') + '. Responda à ' +
      'pergunta acrescentando algo — o que ' + (um ? 'esse texto exige' : 'esses textos exigem') +
      ', ' + (um ? 'promete' : 'prometem') + ' ou ' + (um ? 'muda' : 'mudam') +
      ' na vida de quem ' + (um ? 'o lê' : 'os lê') + '. No máximo três frases. ' +
      'Cite só a referência, como "1 João 1:9". Não acrescente outros ' +
      'versículos de memória. Se não responderem à pergunta, diga isso.';
  }

  window.Biblia = {
    pronta: () => !!dados(),
    contagem: () => {
      const b = dados(); if(!b) return null;
      let c = 0, v = 0;
      b.forEach(L => { c += L.chapters.length; L.chapters.forEach(x => v += x.length); });
      return { livros: b.length, capitulos: c, versiculos: v };
    },
    conferirApelidos: conferirApelidos,
    querBiblia: querBiblia,
    referencia: referencia,
    procurar: procurar,
    consultar: consultar,
    quantosPedidos: quantosPedidos,
    conferirAssuntos: conferirAssuntos,
    conferirCitacoes: conferirCitacoes,
    citar: citar,
    blocoParaModelo: blocoParaModelo,
    _achatar: achatar,
    _acharLivro: acharLivro
  };
})();
