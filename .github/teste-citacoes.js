/* O MODELO INVENTA VERSICULO, E ISSO TEM QUE APARECER

   O cartao verde garante que o versiculo EXIBIDO foi encontrado no
   arquivo, nunca gerado. A resposta que vem depois dele nao passava por
   garantia nenhuma. Pedido "5 atitudes com fundamento biblico", o
   gemma-2-2b devolveu cinco citacoes entre aspas com cinco referencias,
   e as cinco eram inventadas -- uma delas punha "minha igreja" na boca
   de Deus em Deuteronomio.

   Duas coisas sao testadas aqui, e a segunda importa mais que a
   primeira: pegar a citacao falsa, e NAO acusar a verdadeira. Um aviso
   que grita em cima de texto correto e pior que aviso nenhum, porque
   ensina o pastor a ignorar o aviso. */
const path = require('path');
global.window = global;
require(path.join(__dirname, '..', 'www', 'biblia-jfa.js'));
require(path.join(__dirname, '..', 'www', 'biblia.js'));
const B = window.Biblia;

let falhas = 0;
function ok(cond, nome, extra){
  console.log((cond ? '  PASSA  ' : '  FALHA  ') + nome + (extra ? '   ' + extra : ''));
  if(!cond) falhas++;
}
const real = r => B.consultar(r).versiculos[0].texto;
const situacoes = t => B.conferirCitacoes(t).map(c => c.situacao);

console.log('\n== a resposta que o gemma deu ao pastor ==');
const inventada = [
 '1. **Obediência a Deus:** "E Moisés disse ao povo: Eu vos dou um mandamento, e o cumprirei. Pois se vocês o obedecerem, eu os abençoarei." (Êxodo 19:5). Aungida deve seguir as leis de Deus.',
 '2. **Coragem:** "E disse-lhe Deus: Eu te confio a levar a ti o povo, e a me ouvir." (Gênesis 49:1). Uma pessoa ungida precisa ter coragem.',
 '3. **Amor ao próximo:** "E o Senhor disse a Moisés: Ajudar os oprimidos é um dever da minha igreja". (Deuteronômio 10:18). Aungida deve ter amor.',
 '4. **Santidade:** "Pois Deus é o que nos dá a força para viver com retidão." (Provérbios 23:27). Uma pessoa ungida deve viver assim.',
 '5. **Comunicação com Deus:** "E disse-lhe Deus: Eu vos dou um mandamento, e o cumprirei". (Gênesis 49:1).'
].join('\n');
const achados = B.conferirCitacoes(inventada);
ok(achados.length === 5, 'acha as cinco referencias', achados.length + ' achadas');
ok(achados.every(c => c.situacao === 'nao-bate'), 'as cinco sao marcadas como falsas',
   achados.map(c => c.situacao).join(', '));
for(const c of achados){
  console.log('         ' + c.ref.padEnd(20) + (c.bate * 100).toFixed(0) + '%   "' +
              c.citado.slice(0, 40) + '…"');
}
const deut = achados.find(c => /Deuteron/.test(c.ref));
ok(deut && /órfão/.test(deut.real), 'e traz o texto verdadeiro junto', deut ? deut.real.slice(0,44) : '');

console.log('\n== citacao verdadeira nao pode ser acusada ==');
const verdadeiro = [
 'Como diz em João 3:16: "' + real('João 3:16') + '"',
 'O salmista escreve: "' + real('Salmos 23:1') + '" (Salmos 23:1).',
 'Hebreus 11:1 diz que "a fé é a certeza de coisas que se esperam".',
 'Em 1 João 1:9 lemos: "' + real('1 João 1:9').slice(0, 40) + '"',
 'Veja Filipenses 4:6 e Filipenses 4:7 para isso.',
 'A paciência aparece em Gálatas 5:22.'
].join('\n');
const vs = B.conferirCitacoes(verdadeiro);
ok(vs.filter(c => c.situacao === 'nao-bate').length === 0,
   'nenhum falso positivo nas seis', vs.map(c => c.situacao).join(', '));
ok(vs.filter(c => c.situacao === 'confere').length === 4, 'as quatro com aspas conferem');
ok(vs.filter(c => c.situacao === 'sem-citacao').length === 3,
   'as tres sem aspas ficam como "sem citacao"');

console.log('\n== citar so um pedaco do versiculo continua valendo ==');
const pedaco = 'Ele lembrou que "a fé é a certeza de coisas que se esperam" (Hebreus 11:1).';
ok(situacoes(pedaco)[0] === 'confere', 'um trecho do versiculo nao e citacao falsa');

console.log('\n== referencia que nao existe ==');
const torta = 'Está escrito em Salmos 999:1 que devemos orar.';
ok(situacoes(torta)[0] === 'inexistente', 'capitulo que o livro nao tem e apontado');

console.log('\n== texto sem referencia nenhuma ==');
ok(B.conferirCitacoes('Fé é crença em algo que não pode ser provado pela razão.').length === 0,
   'resposta sem citacao nao gera aviso');
ok(B.conferirCitacoes('').length === 0, 'texto vazio nao quebra');
ok(B.conferirCitacoes('Tenho 3 filhos e 2 netos, nascidos em 1998 e 2001.').length === 0,
   'numero solto nao vira referencia');

console.log('\n== paráfrase honesta, sem aspas, nao e acusada ==');
const parafrase = 'Em João 3:16 está o amor de Deus pelo mundo, que deu seu Filho.';
ok(situacoes(parafrase)[0] === 'sem-citacao', 'sem aspas nao ha o que conferir');

console.log('\n== o cartao que vai para a tela ==');
/* Roda a funcao como ela esta no index.html, num DOM de mentira: o que
   se prova aqui e que o aviso diz as duas coisas -- o que a IA escreveu
   e o que o texto diz -- e que nada disso passa por innerHTML, que e a
   regra do projeto para texto que nao foi escrito por nos. */
const fs = require('fs');
const html = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8');
const fonte = html.match(/function cartaoConferencia\(ruins\)\{[\s\S]*?\n\}/);
ok(!!fonte, 'a funcao do cartao foi encontrada no index.html');
if(fonte){
  ok(fonte[0].indexOf('innerHTML') < 0, 'o cartao nao usa innerHTML em lugar nenhum');
  const nos = [];
  function no(tag){
    const e = { tag: tag, className: '', textContent: '', filhos: [],
                appendChild: function(f){ this.filhos.push(f); return f; } };
    nos.push(e); return e;
  }
  const doc = { createElement: no, createTextNode: t => ({ tag:'#texto', textContent:t, filhos:[] }) };
  const montar = new Function('document', '$', 'return (' + fonte[0] + ');');
  const conversa = no('div');
  const cartao = montar(doc, () => conversa)(achados.slice(0, 2));
  const tudo = [];
  (function anda(e){ if(e.textContent) tudo.push(e.textContent); (e.filhos||[]).forEach(anda); })(cartao);
  const texto = tudo.join(' | ');
  ok(/2 CITA/.test(texto), 'o titulo conta quantas nao conferem', tudo[0]);
  ok(texto.indexOf('\u00caxodo 19:5') >= 0, 'nomeia a referencia');
  ok(/a IA escreveu/.test(texto), 'mostra o que a IA escreveu');
  ok(/diligentemente ouvirdes/.test(texto), 'e mostra o texto verdadeiro do arquivo');
  ok(conversa.filhos.length === 1, 'o cartao entra na conversa uma vez so');
}

console.log(falhas ? '\n' + falhas + ' FALHA(S)\n' : '\nTodos passaram.\n');
process.exit(falhas ? 1 : 0);
