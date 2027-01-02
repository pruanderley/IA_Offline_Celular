/* O numero embaixo da resposta tem que ser o ritmo de ESCRITA.

   Ler o pedido e escrever a resposta sao trabalhos separados e tem
   conserto diferente: pedido grande se resolve encolhendo o pedido,
   modelo lento se resolve trocando a quantizacao. A conta antiga
   dividia os tokens escritos pelo tempo inteiro, entao 27 tokens
   escritos depressa depois de uma leitura longa apareciam como
   "0,4 tok/s" -- e mandavam trocar a coisa errada. */
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8');

const achado = html.match(/const porSeg = (tm\.predicted_per_second[\s\S]*?);/);
if(!achado){
  console.error('FALHA: nao achei a conta do porSeg, ou ela nao comeca pela medida do plugin');
  process.exit(1);
}

let falhas = 0;
function ok(cond, nome, extra){
  console.log((cond ? '  PASSA  ' : '  FALHA  ') + nome + (extra ? '   ' + extra : ''));
  if(!cond) falhas++;
}
const calcular = new Function('tm', 'toks', 'escreveu', 'seg', 'return ' + achado[1] + ';');

console.log('\n== o caso real do aparelho ==');
/* 27 tokens, 64,4s no total, e o plugin dizendo que a escrita levou
   14,2s -- o resto foi leitura. */
const real = { predicted_per_second: 1.9, predicted_ms: 14200, prompt_ms: 50200 };
ok(Math.abs(calcular(real, 27, 14.2, 64.4) - 1.9) < 0.01,
   'usa o ritmo de escrita do plugin', calcular(real, 27, 14.2, 64.4).toFixed(2) + ' tok/s');
ok(Math.abs(27/64.4 - 0.42) < 0.01 && calcular(real, 27, 14.2, 64.4) > 1.5,
   'e nao a media do tempo inteiro, que daria 0,4');

console.log('\n== sem a medida do plugin, cai no tempo de escrita ==');
const semRitmo = { predicted_ms: 14200, prompt_ms: 50200 };
const r2 = calcular(semRitmo, 27, 14.2, 64.4);
ok(Math.abs(r2 - 26/14.2) < 0.01, 'divide pelos segundos escrevendo, nao pelo total',
   r2.toFixed(2) + ' tok/s');

console.log('\n== sem medida nenhuma, ainda diz alguma coisa ==');
const r3 = calcular({}, 27, 0, 64.4);
ok(Math.abs(r3 - 27/64.4) < 0.01, 'volta para a media do tempo inteiro', r3.toFixed(2) + ' tok/s');
ok(calcular({}, 0, 0, 64.4) === 0, 'zero token nao vira divisao estranha');

console.log('\n== o tempo de leitura aparece quando pesa ==');
const mostra = html.match(/leu > seg\/4 \?/);
ok(!!mostra, 'a linha mostra os segundos de leitura quando passam de um quarto do total');

console.log(falhas ? '\n' + falhas + ' FALHA(S)\n' : '\nTodos passaram.\n');
process.exit(falhas ? 1 : 0);
