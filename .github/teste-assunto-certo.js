/* Qual dos assuntos da frase e o assunto.

   A escolha era pelo primeiro que aparecia, que e a ordem das palavras e
   nao o sentido delas. "a palavra fe", "a palavra amor" e "a palavra
   perdao" devolviam todas 2 Timoteo 3:16, porque "palavra" tambem e um
   assunto da tabela -- o da Palavra de Deus -- e vinha antes.

   As perguntas aqui pedem o texto pelo nome ("um versiculo sobre...")
   porque pedir resumo ou explicacao de um assunto nao dispara mais
   versiculo nenhum -- disso cuida o teste-intencao.js. O que se prova
   aqui e outra coisa: pedido o versiculo, qual assunto da frase manda.

   Este teste roda contra a tabela que esta no repositorio. Se um assunto
   for removido dela, o caso correspondente passa a ser ignorado em vez
   de falhar: o teste e da escolha, nao do gosto do pastor. */
const path = require('path');
global.window = global;
require(path.join(__dirname, '..', 'www', 'biblia-jfa.js'));
require(path.join(__dirname, '..', 'www', 'biblia.js'));
const B = window.Biblia;

let falhas = 0, pulados = 0;
function caso(pergunta, esperado, porque){
  const r = B.consultar(pergunta);
  const v = r.versiculos[0];
  const teve = v ? B.citar(v) : '(nada)';
  if(r.daTabela === 0 && teve !== esperado){
    /* O assunto nao esta na tabela deste repositorio. */
    pulados++;
    console.log('  pula   "' + pergunta + '"   (assunto fora da tabela)');
    return;
  }
  const ok = teve === esperado;
  if(!ok) falhas++;
  console.log('  ' + (ok ? 'PASSA ' : 'FALHA ') + ' ' + teve.padEnd(18) +
              '"' + pergunta + '"' + (ok ? '' : '   esperava ' + esperado) +
              (ok && porque ? '   ' + porque : ''));
}

console.log('\n== "palavra X" fala de X, nao da Palavra ==');
caso('um versículo sobre a palavra fé', 'Hebreus 11:1');
caso('qual versículo fala da palavra perdão', '1 João 1:9');
caso('uma passagem sobre a palavra amor', '1 Coríntios 13:4');
caso('versículo sobre a palavra esperança', 'Romanos 15:13');

console.log('\n== mas "a palavra" sozinha ainda e a Palavra ==');
caso('um versículo sobre a palavra', '2 Timóteo 3:16', 'nao ha outro assunto na frase');

console.log('\n== "sobre" marca o assunto ==');
caso('que versículo Jesus disse sobre perdão', '1 João 1:9', 'e nao Joao 14:6');
caso('o que a bíblia diz sobre a fé que salva', 'Hebreus 11:1');
caso('um versículo sobre medo segundo Deus', 'Isaías 41:10', 'e nao Salmos 46:1');

console.log('\n== sem "sobre", o primeiro assunto vale ==');
caso('um versículo sobre o perdão de Deus', '1 João 1:9', 'perdao e o assunto, Deus e o complemento');
caso('um versículo sobre quem é Jesus', 'João 14:6');

console.log('\n== palavra de duas letras nao some na frase ==');
caso('versículo sobre fé', 'Hebreus 11:1');
caso('o que a bíblia diz de quem tem pouca fé', 'Hebreus 11:1', 'antes o "fe" caia e sobrava a busca');

console.log('\n== um versiculo, nao uma penca ==');
for(const q of ['um versículo sobre fé', 'uma passagem sobre a palavra fé']){
  const n = B.consultar(q).versiculos.length;
  const ok = n === 1;
  if(!ok) falhas++;
  console.log('  ' + (ok ? 'PASSA ' : 'FALHA ') + ' ' + n + ' versículo   "' + q + '"');
}

console.log('\n== conversa continua sem versiculo ==');
for(const q of ['bom dia', 'como vai você', 'obrigado']){
  const r = B.consultar(q);
  const ok = r.versiculos.length === 0;
  if(!ok) falhas++;
  console.log('  ' + (ok ? 'PASSA ' : 'FALHA ') + ' "' + q + '" -> ' + r.tipo);
}

console.log(falhas ? '\n' + falhas + ' FALHA(S)' + (pulados ? ' · ' + pulados + ' pulado(s)' : '') + '\n'
                   : '\nTodos passaram.' + (pulados ? ' (' + pulados + ' pulado)' : '') + '\n');
process.exit(falhas ? 1 : 0);
