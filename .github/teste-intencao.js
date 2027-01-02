/* QUANDO O VERSICULO ENTRA, E QUANDO NAO ENTRA

   "Me faca um resumo sobre a palavra perdao, resumo biblicamente
   falando" recebia 1 Joao 1:9 e, no lugar do resumo, uma frase sobre
   aquele versiculo. O pedido era resumo.

   Duas regras anteriores erraram o mesmo ponto. A primeira disparava
   porque a palavra estava na tabela de assuntos -- e 20 dos 92
   assuntos sao palavras do dia a dia. A segunda disparava porque havia
   pergunta ou ordem de falar -- confundindo "a pessoa quer resposta"
   com "a pessoa quer texto biblico".

   O versiculo entra quando e pedido pelo nome. Nada menos. */
const path = require('path');
global.window = global;
require(path.join(__dirname, '..', 'www', 'biblia-jfa.js'));
require(path.join(__dirname, '..', 'www', 'biblia.js'));
const B = window.Biblia;

let falhas = 0;
function cala(pergunta, porque){
  const r = B.consultar(pergunta);
  const ok = r.versiculos.length === 0;
  if(!ok) falhas++;
  console.log('  ' + (ok ? 'PASSA ' : 'FALHA ') + ' cala   "' + pergunta + '"' +
              (ok ? '' : '   disparou ' + B.citar(r.versiculos[0])) +
              (porque ? '   (' + porque + ')' : ''));
}
function fala(pergunta, porque){
  const r = B.consultar(pergunta);
  const ok = r.versiculos.length > 0;
  if(!ok) falhas++;
  console.log('  ' + (ok ? 'PASSA ' : 'FALHA ') + ' fala   "' + pergunta + '"' +
              (ok ? '   ' + B.citar(r.versiculos[0]) : '   nao trouxe nada') +
              (porque ? '   (' + porque + ')' : ''));
}

console.log('\n== pedir resumo e pedir resumo ==');
cala('Me faça um resumo sobre a palavra perdão, resumo biblicamente falando',
     'a frase exata do pastor');
cala('Faça um resumo sobre fé');
cala('me faça um resumo sobre amor');
cala('resuma o que é humildade');

console.log('\n== pedir explicacao tambem nao e pedir versiculo ==');
cala('me fale sobre fé');
cala('me explique a palavra amor');
cala('o que é perdão');
cala('como vencer a ansiedade?');
cala('qual a diferença entre graça e misericórdia');

console.log('\n== palavra solta e conversa continuam calando ==');
cala('VIDA', 'o primeiro exemplo do pastor');
cala('trabalho', 'esta na tabela de assuntos');
cala('meu trabalho está difícil');
cala('minha família está bem');
cala('bom dia');
cala('obrigado pela ajuda');

console.log('\n== nomear o texto dispara ==');
fala('me dê um versículo sobre perdão');
fala('qual versículo fala de medo');
fala('uma passagem sobre fé');
fala('um texto bíblico sobre ansiedade');
fala('o que a bíblia diz sobre perdão');
fala('um salmo para o culto');

console.log('\n== referencia dispara sempre ==');
fala('João 3:16');
fala('Sl 23');
fala('At 2:42', 'a abreviatura que o pastor consertou');
fala('1Co 13:4-7');

console.log('\n== e o resumo, quando pedido com o texto, traz os dois ==');
const duplo = B.consultar('me dê um versículo sobre perdão e um resumo dele');
const ok = duplo.versiculos.length === 1;
if(!ok) falhas++;
console.log('  ' + (ok ? 'PASSA ' : 'FALHA ') + ' um versículo só, e o modelo faz o resumo   ' +
            (duplo.versiculos[0] ? B.citar(duplo.versiculos[0]) : '—'));

console.log(falhas ? '\n' + falhas + ' FALHA(S)\n' : '\nTodos passaram.\n');
process.exit(falhas ? 1 : 0);
