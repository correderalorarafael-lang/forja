/* Lo que Pro calcula en el servidor (forja-push/src/planes.js): cuándo subir peso, adaptar el entreno de hoy, informes y rutinas a medida.
   Aquí solo se pide y se enseña. Sin Pro, sin cuenta o sin internet, siempre queda el camino de hacerlo a mano. */
const Pro = (() => {
  const DAY = 864e5, day = (t, o = { day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString('es', o), plural = (n, a, b) => `${fmt(n)} ${n === 1 ? a : b}`;
  const lib = id => Planes.libId(id) || id;

  /* ---------- Guía de pesos: se pide al sincronizar y se guarda, para que en el gimnasio funcione sin internet ---------- */
  const KEY = 'forja-guia', key = (id, target) => id + '|' + String(target ?? '');
  let saved = null, busy = false; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
  const wanted = () => {
    const m = new Map(), add = (id, target, n) => { const k = key(id, target); if (id && n > 0 && n < 50 && m.size < 200 && !m.has(k)) m.set(k, { ex: id, target: String(target ?? '').slice(0, 20), series: n }); };
    (S.active?.items || []).forEach(it => add(it.exId, it.target, work(it.sets).length));
    S.routines.forEach(r => r.items.forEach(it => add(it.exId, it.reps, +it.sets || 1)));
    S.workouts.slice(0, 12).forEach(w => w.items.forEach(it => add(it.exId, it.target, it.planned || work(it.sets).length)));
    return [...m.values()];
  };
  async function load() {
    if (busy || !acct || !S.workouts.length || !Planes.isPro()) return;
    const items = wanted(), sig = `${S.workouts[0].start}/${S.workouts.length}/` + items.map(x => key(x.ex, x.target) + x.series).join();
    if (saved?.de === acct.email && saved.sig === sig && Date.now() - saved.at < DAY) return;
    busy = true; const r = await Planes.pide('/pro/progresion', { items }); busy = false;
    if (!r.ok) { if (r.why === 'gratis') { saved = null; localStorage.removeItem(KEY); } return; }
    saved = { de: acct.email, sig, at: Date.now(), m: Object.fromEntries(r.d.list.map(x => [key(x.ex, x.target), x])) };
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {}
    if (['resumen', 'entreno'].includes(V.p) && !document.activeElement?.matches('input, textarea') && !menu && !picker) render();
  }
  // Solo vale si se calculó con el último entreno de ese ejercicio.
  function guide(it, t) {
    if (!acct || saved?.de !== acct.email || !Planes.isPro()) return null;
    const g = saved.m?.[key(it.exId, it.target)]; if (!g) return null;
    const last = t ?? S.workouts.find(w => w.items.some(x => x.exId === it.exId && work(x.sets).length))?.start;
    return g.t === last ? g : null;
  }

  /* ---------- Adaptar el entreno de hoy ---------- */
  const fixed = (it, s) => !!(it.ss || s.t || s.kg !== '' || s.reps !== '' || s.rpe);
  const payload = () => S.active.items.map(it => ({ ex: lib(it.exId), target: String(it.target ?? '').slice(0, 20), rest: Number(it.rest ?? S.rest) || 0, sets: it.sets.map(s => ({ h: !!s.done, f: fixed(it, s) })) }));
  const pending = items => items.reduce((n, it) => n + it.sets.filter(s => !s.done).length, 0);
  // Sin Pro o sin conexión: el camino a mano, sin avisos que interrumpan.
  const current = () => nextUp()?.i ?? 0;
  const swapByHand = () => { if (S.active) busca.open('Sin material', current(), 'cant'); };
  async function oneLess() {
    const session = S.active, items = session?.items; if (!items) return;
    const plan = items.map(it => { const last = it.sets.findLastIndex(s => !s.done); return { ...it, sets: it.sets.length > 1 && last >= 0 ? it.sets.filter((s, j) => j !== last) : it.sets }; });
    if (pending(plan) === pending(items)) return toast('No hay nada que se pueda recortar');
    if (await confirmForja('Quitar una serie de cada ejercicio', `Te quedarían ${plural(pending(plan), 'serie', 'series')}. Tu rutina no cambia.`, { accept: 'Aplicar a hoy', icon: 'timer' }) && still(session, items)) apply(session, plan, 'Entreno recortado', {});
  }
  const still = (session, items) => S.active === session && session.items === items && V.p === 'entreno';
  function apply(session, plan, text, extra) {
    const items = session.items, light = session.light; session.items = plan; Object.assign(session, extra); save(); render();
    nuUndo(text, () => { if (S.active !== session) return; session.items = items; if (light) session.light = light; else delete session.light; save(); });
  }
  async function trim(minutes, half) {
    const session = S.active, items = session?.items; if (!items) return;
    const r = !Planes.isPro() ? { ok: false } : await Planes.pide('/pro/adaptar', half ? { items: payload(), mitad: true } : { items: payload(), minutos: minutes });
    if (!still(session, items)) return;
    if (!r.ok) return oneLess();
    if (r.d.quedan.length !== items.length) return;
    const plan = items.map((it, i) => ({ ...it, sets: it.sets.filter((s, j) => r.d.quedan[i].includes(j)) })).filter(it => it.sets.length), left = pending(plan);
    if (!left || left === pending(items)) return toast(left ? 'Tu entreno ya cabe en ese tiempo' : 'No hay nada que se pueda recortar');
    const out = items.filter((it, i) => it.sets.some(s => !s.done) && !it.sets.some((s, j) => !s.done && r.d.quedan[i].includes(j))).map(it => ex(it.exId).name);
    if (await confirmForja(`Quedan ${plural(left, 'serie', 'series')}, unos ${r.d.minutos} min`, `${out.length ? `Hoy no harías: ${out.join(', ')}. ` : 'Haces todos los ejercicios, con menos series. '}${half ? '' : 'Van primero los ejercicios que más trabajan. '}Tu rutina no cambia.`, { accept: 'Aplicar a hoy', icon: 'timer' }) && still(session, items)) apply(session, plan, 'Entreno recortado', half ? { light: true } : {});
  }
  async function noGear() {
    const session = S.active, items = session?.items; if (!items) return;
    const r = !Planes.isPro() ? { ok: false } : await Planes.pide('/pro/adaptar', { items: payload(), que: true });
    if (!still(session, items)) return;
    if (!r.ok) return swapByHand();
    if (!r.d.material.length) return toast('Lo que te queda no necesita material');
    openMenu('¿Qué no tienes hoy?', r.d.material.map(m => mItem('x', Planes.LABEL[m], 'proSin', `data-m="${m}"`)).join(''));
  }
  async function without(m) {
    const session = S.active, items = session?.items; if (!items) return;
    const sin = [...new Set([...(session.sin || []), m])], used = [...new Set(S.workouts.slice(0, 60).flatMap(w => w.items.map(x => x.exId)))].map(Planes.libId).filter(Boolean).slice(0, 200);
    const r = await Planes.pide('/pro/adaptar', { items: payload(), sin, nivel: Planes.level(), usados: used, molesta: Planes.hurt() });
    if (!still(session, items)) return;
    if (!r.ok) return swapByHand();
    const yes = r.d.cambios.filter(c => c.a && ex(c.a)), no = r.d.cambios.filter(c => !c.a).map(c => ex(items[c.i].exId).name);
    if (!yes.length) return toast(no.length ? 'No hay un buen cambio para esos ejercicios. Puedes quitarlos desde el menú ⋮ del ejercicio.' : 'Ya puedes hacerlo todo');
    if (await confirmForja(yes.length === 1 ? 'Cambiar un ejercicio' : `Cambiar ${yes.length} ejercicios`, yes.map(c => `${ex(items[c.i].exId).name} → ${ex(c.a).name}${c.zona ? ` (${c.zona.replace(/\.$/, '').toLowerCase()})` : ''}`).join('. ') + `.${no.length ? ` Sin buen cambio: ${no.join(', ')}.` : ''} Solo cambia hoy.`, { accept: 'Cambiar hoy', icon: 'swap' }) && still(session, items)) {
      const before = structuredClone(items); session.sin = sin;
      yes.sort((a, b) => b.i - a.i).forEach(c => replacePending(c.i, c.a)); save(); render();
      nuUndo('Ejercicios cambiados', () => { if (S.active !== session) return; session.items = before; session.sin = sin.filter(x => x !== m); save(); });
    }
  }

  /* ---------- Pantallas que se piden al servidor ---------- */
  const box = {}; // lo último de cada pantalla, solo en memoria
  const stamp = () => `${acct?.email}/${dataRevision}`;
  function ask(name, path, body) {
    const id = JSON.stringify(body), b = box[name];
    if (b && b.id === id && b.stamp === stamp() && (b.wait || b.r)) return b.wait ? null : b.r;
    const me = box[name] = { id, stamp: stamp(), wait: true };
    (async () => {
      if (acct && navigator.onLine && Planes.state()?.pro !== false) await sync().catch(() => {}); // el informe sale de tu cuenta: primero se sube lo último
      const r = await Planes.pide(path, body); if (box[name] !== me) return;
      Object.assign(me, { wait: false, r, stamp: stamp() }); if (V.p === name) render();
    })();
    return null;
  }
  const waiting = t => `<div class="pr-wait" role="status"><i></i><p>${t}</p></div>`;
  // Cuando no se puede: por qué, y qué tienes igualmente.
  function gate(r, { what, alt, name }) {
    const free = `<button class="btn ghost wide" ${alt[1]}>${alt[0]}</button>`;
    if (r.why === 'gratis') return `<div class="pr-gate"><h2>${what}</h2><p>Es parte de Harder Flame Pro. Lo demás sigue siendo tuyo, sin límite.</p>${free}<button class="gx-text" data-a="goSub" data-p="planes">Ver los planes</button></div>`;
    if (r.why === 'cuenta') return `<div class="pr-gate"><h2>${what}</h2><p>Sale de tus entrenos guardados: necesitas iniciar sesión.</p><button class="btn wide" data-a="goSub" data-p="cuenta">Iniciar sesión</button>${free}</div>`;
    return `<div class="pr-gate"><h2>${r.why === 'red' ? 'Sin internet' : 'No ha salido'}</h2><p>${r.why === 'red' ? 'Esto se calcula en línea. Prueba cuando tengas conexión.' : esc(r.text)}</p><button class="btn wide" data-a="proRetry" data-n="${name}">Probar otra vez</button>${free}</div>`;
  }
  const seg = (list, v, a) => `<div class="wk-seg pr-seg" role="group">${list.map(([k, n]) => `<button data-a="${a}" data-v="${k}" aria-pressed="${k === v}" class="${k === v ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const mark = (id, x) => { const e = ex(id), n = plural(x.reps, /segundos/i.test(e.name) ? 'segundo' : 'vez', /segundos/i.test(e.name) ? 'segundos' : 'veces'); return x.kg > 0 ? `${fmt(x.kg)} kg × ${x.reps}` : n; };
  const delta = (a, b, unit = '') => { const d = Math.round((a - b) * 10) / 10; return !d ? 'igual que antes' : `${fmt(Math.abs(d))}${unit} ${d > 0 ? 'más' : 'menos'} que antes`; };
  const bars = (list, unit) => { const top = Math.max(...list.map(x => Math.max(x.v, x.old ?? 0)), 1); return `<ul class="pr-bars">${list.map(x => `<li><span>${esc(x.n)}</span><b>${fmt(x.v)}${unit}</b><i><em style="width:${x.v / top * 100}%"></em></i>${x.sub ? `<small>${x.sub}</small>` : ''}</li>`).join('')}</ul>`; };

  // Informe
  const SPAN = [[28, '4 semanas'], [84, '3 meses'], [365, 'Un año']], PAST = { 28: 'las 4 semanas anteriores', 84: 'los 3 meses anteriores', 365: 'el año anterior' };
  const hidden = () => { try { return JSON.parse(localStorage.getItem('forja-sin-aviso')) || {}; } catch { return {}; } };
  function stuck(p) {
    const e = ex(p.ex), less = /asistid/i.test(e.name);
    return `<article class="pr-stop"><div>${thumb(e)}<h3>${esc(e.name)}</h3></div>
      <p>Tu mejor marca es <b>${mark(p.ex, p.marca)}</b>${less ? ' de ayuda' : ''}, del ${day(p.marca.t, { day: 'numeric', month: 'long' })}. Desde entonces lo has hecho ${plural(p.veces, 'día', 'días')} en ${Math.round(p.dias / 7)} semanas sin superarla${p.baja ? ', y últimamente con algo menos' : ''}.</p>
      <details><summary>Ver los días</summary><ul>${p.sesiones.map((x, i) => `<li><span>${day(x.t)}${i ? '' : ' · mejor marca'}</span><b>${mark(p.ex, x)}</b></li>`).join('')}</ul></details>
      <div class="pr-two"><button class="btn ghost" data-a="openEx" data-id="${p.ex}">Ver ejercicio</button><button class="btn ghost" data-a="proHide" data-id="${p.ex}" data-t="${p.marca.t}">No avisar</button></div></article>`;
  }
  // Muchos ejercicios parados a la vez, o más de cuatro meses con los mismos: se propone otra rutina, nunca se cambia sola.
  function renew(r) {
    if (!r) return '';
    const why = r.parados ? `${r.parados} de los ${r.de} ejercicios que podemos comparar llevan semanas sin mejorar` : '', long = r.meses ? `llevas más de ${plural(r.meses, 'mes', 'meses')} con casi los mismos ejercicios` : '', t = [why, long].filter(Boolean).join(', y ');
    return `<section class="pr-sec"><h2>Puede ser buen momento para cambiar de rutina</h2><p>${t[0].toUpperCase() + t.slice(1)}. ${generated()?.usada === false ? 'Te hacemos otra con ejercicios distintos; la de ahora no se borra.</p><button class="btn wide" data-a="proRenew">Hacer una rutina nueva</button>' : 'Un entrenador personal puede adaptártela a tu evolución.</p><button class="btn wide" data-a="goSub" data-p="trainers">Ver entrenadores</button>'}</section>`;
  }
  function informe() {
    const span = SPAN.some(x => x[0] === V.dias) ? V.dias : 28, r = ask('informe', '/pro/informe', { dias: span, zona: new Date().getTimezoneOffset() }), title = 'Tu informe', alt = ['Ver mi progreso', 'data-a="goSub" data-p="stats"'];
    if (r && !r.ok) return [title, gate(r, { what: 'Un informe de cómo avanzas', alt, name: 'informe' })];
    const head = seg(SPAN, span, 'proSpan'); if (!r) return [title, head + waiting('Repasando tus entrenos…')];
    const d = r.d, a = d.ahora, b = d.antes;
    if (!a.sets) return [title, `${head}<div class="pr-gate"><h2>Aún no hay entrenos aquí</h2><p>Cuando entrenes, tu informe saldrá solo.</p></div>`];
    const no = hidden(), alerts = d.parados.filter(p => ex(p.ex) && no[p.ex] !== p.marca.t), up = d.suben.filter(x => ex(x.ex)), max = Math.max(...d.semanas.map(s => s.series), 1);
    return [title, `${head}<div class="pr">${renew(d.renovar)}
      <section class="pr-sec pr-top"><h2>${plural(a.dias, 'día', 'días')} de entreno</h2><p>${b ? `${delta(a.dias, b.dias).replace('antes', 'en ' + PAST[span]).replace('igual que en', 'Los mismos que en')}.` : 'Aún no hay un periodo anterior completo con el que comparar.'}</p>
        <dl><div><dt>Por semana</dt><dd>${fmt(d.porSemana)}</dd>${b ? `<small>antes ${fmt(Math.round(b.dias / (span / 7) * 10) / 10)}</small>` : ''}</div><div><dt>Tiempo</dt><dd>${fdur(a.minutos * 6e4)}</dd>${b ? `<small>antes ${fdur(b.minutos * 6e4)}</small>` : ''}</div><div><dt>Series</dt><dd>${fmt(a.sets)}</dd>${b ? `<small>antes ${fmt(b.sets)}</small>` : ''}</div><div><dt>Kilos</dt><dd>${fmtKg(a.kilos)}</dd>${b ? `<small>antes ${fmtKg(b.kilos)}</small>` : ''}</div></dl></section>
      <section class="pr-sec"><h2>${alerts.length ? alerts.length === 1 ? 'Un ejercicio puede estar estancado' : `${alerts.length} ejercicios pueden estar estancados` : 'Ningún ejercicio estancado'}</h2>
        <p>${alerts.length ? 'Lo dicen tus marcas, no sabemos la causa. Un mal día no cuenta.' : d.pocos ? `De ${plural(d.pocos, 'ejercicio', 'ejercicios')} aún hay pocos días para saberlo.` : 'Miramos al menos 4 días y 3 semanas sin mejorar.'}</p>${alerts.map(stuck).join('')}</section>
      <section class="pr-sec"><h2>${up.length ? `${plural(up.length, 'ejercicio mejora', 'ejercicios mejoran')}` : 'Aún sin mejoras que contar'}</h2><p>${up.length ? 'Tu mejor marca de ahora contra la de antes.' : 'Comparamos con lo que hacías antes de este periodo.'}</p>
        ${up.length ? `<div class="pg-exs">${up.slice(0, 8).map(x => `<button data-a="openEx" data-id="${x.ex}">${thumb(ex(x.ex))}<span>${esc(ex(x.ex).name)}<small>${mark(x.ex, x.de)} → ${mark(x.ex, x.a)}</small></span>${x.pct ? `<b class="up">+${fmt(x.pct)} %</b>` : ''}</button>`).join('')}</div>${up.some(x => x.pct) ? '<p class="pr-note">El % es una estimación de tu fuerza con el peso y las veces.</p>' : ''}` : ''}</section>
      ${d.musculos.length ? `<section class="pr-sec"><h2>Lo que más trabajas</h2><p>Series por semana de cada músculo</p>${bars(d.musculos.slice(0, 12).map(m => ({ n: m.m, v: m.series, old: m.antes, sub: m.antes == null ? '' : `antes ${fmt(m.antes)}` })), '')}<p class="pr-note">Si un músculo solo ayuda, cuenta media serie.${d.fuera ? ` No entran ${plural(d.fuera, 'serie', 'series')} de ejercicios creados por ti.` : ''}</p></section>` : ''}
      <section class="pr-sec"><h2>Semana a semana</h2><p>Series de las últimas 12 semanas</p><div class="pg-weeks pr-weeks" role="img" aria-label="Series por semana: ${d.semanas.map(s => s.series).join(', ')}">${d.semanas.map((s, i) => `<span class="${i === 11 ? 'now' : ''}"><b>${s.series || ''}</b><i style="height:calc((100% - 46px) * ${s.series / max})"></i><small>${i === 11 ? 'Esta' : i % 2 ? new Date(s.t + DAY / 2).getUTCDate() + '/' + (new Date(s.t + DAY / 2).getUTCMonth() + 1) : ''}</small></span>`).join('')}</div></section></div>`];
  }

  // Comida
  function comer() {
    const span = V.dias === 84 ? 84 : 28, diet = nuDiet(), g = Nutricion.goalsOf(diet), cfg = S.week?.cfg, meta = { k: g.k || cfg?.kcal || 0, p: g.p || cfg?.p || 0 };
    const r = ask('comer', '/pro/comida', { dias: span, hoy: today(), meta }), title = 'Cómo estás comiendo', alt = ['Volver a mi diario', 'data-tab="nutricion"'];
    if (r && !r.ok) return [title, gate(r, { what: 'Tus semanas de comida, de un vistazo', alt, name: 'comer' })];
    const head = seg(SPAN.slice(0, 2), span, 'proSpan'); if (!r) return [title, head + waiting('Repasando tu diario…')];
    const d = r.d, num = v => fmt(Math.round(v)), w = d.peso;
    const weight = w ? `<section class="pr-sec"><h2>${Math.abs(w.semana) < .1 ? 'Tu peso está estable' : `Tu peso ${w.semana > 0 ? 'sube' : 'baja'} unos ${fmt(Math.abs(w.semana))} kg por semana`}</h2><p>Calculado con ${w.n} pesadas en ${w.dias} días.</p></section>` : '<section class="pr-sec"><h2>Tu peso</h2><p>Con 4 pesadas en dos semanas verás hacia dónde va.</p><button class="btn ghost wide" data-a="goSub" data-p="cuerpo">Apuntar mi peso</button></section>';
    if (!d.media) return [title, `${head}<div class="pr"><section class="pr-sec pr-top"><h2>${d.dias ? `Llevas ${plural(d.dias, 'día completo', 'días completos')}` : 'Aún no hay días completos'}</h2><p>Con 3 días apuntados enteros, sin contar hoy, verás tu media.</p><button class="btn wide" data-tab="nutricion">Ir a mi diario</button></section>${weight}</div>`];
    const top = Math.max(meta.k, ...d.serie.map(x => x.k)), serie = d.serie.slice(-14);
    return [title, `${head}<div class="pr">
      <section class="pr-sec pr-top"><h2>${num(d.media.k)} calorías al día</h2><p>${meta.k ? `Tu objetivo son ${num(meta.k)}. ` : ''}Media de ${d.dias} días completos.</p>
        <dl>${meta.k ? `<div><dt>Cerca del objetivo</dt><dd>${d.cerca} de ${d.dias}</dd><small>días, 10 % arriba o abajo</small></div>` : ''}<div><dt>Proteína</dt><dd>${num(d.media.p)} g</dd>${meta.p ? `<small>${d.prote} de ${d.dias} días llegas</small>` : ''}</div><div><dt>Hidratos</dt><dd>${num(d.media.c)} g</dd></div><div><dt>Grasas</dt><dd>${num(d.media.f)} g</dd></div></dl>
        ${d.medias ? `<p class="pr-note">No contamos ${plural(d.medias, 'día', 'días')} con muy poco apuntado.</p>` : ''}</section>
      <section class="pr-sec"><h2>Día a día</h2><p>Calorías de tus últimos días completos</p><div class="pg-weeks pr-weeks pr-days" style="grid-template-columns:repeat(${serie.length},minmax(0,1fr))" role="img" aria-label="${serie.map(x => `${day(x.d + 'T12:00')}: ${x.k}`).join(', ')}">${serie.map((x, i) => `<span><i style="height:calc((100% - 24px) * ${x.k / top})"></i><small>${serie.length < 8 || i % 2 === (serie.length - 1) % 2 ? +x.d.slice(8) : ''}</small></span>`).join('')}</div></section>
      ${d.antes ? `<section class="pr-sec"><h2>${Math.abs(d.media.k / d.antes.k - 1) < .05 ? 'Comes parecido a antes' : `Comes ${num(Math.abs(d.media.k - d.antes.k))} calorías ${d.media.k > d.antes.k ? 'más' : 'menos'} que antes`}</h2><p>Antes, ${num(d.antes.k)} calorías y ${num(d.antes.p)} g de proteína al día.</p></section>` : ''}
      ${d.finde ? `<section class="pr-sec"><h2>${Math.abs(d.finde / d.laborable - 1) < .05 ? 'Comes parecido toda la semana' : `El fin de semana comes ${d.finde > d.laborable ? 'más' : 'menos'}`}</h2><p>${num(d.laborable)} calorías entre semana y ${num(d.finde)} el fin de semana.</p></section>` : ''}
      ${weight}<p class="pr-note">Son cálculos aproximados con lo que apuntas. No sustituyen a un nutricionista.</p></div>`];
  }

  // Repaso de las rutinas
  function repaso() {
    const f = S.folders.find(x => x.id === V.id) || (V.id ? null : S.folders.find(x => x.on && S.routines.some(r => r.folder === x.id))), list = S.routines.filter(r => r.items.length && (!f || r.folder === f.id)).slice(0, 14), title = 'Repaso de tus rutinas', alt = ['Volver a mis rutinas', 'data-tab="entreno"'];
    if (!list.length) return [title, `<div class="pr-gate"><h2>No hay rutinas que repasar</h2><button class="btn wide" data-tab="entreno">Ir a mis rutinas</button></div>`];
    const r = ask('repaso', '/pro/rutina/repaso', { rutinas: list.map(x => ({ name: x.name.slice(0, 80), items: x.items.map(it => ({ ex: lib(it.exId), sets: Math.min(40, Math.max(1, Math.round(+it.sets) || 1)), rest: Math.min(1800, Number(it.rest ?? S.rest) || 0) })) })) });
    if (r && !r.ok) return [title, gate(r, { what: 'Mira si tu semana está equilibrada', alt, name: 'repaso' })];
    if (!r) return [title, waiting('Repasando tus rutinas…')];
    const d = r.d, zero = d.musculos.filter(m => !m.dias).map(m => m.m.toLowerCase()), and = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l.at(-1) : l[0];
    return [title, `<div class="pr"><section class="pr-sec pr-top"><h2>${zero.length ? zero.length > 3 ? `Hay ${zero.length} músculos sin ejercicio propio` : `Ningún ejercicio va directo a ${and(zero)}` : 'Trabajas todos los músculos grandes'}</h2><p>${f ? `«${esc(f.name)}»` : 'Tus rutinas'}, si haces cada día una vez por semana.${zero.length > 3 ? ` Faltan ${and(zero)}.` : ''}</p></section>
      <section class="pr-sec"><h2>Series por semana</h2><p>Y cuántos días lo trabajas</p>${bars(d.musculos.map(m => ({ n: m.m, v: m.series, sub: m.dias ? plural(m.dias, 'día', 'días') : m.series ? 'solo ayudando' : 'nada' })), '')}<p class="pr-note">Como referencia general, para ganar músculo se suele hablar de unas 10 series por semana. No es una norma.${d.fuera ? ` No entran ${plural(d.fuera, 'serie', 'series')} de ejercicios creados por ti.` : ''}</p></section>
      ${d.repes.length ? `<section class="pr-sec"><h2>Ejercicios muy parecidos el mismo día</h2>${d.repes.map(x => `<p><b>${esc(x.name)}</b>: ${esc(and(x.ex.map(id => ex(id)?.name).filter(Boolean)))}.</p>`).join('')}</section>` : ''}
      <section class="pr-sec"><h2>Lo que dura cada una</h2><ul class="pr-list">${d.dias.map(x => `<li><span>${esc(x.name)}</span><b>unos ${x.minutos} min</b></li>`).join('')}</ul></section></div>`];
  }

  // Rutina a medida
  const GOALS = [['musculo', 'Ganar músculo'], ['fuerte', 'Ganar fuerza'], ['forma', 'Estar en forma']], PRIO = [['', 'Nada en especial'], ['pecho', 'Pecho'], ['espalda', 'Espalda'], ['hombros', 'Hombros'], ['brazos', 'Brazos'], ['piernas', 'Piernas'], ['gluteos', 'Glúteos'], ['abdomen', 'Abdomen']], HURT = [['knee', 'Rodilla'], ['back', 'Espalda'], ['shoulder', 'Hombro']];
  let form = null, made = null, making = false, used = null, usedBy = '';
  // Solo hay una rutina automática por cuenta y lo decide el servidor; aquí solo se pregunta para no enseñar un formulario que no sirve.
  function generated() {
    const t = acct?.token || '';
    if (t !== usedBy) { usedBy = t; used = made = null; }
    if (t && !used) { used = { wait: true }; Planes.pide('/rutina').then(r => { if (t !== usedBy) return; used = r.ok ? r.d : { fail: r.text }; if (V.p === 'medida' || V.p === 'informe') render(); }); }
    return used;
  }
  const START = () => ({ objetivo: 'musculo', dias: 3, division: 'torso', minutos: 60, nivel: Planes.level(), tengo: Object.keys(Planes.LABEL), prioridad: '', molesta: [] });
  const chips = (k, list, many) => `<div class="mb-chips" role="group">${list.map(([v, n]) => { const on = many ? form[k].includes(v) : form[k] === v; return `<button class="chip${on ? ' on' : ''}" aria-pressed="${on}" data-a="proPick" data-k="${k}" data-v="${v}">${n}</button>`; }).join('')}</div>`;
  function medida() {
    form ||= START(); const title = 'Rutina a medida', alt = ['Crear un plan gratis', 'data-plan="open"'], u = generated();
    if (u?.usada && !made) return [title, `<div class="pr"><section class="pr-sec pr-top"><h2>${Plan.TAKEN.title}</h2><p>${Plan.TAKEN.text}</p></section><div class="pr-dock"><button class="btn wide" data-a="proHome">Volver al inicio</button>${Plan.lost(u.rutina) ? '<button class="gx-text" data-a="proRecover">Recuperar mi rutina</button>' : ''}</div></div>`];
    if (u?.wait && !made) return [title, '<div class="pr"><p class="muted" role="status">Un momento…</p></div>'];
    if (u?.fail && !made) return [title, `<div class="pr"><p class="muted" role="status">${esc(u.fail)}</p><button class="btn wide" data-a="proCheck">Reintentar</button></div>`];
    if (!acct || Planes.state()?.pro === false) return [title, gate({ why: acct ? 'gratis' : 'cuenta' }, { what: 'Una rutina con tu material y tu tiempo', alt, name: 'medida' }).replace('Sale de tus entrenos guardados: necesitas', 'Para hacerla necesitas')];
    if (made) return [title, `<div class="pr pr-made"><section class="pr-sec pr-top"><h2>${made.rutinas.length === 1 ? 'Tu rutina está lista' : `Tus ${made.rutinas.length} días están listos`}</h2><p>Ya está guardada en Entreno. ${form.renovar ? 'Es tu rutina activa; la anterior se queda guardada.' : 'Tus otras rutinas no cambian.'}</p></section>
      ${made.rutinas.map(r => `<section class="pr-sec"><h2>${esc(r.name)}</h2><p>Unos ${r.minutos} minutos con el calentamiento</p><div class="pg-exs">${r.items.map(it => `<button data-a="openEx" data-id="${it.ex}">${thumb(ex(it.ex))}<span>${esc(ex(it.ex).name)}<small>${it.sets} series de ${it.reps}${/segundos/i.test(ex(it.ex).name) ? ' segundos' : ''}</small></span></button>`).join('')}</div></section>`).join('')}
      <p class="pr-note">El peso: el de tu última vez. Si un ejercicio es nuevo para ti, empieza ligero.${made.faltan.length ? ' Con tu material no hay ejercicios para todo: es normal que se repitan algunos.' : ''}${made.evitados?.length ? ' Hemos dejado fuera ejercicios que cargan la zona que te molesta, así que puede haber menos variedad. Si algo te duele, para.' : ''}</p>
      <div class="pr-dock"><button class="btn wide" data-a="proDone">Ver mi rutina</button></div></div>`];
    return [title, `<div class="pr-form"><h2>¿Qué buscas?</h2>${chips('objetivo', GOALS)}<h2>Días por semana</h2>${chips('dias', [1, 2, 3, 4, 5, 6].map(n => [n, n]))}${form.dias === 4 ? `<h2>Cómo repartirlos</h2>${chips('division', [['torso', 'Torso y pierna'], ['anterior', 'Delante y detrás']])}` : ''}<h2>Minutos cada día</h2>${chips('minutos', [30, 45, 60, 75, 90].map(n => [n, n]))}
      <h2>¿Qué tienes?</h2><p>Está todo marcado: quita lo que no haya.</p>${chips('tengo', Object.entries(Planes.LABEL), true)}
      <details class="more-opts" ${form.prioridad || form.molesta.length || V.more ? 'open' : ''}><summary>Más opciones</summary><h2>Dar prioridad a</h2>${chips('prioridad', PRIO)}<h2>Me molesta</h2><p>Evitamos los ejercicios que más lo cargan. No se guarda.</p>${chips('molesta', HURT, true)}<h2>Experiencia</h2>${chips('nivel', [[1, 'Empiezo ahora'], [2, 'Un poco'], [3, 'Mucha']])}</details>
      <div class="pr-dock"><button class="btn wide" data-a="proMake" ${making ? 'disabled aria-busy="true"' : ''}>${making ? 'Preparando…' : 'Crear mi rutina'}</button></div><p class="muted">Solo puedes generar una rutina automática: revisa tus respuestas. Si tienes una lesión o una enfermedad, pregunta antes a tu médico.</p></div>`];
  }
  const stay = () => { const top = $('#view').scrollTop, act = document.activeElement?.dataset || {}; V.more = !!$('#view .more-opts')?.open; render(); $('#view').scrollTop = top; if (act.k) $(`[data-a="proPick"][data-k="${act.k}"][data-v="${act.v}"]`)?.focus({ preventScroll: true }); };

  const actions = {
    proSpan: d => { V.dias = +d.v; render(); },
    proRetry: d => { delete box[d.n]; Planes.refresh(0); render(); },
    proHide: d => { const h = hidden(); h[d.id] = +d.t; localStorage.setItem('forja-sin-aviso', JSON.stringify(h)); render(); nuUndo('No te avisaremos hasta que tengas otra marca', () => { const x = hidden(); delete x[d.id]; localStorage.setItem('forja-sin-aviso', JSON.stringify(x)); }); },
    proPick: d => {
      const v = ['dias', 'minutos', 'nivel'].includes(d.k) ? +d.v : d.v;
      if (Array.isArray(form[d.k])) form[d.k] = form[d.k].includes(v) ? form[d.k].filter(x => x !== v) : [...form[d.k], v]; else form[d.k] = v;
      stay();
    },
    proMake: async () => {
      if (making) return; making = true; stay();
      const r = await Planes.pide('/pro/rutina', { ...form, prioridad: form.prioridad || null }); making = false;
      if (!r.ok) { if (r.why === 'usada') used = { usada: true, rutina: r.d.rutina }; if (V.p === 'medida') stay(); return r.why === 'usada' ? undefined : toast(r.text); }
      used = { usada: true, rutina: r.d.guardar }; Plan.keep(r.d.guardar, !!form.renovar || !S.folders.some(f => f.on));
      r.d.rutinas = r.d.rutinas.map(x => ({ ...x, items: x.items.filter(i => ex(i.ex)) })); made = r.d; Planes.hurt(form.molesta); if (V.p === 'medida') { render(); $('#view').scrollTop = 0; }
    },
    proRenew: () => { form = { ...START(), renovar: true }; made = null; go('medida'); },
    proDone: () => { made = form = null; go('entreno'); },
    proHome: () => go('inicio'),
    proCheck: () => { used = null; render(); },
    proRecover: () => { Plan.keep(used.rutina, !S.folders.some(f => f.on)); go('entreno'); toast('Rutina recuperada'); }
  };
  const menuActions = { proSin: d => without(d.m), noGear, fCheck: d => go('repaso', { id: d.id }) };
  // Accesos, siempre en su sitio y sin interrumpir nada.
  const link = (p, icon, title, text) => !Planes.isPro() ? '' : `<button class="pg-link pr-link" data-a="goSub" data-p="${p}">${uiIcon(icon)}<span><b>${title}</b><small>${text}</small></span></button>`;
  return { load, guide, trim, link, actions, menu: menuActions, pages: { informe, comer, repaso, medida } };
})();
