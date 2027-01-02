global.window = global;
require(require('path').join(__dirname,'..','www','biblia-jfa.js'));
require(require('path').join(__dirname,'..','www','biblia.js'));
const B = window.Biblia;
let falhas = 0;
function ok(cond, nome, extra){
  console.log((cond ? '  PASSA  ' : '  FALHA  ') + nome + (extra ? '   ' + extra : ''));
  if(!cond) falhas++;
}

console.log('\n== 1. o caso do Salmo colado com o texto ==');
const colado = 'O SENHOR é o meu pastor; nada me faltará.\nSalmos 23.1';
const r1 = B.consultar(colado);
ok(r1.tipo === 'referencia', 'reconhece a referência no meio do texto', 'tipo=' + r1.tipo);
ok(r1.versiculos.length === 1, 'devolve um versículo, não uma penca', 'n=' + r1.versiculos.length);
ok(/Salmos 23/.test(r1.ref || ''), 'a referência é Salmos 23', 'ref=' + r1.ref);

console.log('\n== 2. "me fale apenas um versículo sobre fé" ==');
const r2 = B.consultar('me fale apenas um versículo sobre fé');
ok(r2.versiculos.length === 1, 'um versículo só', 'n=' + r2.versiculos.length);
const b2 = B.blocoParaModelo(r2);
ok(!/Escolha/.test(b2), 'sem "escolha" quando já é um só');
ok(/memória/.test(b2), 'proíbe versículo de memória');

console.log('\n== 3. pedido curto traz um, palavra solta nao traz nada ==');
for(const w of ['perdão','fé','amor']){
  const r = B.consultar('um versículo sobre ' + w);
  ok(r.versiculos.length === 1, 'pedir "' + w + '" devolve 1', 'n=' + r.versiculos.length);
  const so = B.consultar(w);
  ok(so.versiculos.length === 0, 'digitar "' + w + '" sozinho nao dispara', so.tipo);
}

console.log('\n== 4. quando pede mais, recebe mais ==');
const casos = [['três versículos sobre fé',3],['dois versículos sobre amor',2],['me dê 5 versículos sobre paz',5],['alguns versículos sobre perdão',3]];
for(const [q,n] of casos){
  const r = B.consultar(q);
  ok(r.versiculos.length === n, '"' + q + '" -> ' + n, 'n=' + r.versiculos.length);
}

console.log('\n== 5. referências continuam funcionando ==');
const refs = [['João 3:16',1],['Jo.3:16',1],['Sl.23',6],['1Co.13:4',1],['Salmos 23.1',1],['Gênesis 1:1-3',3]];
for(const [q,n] of refs){
  const r = B.consultar(q);
  ok(r.tipo === 'referencia' && r.versiculos.length === n, q + ' -> ' + n + ' versículo(s)', 'tipo=' + r.tipo + ' n=' + r.versiculos.length);
}

console.log('\n== 6. não inventa referência onde não há ==');
const naoSao = ['tenho 3 filhos','um versículo sobre o amor','o que é a fé','orei 2 vezes hoje'];
for(const q of naoSao){
  const r = B.consultar(q);
  ok(r.tipo !== 'referencia', '"' + q + '" não vira referência', 'tipo=' + r.tipo);
}

console.log('\n== 7. o texto exato do Salmo 23:1 ==');
const v = B.consultar('Salmos 23.1').versiculos[0];
ok(/pastor/.test(v.texto) && /faltar/.test(v.texto), 'traz o versículo certo', v.texto);

console.log(falhas ? '\n' + falhas + ' FALHA(S)\n' : '\nTudo passou.\n');
process.exit(falhas ? 1 : 0);
