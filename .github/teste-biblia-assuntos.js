/* Prova o mecanismo da tabela de ASSUNTOS.

   As perguntas aqui vem na forma de pedido ("um versículo sobre X") porque o
   assunto sozinho nao dispara mais nada: estar na tabela diz que X e
   assunto biblico, nao que a pessoa esta pedindo Escritura agora. Quem
   cuida disso e o teste-intencao.js. A tabela no repositorio esta
   vazia de proposito -- quem a preenche e o pastor -- entao o teste
   injeta entradas no proprio arquivo e carrega o resultado, para estar
   exercitando o codigo que roda no celular, nao uma copia dele. */
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..', 'www');

global.window = global;
require(path.join(raiz, 'biblia-jfa.js'));
const DADOS = global.bibleData_JFA;

const FONTE = fs.readFileSync(path.join(raiz, 'biblia.js'), 'utf8');

function carregar(entradas){
  let fonte = FONTE;
  if(entradas){
    const corpo = Object.keys(entradas)
      .map(k => '    ' + JSON.stringify(k) + ': ' + JSON.stringify(entradas[k]) + ',')
      .join('\n');
    const antes = fonte;
    /* A tabela nasceu vazia e o teste so sabia substituir vazio. Assim
       que ela foi preenchida, a injecao parou de encaixar e o teste
       morreu em vez de testar -- justamente quando passou a ter conteudo
       para proteger. Agora troca a tabela inteira, cheia ou vazia. */
    fonte = fonte.replace(/const ASSUNTOS = \{[\s\S]*?\n  \};/, 'const ASSUNTOS = {\n' + corpo + '\n  };');
    if(fonte === antes) throw new Error('a tabela ASSUNTOS mudou de forma: o teste nao soube injetar');
  }
  const jan = { bibleData_JFA: DADOS };
  new Function('window', fonte)(jan);
  return jan.Biblia;
}

let falhas = 0;
function ok(cond, nome, extra){
  console.log((cond ? '  PASSA  ' : '  FALHA  ') + nome + (extra ? '   ' + extra : ''));
  if(!cond) falhas++;
}
const refs = r => r.versiculos.map(v => v.livro + ' ' + v.cap + ':' + v.ver);

console.log('\n== 1. tabela vazia: nada muda ==');
const vazia = carregar(null);
ok(vazia.conferirAssuntos().length === 0, 'nao ha referencia errada para conferir');
const semTabela = refs(vazia.consultar('um versículo sobre perdao'));
ok(semTabela.length === 1, 'a busca continua devolvendo um', semTabela[0]);

console.log('\n== 2. o assunto manda na busca ==');
const cheia = carregar({
  perdao: '1 João 1:9',
  medo: ['Isaías 41:10', '2 Timóteo 1:7'],
  ansiedade: 'Filipenses 4:6-7'
});
const p = cheia.consultar('um versículo sobre perdao');
ok(refs(p)[0] === '1 João 1:9', 'perdao -> 1 Joao 1:9, e nao Marcos 3:29', refs(p).join(', '));
ok(p.daTabela === 1, 'o resultado diz que veio da tabela', 'daTabela=' + p.daTabela);
ok(refs(cheia.consultar('um versículo sobre o perdão de Deus'))[0] === '1 João 1:9',
   'tambem dentro de uma frase');
ok(refs(cheia.consultar('um versículo sobre perdão'))[0] === '1 João 1:9', 'com acento tambem');

console.log('\n== 3. varios versiculos para um assunto ==');
const m2 = refs(cheia.consultar('dois versículos sobre medo'));
ok(m2.length === 2 && m2[0] === 'Isaías 41:10' && m2[1] === '2 Timóteo 1:7',
   'medo -> os dois que a tabela lista, na ordem', m2.join(', '));
const m1 = refs(cheia.consultar('um versículo sobre medo'));
ok(m1.length === 1 && m1[0] === 'Isaías 41:10', 'pedindo um, vem o primeiro', m1.join(', '));

console.log('\n== 4. faixa de versiculos na tabela ==');
const a = refs(cheia.consultar('três versículos sobre ansiedade'));
ok(a[0] === 'Filipenses 4:6' && a[1] === 'Filipenses 4:7', 'a faixa 4:6-7 entra inteira', a.join(', '));

console.log('\n== 5. a tabela enche, a busca completa ==');
const p3 = cheia.consultar('três versículos sobre perdão');
ok(p3.versiculos.length === 3, 'tres versiculos ao todo', String(p3.versiculos.length));
ok(refs(p3)[0] === '1 João 1:9', 'o da tabela vem primeiro', refs(p3).join(', '));
ok(p3.daTabela === 1, 'e o resultado diz quantos vieram dela', 'daTabela=' + p3.daTabela);
ok(new Set(refs(p3)).size === 3, 'sem versiculo repetido entre tabela e busca');

console.log('\n== 6. assunto fora da tabela precisa de pedido explicito ==');
/* Antes bastava a palavra. So que a busca casa letra com letra em 31.104
   versiculos, entao quase toda frase casava com alguma coisa: "Bom dia"
   devolvia Numeros 3:1 por causa de "dia", e "meu carro quebrou" devolvia
   1 Reis 7:33. Um cumprimento virava exposicao de Numeros, porque o bloco
   ainda mandava o modelo responder sobre aquele texto.
   Agora a consulta exige prova de intencao: a palavra esta na tabela, ou
   a pessoa pede a Biblia por escrito. Assunto fora da tabela e sem pedido
   e conversa, e conversa nao leva versiculo. */
const fora = cheia.consultar('me fale sobre colheita');
ok(fora.tipo === 'fora-de-assunto' && fora.versiculos.length === 0,
   'pedir o assunto, sem pedir texto, nao dispara consulta', fora.tipo);
const pedida = cheia.consultar('versiculo sobre colheita');
ok(pedida.versiculos.length === 1 && pedida.daTabela === 0,
   'com pedido explicito, cai na busca', refs(pedida).join(', '));
const cumprimento = cheia.consultar('Bom dia');
ok(cumprimento.versiculos.length === 0, 'cumprimento nao vira versiculo',
   refs(cumprimento).join(', '));

console.log('\n== 7. referencia errada nao derruba o aplicativo ==');
const torta = carregar({
  perdao: 'Joao 99:1',
  medo: 'Livro Que Nao Existe 1:1',
  paz: ['Filipenses 4:7', 'Salmos 999:1']
});
const ruins = torta.conferirAssuntos();
ok(ruins.length === 3, 'o conferidor aponta as tres linhas erradas', ruins.join(' | '));
ok(/perdao/.test(ruins.join(' ')) && /99/.test(ruins.join(' ')), 'e diz qual assunto e qual referencia');
const tp = torta.consultar('um versículo sobre perdao');
ok(tp.versiculos.length === 1 && tp.daTabela === 0, 'perdao com referencia torta cai na busca',
   refs(tp).join(', '));
const tz = refs(torta.consultar('um versículo sobre paz'));
ok(tz[0] === 'Filipenses 4:7', 'a referencia boa da linha ainda vale', tz.join(', '));

console.log('\n== 8. referencia digitada ainda ganha de tudo ==');
ok(refs(cheia.consultar('Marcos 3:29'))[0] === 'Marcos 3:29',
   'pedir a referencia traz a referencia, tabela ou nao');

console.log(falhas ? '\n' + falhas + ' FALHA(S)\n' : '\nTodos passaram.\n');
process.exit(falhas ? 1 : 0);
