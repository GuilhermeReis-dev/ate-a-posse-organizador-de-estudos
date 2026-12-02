// Service worker do app: deixa o app funcionar sem internet.
// Para forçar uma atualização do que está guardado, troque o número da versão abaixo.
const CACHE = 'ciclo-v6';

// O que é guardado já na instalação.
const BASICOS = [
  './',
  './index.html',
  './sobre.html',
  './privacidade.html',
  './manifest.webmanifest',
  './icone.png',
  './icone-192.png',
  './icone-512.png',
  './icone-maskable-512.png',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(BASICOS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  // Apaga os caches de versões antigas e assume o controle das abas abertas.
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

// Páginas avulsas (fora do app): cada uma é guardada com a própria chave.
const PAGINAS_AVULSAS = ['/sobre.html', '/privacidade.html'];

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  // Só pedidos GET.
  if (pedido.method !== 'GET') return;
  // Só do mesmo domínio: Firebase, Google e outros nunca passam por aqui.
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;

  // Páginas: tenta a internet primeiro; sem internet, usa a versão guardada.
  if (pedido.mode === 'navigate') {
    const avulsa = PAGINAS_AVULSAS.find((p) => url.pathname.endsWith(p));

    if (avulsa) {
      // sobre.html e privacidade.html: guardadas com a própria chave (nunca em index.html).
      const chave = '.' + avulsa;
      evento.respondWith(
        fetch(pedido)
          .then((resposta) => {
            if (resposta && resposta.ok) {
              const copia = resposta.clone();
              caches.open(CACHE).then((cache) => cache.put(chave, copia));
            }
            return resposta;
          })
          // Sem internet: a própria página, se guardada; senão, o app.
          .catch(() =>
            caches
              .match(chave)
              .then((guardado) => guardado || caches.match('./index.html'))
              .then((guardado) => guardado || caches.match('./')),
          ),
      );
      return;
    }

    // A página do app: só ela grava em index.html, e só se a resposta estiver ok.
    evento.respondWith(
      fetch(pedido)
        .then((resposta) => {
          if (resposta && resposta.ok) {
            const copia = resposta.clone();
            caches.open(CACHE).then((cache) => cache.put('./index.html', copia));
          }
          return resposta;
        })
        .catch(() => caches.match('./index.html').then((guardado) => guardado || caches.match('./'))),
    );
    return;
  }

  // Demais arquivos (js, css, imagens com hash): usa o guardado; se não tiver, busca e guarda.
  evento.respondWith(
    caches.match(pedido).then(
      (guardado) =>
        guardado ||
        fetch(pedido).then((resposta) => {
          if (resposta && resposta.ok) {
            const copia = resposta.clone();
            caches.open(CACHE).then((cache) => cache.put(pedido, copia));
          }
          return resposta;
        }),
    ),
  );
});
