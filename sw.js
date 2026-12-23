// La app (HTML/JS) se pide siempre a internet y solo se usa la copia guardada sin conexión;
// las fotos de ejercicios se sirven desde la copia (no cambian). Cambia C en cada versión.
const C = 'forja-v103-fotos-pro';
const SHELL = ['./', 'index.html', 'ejercicios.js', 'motion.js', 'panel.js', 'citas.js', 'entrenadores.js', 'manifest.json', 'equivalencias.webp', 'brasa.svg', 'brasa-dark.svg', 'icon.svg', 'icon-512.png', 'icon-192.png', 'apple-touch-icon.png'];
SHELL.push('guia.html', 'visor.js', 'recetas.js', 'alimentos.js', 'nutricion.js', 'semana.js', 'plan.js', 'bienvenida.js', 'privacidad.html');
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Aviso enviado por el servidor forja-push al acabar el descanso (llega aunque el móvil esté bloqueado).
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'Forja', { body: d.body || '¡Descanso terminado! Vuelve a tu entrenamiento.',
    icon: 'icon-192.png', badge: 'icon-192.png', tag: 'descanso', renotify: true, vibrate: [200, 100, 200, 100, 200] }));
});
// Tocar la notificación de fin de descanso: vuelve a Forja (o la abre).
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs[0] ? cs[0].focus() : clients.openWindow('./')));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Guarda las dependencias de reconocimiento de texto cuando se usan.
  if (e.request.method === 'GET' && url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok) { const c = res.clone(); caches.open(C).then(k => k.put(e.request, c)); } return res; })));
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Cada repetición es corta. Guardamos el vídeo completo al abrirlo y
  // atendemos las peticiones parciales de Safari y Chrome desde esa copia.
  if (/\/img\/azul\/b\d+\.mp4$/.test(url.pathname)) {
    e.respondWith(exerciseVideo(e.request));
    return;
  }
  const keep = res => { if (res.ok) { const copy = res.clone(); caches.open(C).then(c => c.put(e.request, copy)); } return res; };
  if (url.pathname.includes('/img/')) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(keep)));
  } else {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(keep)
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./'))));
  }
});

async function exerciseVideo(request) {
  const cache = await caches.open(C);
  let clip = await cache.match(request.url);
  if (!clip) {
    clip = await fetch(request.url);
    if (clip.status !== 200 || !clip.headers.get('Content-Type')?.startsWith('video/')) return clip;
    try { await cache.put(request.url, clip.clone()); } catch { /* Almacenamiento lleno */ }
  }
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range'));
  if (!range || !(range[1] || range[2])) return clip;
  const blob = await clip.blob();
  const start = range[1] ? Number(range[1]) : Math.max(0, blob.size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(blob.size - 1, Number(range[2])) : blob.size - 1;
  if (start > end) return new Response(null, {status:416, headers:{'Content-Range':'bytes */'+blob.size}});
  return new Response(blob.slice(start,end+1), {status:206, headers:{
    'Accept-Ranges':'bytes', 'Content-Type':blob.type, 'Content-Length':String(end-start+1),
    'Content-Range':`bytes ${start}-${end}/${blob.size}`
  }});
}
