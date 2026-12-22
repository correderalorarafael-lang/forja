// Movimiento de la app: entrada escalonada, barras, gráficas y cifras que parten del valor anterior.
// Solo transform, opacity y clip-path. Con «Reducir movimiento» no hace nada.
const Motion = (() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)'), EASE = 'cubic-bezier(.22,.8,.24,1)';
  const off = () => still.matches || document.hidden || !Element.prototype.animate;
  const play = (el, frames, ms, delay = 0) => el.animate(frames, { duration:ms, delay, easing:EASE, fill:'backwards' });
  let page = '', pending = false, seen = new Map();

  // Bloques visibles de la pantalla; las rejillas de cifras cuentan pieza a pieza.
  function blocks(root) {
    while (root.childElementCount===1) root = root.firstElementChild;
    return [...root.children].flatMap(x => x.matches('.w-kpis,.w-quick,.w-grid-cards') ? [...x.children] : [x])
      .filter(x => { const r = x.getBoundingClientRect(); return r.height && r.top<innerHeight; }).slice(0,12);
  }
  function enter(root) {
    pending = false; if (!root || off()) return;
    blocks(root).forEach((x,i) => play(x, [{ opacity:0, transform:'translateY(12px)' },{ opacity:1, transform:'none' }], 320, Math.min(i,7)*32));
  }
  function slide(el, dir) { if (el && !off()) play(el, [{ opacity:.2, transform:`translateX(${dir>0?28:-28}px)` },{ opacity:1, transform:'none' }], 260); }

  function count(el, from) {
    const node = [...el.childNodes].find(n => n.nodeType===3 && /\d/.test(n.data)); if (!node) return;
    const text = node.data, m = text.match(/\d[\d.]*(,\d+)?/), to = num(m[0]), dec = m[1] ? m[1].length-1 : 0;
    if (from===to) return;
    const t0 = performance.now(), fmt = v => v.toLocaleString('es-ES',{ minimumFractionDigits:dec, maximumFractionDigits:dec, useGrouping:m[0].includes('.') });
    let shown = text;
    const end = () => { if (node.data===shown) node.data = text; };
    const step = t => { if (!node.isConnected || node.data!==shown) return; const p = Math.min(1,Math.max(0,(t-t0)/650)); if (p===1) return end();
      node.data = shown = text.replace(m[0], fmt(from+(to-from)*(1-(1-p)**3))); requestAnimationFrame(step); };
    step(t0); setTimeout(end,900); // por si la pestaña se oculta a medias
  }
  const num = s => +s.replace(/\./g,'').replace(',','.');

  // Tras pintar: anima solo lo que ha cambiado respecto a lo último que se vio en esta pantalla.
  function paint(root, name) {
    if (!root) return;
    if (name!==page) { page = name; seen = new Map(); }
    const quiet = off(), each = (sel, value, run) => root.querySelectorAll(sel).forEach((el,i) => {
      const k = sel+i, now = value(el), was = seen.get(k); seen.set(k,now); if (!quiet && now!==was) run(el,was,now); });
    each('.nu-bar i,.bar i,.wk-bar i,.pbar i,.w-funnel i', el => parseFloat(el.style.width)||0, (el,was=0,now) => { if (now) { el.style.transformOrigin = 'left'; play(el,[{ transform:`scaleX(${was/now})` },{ transform:'none' }],600); } });
    each('.nu-ring .on', el => el.getAttribute('stroke-dasharray'), (el,was,now) => play(el,[{ strokeDasharray:was||'0 '+now.split(' ')[1] },{ strokeDasharray:now }],700));
    each('.w-area', el => el.dataset.plot+el.querySelector('svg path')?.getAttribute('d'), el => { const s = el.querySelector('svg'), dot = el.querySelector('.w-dot');
      if (s) play(s,[{ clipPath:'inset(-5% 100% -5% 0)' },{ clipPath:'inset(-5% 0 -5% 0)' }],750); if (dot) play(dot,[{ opacity:0 },{ opacity:1 }],200,600); });
    each('.w-kpi b,.nu-ring b,.nu-ring strong', el => { const m = el.textContent.match(/\d[\d.]*(,\d+)?/); return m ? num(m[0]) : null; }, (el,was,now) => { if (now!==null) count(el,was||0); });
  }

  // La marca de la pestaña activa se desliza desde la anterior.
  let tab = null;
  function nav(on) {
    if (!on) { tab = null; return; }
    const x = on.getBoundingClientRect(), mid = x.left+x.width/2;
    if (tab!==null && Math.abs(tab-mid)>2 && !off()) try { on.animate([{ transform:`translateX(${tab-mid}px)` },{ transform:'none' }],{ duration:280, easing:EASE, pseudoElement:'::before' }); } catch {}
    tab = mid;
  }
  const bubble = el => { if (el && !off()) play(el,[{ opacity:0, transform:'translateY(10px) scale(.97)' },{ opacity:1, transform:'none' }],240); };
  return { enter, slide, paint, nav, bubble, arm:() => { pending = true; }, get pending() { return pending; } };
})();
