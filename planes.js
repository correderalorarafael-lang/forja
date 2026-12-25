/* Planes gratis y Pro. Aquí solo se enseña: quién tiene Pro lo decide el servidor (forja-push/src/planes.js).
   Sin Pro, la app no enseña nada de Pro: la única puerta es «Mejorar suscripción». */
const Planes = (() => {
  const KEY = 'forja-plan', DAY = 864e5;
  let mine = null; try { mine = JSON.parse(localStorage.getItem(KEY)); } catch {}
  const fits = () => acct && mine?.de === acct.email ? mine : null;
  // Lo que no se sepa seguro que es Pro, se enseña como gratis.
  const isPro = () => { const p = fits(); return !!p?.pro && !(p.hasta && p.hasta < Date.now()); };
  const PRECIO = { mes: 3.99, anio: 39.90 }; // provisionales: se cambian solo aquí
  const keep = d => { mine = { pro: !!d.pro, plan: d.plan, motivo: d.motivo, hasta: d.hasta, de: acct.email, t: Date.now() }; try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch {} };
  async function refresh(max = DAY / 2) {
    if (!acct || Date.now() - (fits()?.t || 0) < max) return;
    try { const r = await accountFetch('/plan', { headers: { Authorization: 'Bearer ' + acct.token } }); if (r.ok) { const antes = isPro(); keep(await r.json()); if (V.p === 'planes' || antes !== isPro()) render(); } } catch {}
  }

  // Pide algo de Pro al servidor. Si no puede ser, dice por qué: 'cuenta', 'red', 'gratis', 'aviso' o 'fallo'.
  const WHY = { cuenta: 'Inicia sesión para usarlo.', red: 'Necesitas internet para esto.', gratis: 'Es parte de Harder Flame Pro.', fallo: 'No se ha podido calcular. Prueba otra vez.' };
  async function pide(path, body) {
    const no = (why, text) => ({ ok: false, why, text: text || WHY[why] });
    if (!acct) return no('cuenta'); if (!navigator.onLine) return no('red');
    let r; try { r = await accountFetch(path, body === undefined ? { headers: { Authorization: 'Bearer ' + acct.token } } : { method: 'POST', headers: { Authorization: 'Bearer ' + acct.token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { return no('red'); }
    const d = await r.json().catch(() => null);
    if (r.ok && d) return { ok: true, d };
    if (r.status === 409 && d?.usada) return { ...no('usada', d.error), d };
    if (r.status === 402) { keep({ pro: false, plan: 'gratis' }); return no('gratis'); }
    return r.status === 401 ? no('cuenta') : r.status === 422 || r.status === 429 ? no('aviso', d?.error) : no('fallo');
  }
  const level = () => ({ new: 1, some: 2, pro: 3 }[S.profile.level] || 2);

  // --- cambio inteligente de ejercicio ---
  const LABEL = { barra: 'Barra', mancuernas: 'Mancuernas', banco: 'Banco', rack: 'Soporte de barra', polea: 'Polea', multipower: 'Multipower', maquina: 'Máquina', 'barra-fija': 'Barra fija', paralelas: 'Paralelas', banda: 'Goma', cajon: 'Cajón', rueda: 'Rueda' };
  const GEAR = { 'Mancuernas': ['mancuernas'], 'Barra': ['barra'], 'Polea': ['polea'], 'Máquinas': ['maquina', 'multipower'], 'Bandas elásticas': ['banda'] };
  const libId = id => { const e = ex(id), k = /^b\d+$/.test(id) ? id : e?.imageId; return /^b\d+$/.test(k || '') ? k : null; };
  const HURT = { knee: 'Rodilla', back: 'Espalda baja', shoulder: 'Hombro' };
  let hurt = []; // lo que molesta hoy: solo en memoria, no se guarda ni se sincroniza
  let swap = null; // { of, i, ask, sin, list, material, state: 'wait' | 'ok' | 'off' }
  // i: posición en el entreno. question: lo que se pregunta sobre el material. mount: función que vuelve a pintar donde se esté viendo.
  function open(i, question, mount) {
    const exId = S.active.items[i].exId, of = libId(exId);
    if (swap?.exId === exId && swap.entry === S.active.id && swap.i === i && swap.state === 'ok' && swap.hurt === hurt.join()) return Object.assign(swap, { question, mount });
    swap = of && acct && navigator.onLine && isPro() ? { of, exId, i, entry: S.active.id, question, mount, sin: [], state: 'wait' } : null;
    if (swap) ask();
  }
  async function ask() {
    const me = swap, n = me.n = (me.n || 0) + 1; me.state = 'wait'; me.hurt = hurt.join();
    const items = S.active?.items || [], it = items[me.i], noGear = (gymNow()?.excluded || []).flatMap(g => GEAR[g] || []);
    const used = [...new Set(S.workouts.slice(0, 60).flatMap(w => w.items.map(x => x.exId)))].map(libId).filter(Boolean).slice(0, 200);
    try {
      const r = await accountFetch('/pro/cambio', { method: 'POST', headers: { Authorization: 'Bearer ' + acct.token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ex: me.of, sin: [...new Set([...me.sin, ...noGear])], sesion: items.map(x => libId(x.exId)).filter(Boolean).slice(0, 40), usados: used,
          nivel: level(), reps: parseInt(it?.target) || 10, molesta: hurt }) });
      if (me !== swap || n !== me.n) return;
      if (r.status === 402) keep({ pro: false, plan: 'gratis' });
      if (!r.ok) throw 0;
      const d = await r.json(); if (me !== swap || n !== me.n) return;
      Object.assign(me, { state: 'ok', material: d.material, list: d.list.filter(x => ex(x.id)) });
    } catch { if (me !== swap || n !== me.n) return; me.state = 'off'; }
    me.mount();
  }
  function sheet() { if (picker !== 'replace') return; const top = document.querySelector('#pickScroll')?.scrollTop, all = document.querySelector('.pick-all')?.open; renderSheet(); if (all) document.querySelector('.pick-all').open = true; const s = document.querySelector('#pickScroll'); if (s) s.scrollTop = top || 0; }
  const active = () => !!swap && swap.state !== 'off';
  const picked = () => active() && swap.list ? swap.list.map(x => x.id) : [];
  // Lo que se ve encima de la lista de siempre. Sin Pro, sin cuenta o sin conexión no aparece y manda la lista.
  function panel(inMenu) {
    if (!active()) return '';
    const free = (swap.material || []).filter(m => m !== 'maquina' || swap.question !== 'busy'); // hay muchas máquinas: que una esté ocupada no quita las demás
    const busy = free.length ? `<div class="pl-busy"><b>${swap.question === 'cant' ? '¿Qué no puedes usar?' : '¿Qué está ocupado?'}</b><div>${free.map(m => `<button data-a="plBusy" data-m="${m}" aria-pressed="${swap.sin.includes(m)}">${LABEL[m]}</button>`).join('')}</div></div>` : '';
    const sore = `<div class="pl-busy"><b>¿Te molesta algo?</b><div>${Object.entries(HURT).map(([z, n]) => `<button data-a="plHurt" data-z="${z}" aria-pressed="${hurt.includes(z)}">${n}</button>`).join('')}</div></div>`;
    const body = !swap.list ? '<p class="muted" role="status">Buscando lo que mejor encaja…</p>'
      : swap.list.length ? swap.list.map((x, i) => { const e = ex(x.id); return `<button class="pl-alt${i ? '' : ' best'}" ${inMenu ? `data-mi="gSwap" data-i="${swap.i}"` : 'data-a="pickEx"'} data-id="${e.id}">${thumb(e)}<span><b>${esc(e.name)}</b><small>${esc(x.por)}</small><small>${esc(x.cambia)}</small></span></button>`; }).join('')
      : '<p class="muted">No hay ninguno que lo sustituya bien con lo que has marcado. Elige uno de la lista o déjalo para el final.</p>';
    return `<section class="pl-swap" aria-busy="${swap.state === 'wait'}">${busy}${sore}<h3 class="pick-heading">Lo que mejor encaja</h3>${body}<p class="muted">Solo cambia el entreno de hoy. Lo que te molesta no se guarda.</p></section>`;
  }
  // --- «Mejorar suscripción» (gratis) y «Tu suscripción» (Pro) ---
  const eur = n => n.toFixed(2).replace('.', ',') + ' €';
  const pic = n => { const e = LIB.find(x => x.name === n); return e ? thumb(e) : ''; };
  function status() {
    const p = fits();
    if (p.motivo === 'pruebas') return ['Tienes Pro', 'Periodo de pruebas: no se cobra nada y no hay ningún cobro que cancelar. Avisaremos con 30 días antes de cualquier cambio.'];
    const day = new Date(p.hasta).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
    return [p.motivo === 'prueba' ? 'Estás probando Pro' : 'Tienes Pro', { prueba: `Tu prueba termina el ${day}.`, activa: `Activo hasta el ${day}.`, impago: `No se pudo cobrar. Revisa tu tarjeta antes del ${day}.`, cancelada: `No se renovará. Lo tienes hasta el ${day}.` }[p.motivo] || ''];
  }
  const go = (p, icon, t) => `<button data-a="goSub" data-p="${p}">${uiIcon(icon)}<span>${t}</span>${uiIcon('chevron')}</button>`;
  function mine_() {
    const [title, text] = status();
    return ['Tu suscripción', `<div class="su-mine">
      <h2>${title}</h2><p>${text}</p>
      <nav>${go('medida', 'target', 'Rutina a medida')}${S.routines.length ? go('repaso', 'list', 'Repasar mis rutinas') : ''}${go('semana', 'calendar', 'Menú de la semana')}${go('comer', 'target', 'Cómo estás comiendo')}${go('informe', 'up', 'Tu informe')}</nav>
      <p class="su-small">La guía de peso, el cambio inteligente y los ajustes por tiempo o material salen solos mientras entrenas.</p>
      <a href="condiciones.html">Condiciones de uso</a></div>`];
  }
  const demo = '<span class="su-demo">Ejemplo</span>';
  const points = l => `<ul class="su-points">${l.map(t => `<li>${t}</li>`).join('')}</ul>`;
  function sales() {
    const hero = `<section class="su-hero"><p class="su-brand">HARDER FLAME <b>PRO</b></p>
      <h2>Deja de limitarte. Saca más partido a cada entrenamiento.</h2>
      <p>Entrena con un plan mejor, progresa con inteligencia, organiza tu alimentación y descubre todo lo que eres capaz de conseguir.</p>
      <button class="su-cta" data-a="suBuy">Desbloquear PRO</button><small>${eur(PRECIO.mes)} al mes o ${eur(PRECIO.anio)} al año</small>
      <div class="su-phone" aria-hidden="true">${demo}<div class="su-ex">${pic('Press de banca (barra)')}<span><b>Press de banca</b><small>Última vez: 60 kg × 10, 10, 10</small></span></div>
        <div class="su-tip">${uiIcon('up')}<span><small>Hoy te toca subir</small><b>62,5 kg × 8</b></span></div>
        ${[1, 2, 3].map(n => `<div class="su-set"><i>${n}</i><em>62,5 kg</em><em>8 reps</em><u></u></div>`).join('')}</div></section>`;
    const train = `<section class="su-sec su-rev"><p class="su-num">01</p><h3>Entrena mejor</h3><p>El peso de cada serie sale de tu historial. Y si el gimnasio está lleno o vas con prisa, el entreno se adapta.</p>
      <figure class="su-shot" aria-label="Ejemplo de cambio de ejercicio">${demo}<figcaption>Máquina ocupada</figcaption>
        <div class="su-row">${pic('Press de banca (barra)')}<span><s>Press de banca (barra)</s></span></div>
        <div class="su-row su-best">${pic('Press de banca (mancuernas)')}<span><b>Press de banca (mancuernas)</b><small>Mismo músculo y mismo tipo de empuje</small></span></div></figure>
      ${points(['Guía de peso y repeticiones', 'Cambio inteligente de ejercicio', 'Se adapta al material y al tiempo que tienes', 'Rutinas a medida y repaso de las tuyas'])}</section>`;
    const meals = [['desayuno', 'Desayuno', 'Avena 60 g · leche 250 ml · plátano'], ['comida', 'Comida', 'Arroz 90 g · pollo 160 g · verdura'], ['cena', 'Cena', 'Patata 250 g · merluza 180 g']];
    const food = `<section class="su-sec su-dark su-rev"><p class="su-num">02</p><h3>Come mejor</h3><p>Tu semana de comidas hecha con tus calorías, con las cantidades puestas y la compra ya sumada.</p>
      <figure class="su-shot" aria-label="Ejemplo de menú semanal">${demo}<div class="su-days">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d, i) => `<span class="${i ? '' : 'on'}">${d}</span>`).join('')}</div>
        ${meals.map(([img, t, d]) => `<div class="su-meal"><img src="img/comida/${img}.webp" alt="" loading="lazy"><span><b>${t}</b><small>${d}</small></span></div>`).join('')}
        <div class="su-macros"><span><b>2.300</b>kcal</span><span><b>150 g</b>proteína</span><span><b>260 g</b>hidratos</span><span><b>70 g</b>grasa</span></div></figure>
      ${points(['Menús semanales con cantidades y macros', 'Cambia el plato o el día que no te apetezca', 'Lista de la compra automática', 'Cómo estás comiendo de verdad, con tus medias'])}</section>`;
    const bars = [38, 44, 41, 52, 58, 55, 66, 74];
    const progress = `<section class="su-sec su-rev"><p class="su-num">03</p><h3>Conoce tu progreso</h3><p>Un informe que te dice qué está subiendo, qué puede haberse parado y con qué datos lo dice.</p>
      <figure class="su-shot" aria-label="Ejemplo de informe">${demo}<figcaption>Series por semana</figcaption>
        <div class="su-bars">${bars.map((h, i) => `<i style="--h:${h}%;--i:${i}"></i>`).join('')}</div>
        <figcaption>Press de banca, mejor marca estimada</figcaption>
        <svg viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M4 62 L46 55 L88 57 L130 42 L172 36 L214 37 L256 22 L296 8"/></svg>
        ${[['Pecho', 86], ['Espalda', 72], ['Pierna', 41]].map(([m, v]) => `<div class="su-mus"><span>${m}</span><i style="--w:${v}%"></i></div>`).join('')}
        <p class="su-alert">${uiIcon('info')} El press militar lleva 4 semanas sin subir.</p></figure>
      ${points(['Evolución por ejercicio, comparada con antes', 'Qué músculos trabajas más', 'Posibles estancamientos, con sus días', 'Y además de tus récords, que siempre son tuyos'])}</section>`;
    const price = `<section class="su-price" id="suPrice"><h3>Elige cómo pagarlo</h3>
      <div class="su-plans" role="radiogroup" aria-label="Plan">
        <button role="radio" aria-checked="true" data-a="suPlan"><span><b>Anual</b><small>Pagas ${Math.round(PRECIO.anio / PRECIO.mes)} meses en vez de 12.</small></span><strong>${eur(PRECIO.anio)}</strong></button>
        <button role="radio" aria-checked="false" data-a="suPlan"><span><b>Mensual</b><small>Sin permanencia.</small></span><strong>${eur(PRECIO.mes)}</strong></button></div>
      <button class="su-cta" disabled>Pagos disponibles próximamente</button>
      <p class="su-small">Todavía no se puede contratar y no se te cobrará nada.</p>
      <p class="su-small">Cuando se pueda: se renovará cada mes o cada año, podrás cancelar cuando quieras y seguirás con Pro hasta el final de lo pagado. La suscripción irá unida a tu cuenta, así que la recuperas al iniciar sesión en cualquier móvil.</p>
      <a href="condiciones.html">Condiciones</a></section>
      <section class="su-vs su-rev"><div><h4>Free</h4><p>Una aplicación completa para entrenar y controlar tu alimentación.</p></div><div class="su-vs-pro"><h4>Pro</h4><p>Herramientas avanzadas para optimizar el entrenamiento, organizar la nutrición y analizar el progreso.</p></div></section>`;
    setTimeout(reveal);
    return ['Mejorar suscripción', `<div class="su">${hero}${train}${food}${progress}${price}</div>`];
  }
  // Cada bloque entra al llegar a él. Sin IntersectionObserver o con «reducir movimiento», se ve sin más.
  function reveal() {
    const l = document.querySelectorAll('.su-rev'); if (!window.IntersectionObserver || calm.matches) return;
    const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.remove('wait'); o.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
    l.forEach(x => { x.classList.add('wait'); o.observe(x); });
  }
  function page() { refresh(6e4); return isPro() ? mine_() : sales(); }
  // La fila del perfil y de Ajustes.
  const entry = () => isPro() ? `<button class="pref-row pref-link su-entry-on" data-a="goSub" data-p="planes"><b>Tu suscripción</b><small>Pro ›</small></button>`
    : `<button class="su-entry" data-a="goSub" data-p="planes"><span><b>Mejorar suscripción</b><small>Descubre Harder Flame Pro</small></span>${uiIcon('chevron')}</button>`;
  const actions = {
    plHurt: d => { if (!swap || !HURT[d.z]) return; hurt = hurt.includes(d.z) ? hurt.filter(z => z !== d.z) : [...hurt, d.z]; ask(); swap.mount(); document.querySelector(`.pl-busy [data-z="${d.z}"]`)?.focus({ preventScroll: true }); },
    plBusy: d => { if (!swap) return; swap.sin = swap.sin.includes(d.m) ? swap.sin.filter(m => m !== d.m) : [...swap.sin, d.m]; ask(); swap.mount(); document.querySelector(`.pl-busy [data-m="${d.m}"]`)?.focus({ preventScroll: true }); },
    suBuy: () => document.querySelector('#suPrice')?.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' }),
    suPlan: (d, el) => el.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b === el)))
  };
  return { hurt: l => l ? hurt = [...l] : hurt, pide, state: fits, isPro, level, libId, LABEL, page, panel, open, sheet, picked, active, refresh, entry, actions };
})();
