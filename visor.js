// Visor compartido por las fichas y la guía. Conserva la página debajo.
(() => {
  const style = document.createElement('style');
  style.textContent = `
    html:has(#photoViewer[open]){overflow:hidden;overscroll-behavior:none}
    #photoViewer{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;
      margin:0;padding:0;border:0;background:transparent;overflow:hidden;overscroll-behavior:contain}
    #photoViewer[open]{display:grid;place-items:center}
    #photoViewer::backdrop{background:rgba(8,15,32,.90)}
    #photoViewer :is(img,video):not([hidden]){display:block;width:min(92vw,calc(100vh - 128px),940px);
      width:min(92vw,calc(100dvh - 128px - env(safe-area-inset-top) - env(safe-area-inset-bottom)),940px);
      aspect-ratio:1;object-fit:contain;background:white;border-radius:12px}
    #photoViewer button{position:absolute;top:calc(10px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right));
      display:grid;place-items:center;width:46px;height:46px;padding:0;border:0;border-radius:50%;
      background:#ffffff22;color:white;cursor:pointer}
  `;
  document.head.append(style);
  const viewer = document.createElement('dialog');
  viewer.id = 'photoViewer';
  viewer.setAttribute('aria-label', 'Imagen ampliada del ejercicio');
  viewer.innerHTML = `<button type="button" aria-label="Cerrar imagen" autofocus>
    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l14 14M19 5 5 19"/></svg>
    </button><img alt=""><video hidden controls muted playsinline loop></video>`;
  document.body.append(viewer);
  const photo = viewer.querySelector('img');
  const video = viewer.querySelector('video');
  function show(link) {
    const clip = link.hasAttribute('data-video');
    photo.hidden = clip;
    video.hidden = !clip;
    if (clip) {
      video.onerror = () => {
        if (!viewer.open) return;
        video.hidden = true;
        photo.src = link.href.replace(/\.mp4(?:\?.*)?$/, '-0.jpg');
        photo.hidden = false;
      };
      video.src = link.href;
      video.setAttribute('aria-label', link.getAttribute('aria-label'));
      video.play().catch(()=>{});
    } else photo.src = link.href;
    photo.alt = link.querySelector('img')?.alt || link.getAttribute('aria-label') || 'Ejercicio';
    viewer.showModal();
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-photo]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    history.pushState({photo:link.href}, '');
    show(link);
  });
  let closing = false;
  function dismiss() {
    if (closing || !viewer.open) return;
    closing = true;
    history.back();
  }
  viewer.addEventListener('click', event => {
    if (event.target !== photo && event.target !== video) dismiss();
  });
  viewer.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss();
  });
  // Consumir el paso del visor antes de que Harder Flame retroceda otra pantalla.
  window.addEventListener('popstate', event => {
    if (viewer.open) {
      event.stopImmediatePropagation();
      closing = false;
      viewer.close();
      photo.removeAttribute('src');
      video.onerror = null;
      video.pause();
      video.removeAttribute('src');
      video.load();
    } else if (event.state?.photo) {
      event.stopImmediatePropagation();
      const link = [...document.querySelectorAll('a[data-photo]')].find(a => a.href === event.state.photo);
      if (link) show(link);
    }
  }, true);
})();
