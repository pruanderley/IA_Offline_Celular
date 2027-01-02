/* O bloco de versiculos nao pode ficar no historico.

   Ele ia dentro do content, e content e o que o modelo ve em toda
   pergunta seguinte. Na quarta pergunta do modo biblia o modelo recebia
   quatro listas de versiculos e quatro vezes a ordem de "nao repita, no
   maximo tres frases". Este teste le a montagem real do index.html e
   conta quantos blocos chegam ao modelo. */
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8');

/* A expressao que monta o messages:, tirada do arquivo como ela esta. */
const achado = html.match(/messages: (\(\(\) => \{[\s\S]*?\}\)\(\)),/);
if(!achado){
  console.error('FALHA: nao achei a montagem do messages: no index.html');
  process.exit(1);
}

let falhas = 0;
function ok(cond, nome, extra){
  console.log((cond ? '  PASSA  ' : '  FALHA  ') + nome + (extra ? '   ' + extra : ''));
  if(!cond) falhas++;
}

const BLOCO = 'Versículos da Bíblia já exibidos ao usuário (Almeida Revista e Corrigida):\n\nHebreus 11:1 — Ora, a fé é o firme fundamento...\n\nNão repita nem reformule o versículo';

/* Quatro perguntas em modo biblia, cada uma com o seu bloco, como o
   app as guarda hoje. */
const historico = [];
for(let i = 1; i <= 4; i++){
  historico.push({ role:'user', content:'pergunta ' + i, mostrar:'pergunta ' + i, bloco: BLOCO });
  if(i < 4) historico.push({ role:'assistant', content:'resposta ' + i });
}

const montar = new Function('janelaDeMensagens', 'return ' + achado[1] + ';');
const enviado = montar(() => historico);

console.log('\n== quantos blocos de versiculo chegam ao modelo ==');
const comBloco = enviado.filter(m => m.content.indexOf('Versículos da Bíblia') >= 0);
ok(comBloco.length === 1, 'um bloco so, o da pergunta sendo respondida',
   comBloco.length + ' de ' + historico.filter(m => m.bloco).length + ' perguntas com bloco');

console.log('\n== o bloco esta na ultima mensagem ==');
const ultima = enviado[enviado.length - 1];
ok(ultima.content.indexOf('Versículos da Bíblia') >= 0, 'a ultima leva o bloco');
ok(ultima.content.indexOf('Pergunta: pergunta 4') >= 0, 'e a pergunta vem depois dele');

console.log('\n== as anteriores vao limpas ==');
ok(enviado[0].content === 'pergunta 1', 'a primeira pergunta, como foi escrita', enviado[0].content);
ok(enviado.slice(0, -1).every(m => m.content.indexOf('Não repita') < 0),
   'nenhuma ordem antiga de "nao repita" sobrando no historico');

console.log('\n== quanto isso economiza de contexto ==');
const antes = historico.reduce((t,m) => t + (m.bloco ? m.bloco.length : 0) + m.content.length, 0);
const agora = enviado.reduce((t,m) => t + m.content.length, 0);
ok(agora < antes / 2, 'o historico encolheu', antes + ' -> ' + agora + ' caracteres');

console.log('\n== conversa sem biblia nao muda ==');
const semBiblia = [{role:'user',content:'bom dia'},{role:'assistant',content:'bom dia!'},{role:'user',content:'tudo bem?'}];
const e2 = montar(() => semBiblia);
ok(e2.length === 3 && e2[2].content === 'tudo bem?', 'passa igual, sem bloco nenhum');

console.log(falhas ? '\n' + falhas + ' FALHA(S)\n' : '\nTodos passaram.\n');
process.exit(falhas ? 1 : 0);
