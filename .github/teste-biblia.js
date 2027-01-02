// Carrega os dois arquivos como o navegador faria e testa a consulta.
global.window = global;
require(require('path').join(__dirname,'..','www','biblia-jfa.js'));
require(require('path').join(__dirname,'..','www','biblia.js'));
const B = window.Biblia;
const ok = (c,m) => { if(!c){ console.error('FALHOU: ' + m); process.exit(1); } };

const c = B.contagem();
console.log('  carga: ' + c.livros + ' livros, ' + c.capitulos + ' capitulos, ' + c.versiculos + ' versiculos');
ok(c.livros === 66 && c.capitulos === 1189 && c.versiculos === 31104, 'contagem errada');

// ---- 1. a colisao Jo / Joao ----
const jo = B.referencia('Jo 3:16');
const job = B.referencia('Jó 3:16');
console.log('\n  1. a colisao sem acento');
console.log('     "Jo 3:16"  -> ' + (jo && jo.ref));
console.log('     "Jó 3:16"  -> ' + (job && job.ref));
ok(jo && jo.versiculos.length && /Jo.o/.test(jo.versiculos[0].livro), '"Jo" deveria cair em Joao: ' + JSON.stringify(jo).slice(0,90));
ok(job && job.versiculos.length && /^J[oó]$/.test(job.versiculos[0].livro), '"Jó" deveria cair em Jo, veio: ' + JSON.stringify(job).slice(0,90));
ok(jo.versiculos[0].texto.indexOf('Porque Deus amou ao mundo') === 0, 'Joao 3:16 com texto errado');

// ---- 2. formas de escrever a mesma coisa ----
console.log('\n  2. formas da mesma referencia');
const formas = ['João 3:16','Joao 3:16','joão 3.16','JOÃO 3:16','Jo 3:16','Jo.3:16','Jo. 3:16','João 3,16'];
const alvo = B.referencia('João 3:16').versiculos[0].texto;
for(const f of formas){
  const r = B.referencia(f);
  const bate = r && r.versiculos[0] && r.versiculos[0].texto === alvo;
  console.log('     ' + (bate?'ok  ':'NAO ') + JSON.stringify(f));
  ok(bate, 'forma nao reconhecida: ' + f);
}

// ---- 2b. abreviatura com ponto, em varios livros ----
console.log('\n  2b. abreviatura com ponto colado');
for(const [f, esperado] of [['Gn.1:1','Gênesis'],['Sl.23','Salmos'],['1Co.13:4','1 Coríntios'],['Mt.5:9','Mateus'],['Ap.21:4','Apocalipse']]){
  const r = B.referencia(f);
  ok(r && r.versiculos.length && r.versiculos[0].livro === esperado, f + ' -> ' + (r?r.ref:'null'));
  console.log('     ' + f.padEnd(11) + ' -> ' + r.ref);
}

// ---- 3. intervalos ----
console.log('\n  3. intervalos');
const r1 = B.referencia('1Co 13.4-7');
ok(r1 && r1.versiculos.length === 4, '1Co 13.4-7 deveria dar 4 versiculos, deu ' + (r1&&r1.versiculos.length));
console.log('     1Co 13.4-7 -> ' + r1.ref + ', ' + r1.versiculos.length + ' versiculos');
const sl = B.referencia('Sl 23');
ok(sl && sl.versiculos.length === 6, 'Salmo 23 tem 6 versiculos, veio ' + (sl&&sl.versiculos.length));
console.log('     Sl 23      -> capitulo inteiro, ' + sl.versiculos.length + ' versiculos');

// ---- 4. fora do alcance ----
console.log('\n  4. o que nao existe');
for(const [ref, oque] of [['Gênesis 1:99','versiculo'],['Gênesis 99:1','capitulo'],['Ezequias 1:1','livro']]){
  const r = B.referencia(ref);
  const diz = r && (r.erro || r.limite || (r.versiculos && r.versiculos.length===0));
  console.log('     ' + ref.padEnd(16) + ' -> ' + (r ? (r.erro || JSON.stringify(r).slice(0,70)) : 'null'));
  ok(!r || !r.versiculos || !r.versiculos.length || r.erro, ref + ' deveria falhar e nao inventar');
}

// ---- 5. TODOS os 66 livros alcancaveis pelo nome ----
console.log('\n  5. os 66 livros pelo nome completo');
const faltou = [];
for(const L of window.bibleData_JFA){
  const r = B.referencia(L.name + ' 1:1');
  if(!r || !r.versiculos.length || r.versiculos[0].livro !== L.name) faltou.push(L.name + (r && r.versiculos[0] ? ' -> ' + r.versiculos[0].livro : ' -> ' + (r?r.tipo:'null')));
}
console.log('     ' + (66 - faltou.length) + ' de 66 resolvem');
if(faltou.length) console.log('     falharam: ' + faltou.join(' | '));
ok(!faltou.length, 'livros nao alcancaveis pelo proprio nome');

// ---- 5b. o que NAO pode virar citacao ----
console.log('\n  5b. nao pode virar citacao');
for(const f of ['João3:16','Ele tinha 3:16 de vantagem','leia 3:16','3:16','obrigado','Bom dia']){
  const r = B.referencia(f);
  ok(!r, 'virou citacao indevida: ' + JSON.stringify(f) + ' -> ' + (r&&r.ref));
}
console.log('     6 frases comuns nao viram referencia: ok');

// ---- 6. busca por palavras ----
console.log('\n  6. busca por palavras');
const t0 = Date.now();
const p = B.procurar('perdão', 5);
const ms = Date.now() - t0;
ok(p && p.length, 'a busca nao achou nada para "perdão"');
console.log('     "perdão" -> ' + p.length + ' resultados em ' + ms + ' ms');
console.log('     1o: ' + p[0].livro + ' ' + p[0].cap + ':' + p[0].ver + ' — ' + p[0].texto.slice(0,55) + '…');
// o que ela devolve tem que existir mesmo
// Cada achado da busca tem que bater, letra por letra, com o que a
// consulta por referencia devolve para a mesma posicao. E a garantia de
// que a busca nao esta devolvendo texto de outro lugar.
for(const a of p){
  const ref = a.livro + ' ' + a.cap + ':' + a.ver;
  const conf = B.referencia(ref);
  ok(conf && conf.versiculos.length === 1, 'a busca devolveu referencia que nao resolve: ' + ref);
  ok(conf.versiculos[0].texto === a.texto, 'texto divergente em ' + ref);
}
console.log('     os ' + p.length + ' achados conferem com a consulta direta: ok');

console.log('\n  Todos passaram.');
