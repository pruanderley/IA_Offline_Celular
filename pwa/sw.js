/* Service worker do IA Off Celular no navegador.

   O QUE ELE FAZ, E O QUE NAO FAZ

   Ele guarda a casca do app -- a pagina, a ponte, o wllama, o PDF.js --
   para abrir sem internet e instalar como aplicativo. So isso.

   Ele NAO guarda os modelos. Quem cuida deles e o cacheManager do proprio
   wllama, que ja trabalha em pedacos e sabe retomar. Um .gguf de 1 GB
   passando por aqui encheria o cache da casca e ainda duplicaria o que o
   wllama guarda do outro lado.

   E ele NAO injeta os cabecalhos COOP/COEP. Existe uma tecnica conhecida
   para isso, o coi-serviceworker, necessaria quando a pagina e servida de
   um lugar que nao pode mandar cabecalho -- o GitHub Pages, por exemplo.
   Aqui quem serve e o servidor.py ao lado, que manda os de verdade. Fazer
   as duas coisas seria uma gambiarra em cima de algo que ja funciona. */

const CACHE = 'iaoff-web-v2';

/* O wasm do wllama tem 9,7 MB. Ele entra no cache sob demanda, na primeira
   vez que for buscado, e nao no install: travar a instalacao do app em dez
   megabytes faria a primeira abertura parecer quebrada. */
const CASCA = [
  './',
  './index.html',
  './ponte.js',
  './manifest.json',
  './icones/icone-192.png',
  './icones/icone-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(CASCA).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;

  let url;
  try{ url = new URL(req.url); }catch(_){ return; }

  // Outra origem: o Hugging Face e quem mais aparece aqui, e os modelos
  // nao passam por este cache de proposito.
  if(url.origin !== self.location.origin) return;

  // A pagina: rede primeiro, cache como rede de seguranca. Sem isto,
  // trocar o index.html exigiria limpar o cache a mao.
  if(req.mode === 'navigate'){
    e.respondWith(
      fetch(req).then(res => {
        if(res && res.ok){
          const copia = res.clone();
          caches.open(CACHE).then(c => c.put(req, copia)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(req).then(h => h || caches.match('./index.html')))
    );
    return;
  }

  /* CODIGO DO APP: rede primeiro.
     Esta parte comecou errada, e custou uma sessao de depuracao: com cache
     primeiro, trocar o ponte.js nao surtia efeito nenhum -- o navegador
     continuava rodando a versao antiga e o erro corrigido continuava
     aparecendo. Para quem desenvolve, isso e veneno: parece que a correcao
     nao funcionou, quando ela nem chegou a rodar.
     O .wasm fica de fora porque tem 9,7 MB e nao muda; esse sim vale
     servir do cache e atualizar por tras. */
  const codigoDoApp = /\.(html|js|mjs|json)$/i.test(url.pathname) || url.pathname.endsWith('/');

  if(codigoDoApp){
    e.respondWith(
      fetch(req).then(res => {
        if(res && res.ok){
          const copia = res.clone();
          caches.open(CACHE).then(c => c.put(req, copia)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  // O resto (o wasm, os icones): cache primeiro, atualizando por tras.
  e.respondWith(
    caches.match(req).then(hit => {
      const rede = fetch(req).then(res => {
        if(res && res.ok){
          const copia = res.clone();
          caches.open(CACHE).then(c => c.put(req, copia)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
      return hit || rede;
    })
  );
});
