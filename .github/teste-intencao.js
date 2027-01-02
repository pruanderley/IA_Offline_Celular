/* QUANDO A BIBLIA DEVE FALAR, E QUANDO DEVE FICAR QUIETA

   Estar na tabela de assuntos dizia "isto e assunto biblico", e isso
   bastava para disparar um versiculo. So que 20 dos 92 assuntos sao
   palavras do dia a dia -- trabalho, familia, filhos, pais, verdade,
   paz, morte, lingua. Entao escrever "meu trabalho esta dificil"
   recebia Colossenses 3:23 sem ninguem ter pedido nada.

   A regra agora: o assunto nao e o pedido. Ou a pessoa pergunta, ou
   manda falar, ou nomeia a Escritura. */
const path = require('path');
global.window = global;
require(path.join(__dirname, '..', 'www', 'biblia-jfa.js'));
require(path.join(__dirname, '..', 'www', 'biblia.js'));
const B = window.Biblia;

let falhas = 0;
function fala(pergunta, porque){
  const r = B.consultar(pergunta);
  const ok = r.versiculos.length > 0;
  if(!ok) falhas++;
  console.log('  ' + (ok ? 'PASSA ' : 'FALHA ') + ' fala   "' + pergunta + '"' +
              (ok ? '   ' + B.citar(r.versiculos[0]) : '   nao trouxe nada') +
              (porque ? '   (' + porque + ')' : ''));
}
function cala(pergunta, porque){
  const r = B.consultar(pergunta);
  const ok = r.versiculos.length === 0;
  if(!ok) falhas++;
  console.log('  ' + (ok ? 'PASSA ' : 'FALHA ') + ' cala   "' + pergunta + '"' +
              (ok ? '' : '   disparou ' + B.citar(r.versiculos[0])) +
              (porque ? '   (' + porque + ')' : ''));
}

console.log('\n== palavra solta nao dispara, mesmo estando na Biblia ==');
cala('VIDA', 'o exemplo do pastor');
cala('vida');
cala('trabalho', 'esta na tabela de assuntos');
cala('família', 'esta na tabela');
cala('paz', 'esta na tabela');
cala('morte', 'esta na tabela');
cala('verdade', 'esta na tabela');

console.log('\n== frase do dia a dia nao dispara ==');
cala('meu trabalho está difícil');
cala('minha família está bem');
cala('meus filhos chegaram da escola');
cala('a verdade é que estou cansado');
cala('comprei um carro novo');
cala('bom dia');
cala('obrigado pela ajuda');

console.log('\n== perguntar dispara ==');
fala('o que a bíblia diz sobre trabalho');
fala('qual versículo fala de medo');
fala('o que Deus diz sobre a família?');
fala('como vencer a ansiedade?', 'tem "como" e tem assunto');

console.log('\n== mandar falar dispara ==');
fala('me fale sobre fé');
fala('Faça um resumo sobre fé');
fala('me explique a palavra amor');
fala('cite algo sobre perdão');

console.log('\n== nomear a Escritura dispara sozinho ==');
fala('um versículo para hoje', 'nomeou versiculo');
fala('preciso de uma passagem para o culto');
fala('algo dos salmos', 'nomeou salmos');

console.log('\n== referencia dispara sempre, sem pedir licenca ==');
fala('João 3:16');
fala('Sl 23');
fala('At 2:42', 'a abreviatura que o pastor consertou');

console.log('\n== o que o pastor pode querer rever ==');
/* Estes calam hoje. Sao declaracoes, nao pedidos -- mas num aplicativo
   pastoral alguem pode querer que o consolo venha sem ser pedido.
   A escolha e dele; o teste so registra o que acontece. */
for(const q of ['estou com medo', 'estou triste', 'perdi meu pai']){
  const r = B.consultar(q);
  console.log('        ' + (r.versiculos.length ? 'fala' : 'cala') + '   "' + q + '"');
}

console.log(falhas ? '\n' + falhas + ' FALHA(S)\n' : '\nTodos passaram.\n');
process.exit(falhas ? 1 : 0);
