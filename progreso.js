/* Tu progreso: primero una frase que se entiende sola y debajo el dibujo que la explica.
   Solo cuenta lo apuntado: sin datos suficientes, no se afirma nada. */
const Progreso = (() => {
  const DAY = 864e5, timed = e => /segundos/i.test(e.name), helped = e => /asistid/i.test(e.name);
  const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
  const short = t => new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short' });

  // Una entrada por entreno: el peso más alto y las veces que lo levantó.
  function history(id) {
    return S.workouts.flatMap(w => {
      const sets = w.items.filter(it => it.exId === id).flatMap(it => work(it.sets)).filter(s => s.done !== false && +s.reps > 0); if (!sets.length) return [];
      const less = helped(ex(id)), kg = (less ? Math.min : Math.max)(...sets.map(s => +s.kg || 0));
      return [{ t: w.start, kg, reps: Math.max(...sets.filter(s => (+s.kg || 0) === kg).map(s => +s.reps)) }];
    }).sort((a, b) => a.t - b.t);
  }
  function since(from, to) {
    const d = Math.round((to - from) / DAY);
    if (d < 7) return 'que la primera vez'; if (d < 28) { const n = Math.round(d / 7); return `que hace ${n === 1 ? 'una semana' : n + ' semanas'}`; }
    const n = Math.round(d / 30); return n <= 1 ? 'que hace un mes' : n < 12 ? `que hace ${n} meses` : 'que hace un año';
  }
  // Compara la última vez con la de hace un mes o, si no la hay, con la primera.
  function trend(id) {
    const e = ex(id), all = history(id), last = all.at(-1); if (!last) return null;
    const old = all.filter(x => last.t - x.t >= 26 * DAY && last.t - x.t <= 120 * DAY).at(-1), base = old || (all.length > 1 ? all[0] : null);
    const list = all.slice(Math.max(0, Math.min(base ? all.indexOf(base) : 0, all.length - 12))).slice(-24);
    const flat = list.every(x => x.kg === last.kg), key = flat ? 'reps' : 'kg', less = helped(e) && key === 'kg';
    const unit = key === 'kg' ? 'kg' : timed(e) ? 'segundos' : 'veces', out = { id, e, list, key, unit, last, all, up: false, gain: 0, tag: '' };
    const now = last.kg > 0 ? `${fmt(last.kg)} kg` : plural(last.reps, timed(e) ? 'segundo' : 'vez', timed(e) ? 'segundos' : 'veces');
    if (base) {
      const when = since(base.t, Date.now() - last.t < 14 * DAY ? Date.now() : last.t), kg = helped(e) ? base.kg - last.kg : last.kg - base.kg, reps = last.reps - base.reps;
      if (kg > 0) return { ...out, up: true, gain: kg / (base.kg || last.kg), tag: `${helped(e) ? '−' : '+'}${fmt(kg)} kg`, say: helped(e) ? `Necesitas ${fmt(kg)} kg menos de ayuda ${when}` : `Levantas ${fmt(kg)} kg más ${when}` };
      if (!kg && reps > 0) { const r = plural(reps, timed(e) ? 'segundo' : 'repetición', timed(e) ? 'segundos' : 'repeticiones'); return { ...out, up: true, gain: reps / base.reps / 2, tag: `+${fmt(reps)} ${timed(e) ? 's' : reps === 1 ? 'vez' : 'veces'}`, say: `${timed(e) ? 'Aguantas' : 'Haces'} ${r} más ${when}` }; }
    }
    return { ...out, tag: now, say: all.length === 1 ? `Empezaste con ${now}` : `La última vez, ${now}` };
  }
  function trends() {
    const seen = {}; S.workouts.forEach(w => w.items.forEach(it => { if (w.start > Date.now() - 90 * DAY) seen[it.exId] = (seen[it.exId] || 0) + 1; }));
    return Object.entries(seen).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([id]) => trend(id)).filter(Boolean).sort((a, b) => b.up - a.up || b.gain - a.gain || b.all.length - a.all.length);
  }

  function line(x) {
    const W = 340, H = 190, L = 16, T = 34, B = 54, v = x.list.map(p => p[x.key]), lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1, t0 = x.list[0].t, tt = x.list.at(-1).t - t0 || 1;
    const p = x.list.map((q, i) => [L + (q.t - t0) / tt * (W - 2 * L), hi === lo ? (T + H - B) / 2 : T + (hi - v[i]) / span * (H - T - B)]), path = p.map(q => q.map(n => n.toFixed(1)).join(',')).join(' ');
    const u = x.unit === 'kg' ? ' kg' : '', end = p.at(-1), under = i => i ? v.at(-1) < v[0] : v.at(-1) > v[0], tag = (i, a) => `<text x="${p[i][0]}" y="${p[i][1] + (under(i) ? 24 : -13)}" text-anchor="${a}" class="pg-v">${fmt(v[i])}${u}</text>`;
    return `<svg class="pg-line" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${x.e.name}: de ${fmt(v[0])} a ${fmt(v.at(-1))} ${x.unit}`)}">
      <polygon points="${p[0][0]},${H - 26} ${path} ${end[0]},${H - 26}" class="pg-area"/><line x1="${L}" x2="${W - L}" y1="${H - 26}" y2="${H - 26}" class="pg-base"/><polyline points="${path}" class="pg-stroke"/>
      ${p.map((q, i) => `<circle cx="${q[0]}" cy="${q[1]}" r="${i === p.length - 1 ? 6 : 3.5}"><title>${short(x.list[i].t)}: ${fmt(v[i])} ${x.unit}</title></circle>`).join('')}
      ${tag(0, 'start')}${tag(p.length - 1, 'end')}<text x="${L}" y="${H - 8}" class="pg-d">${short(t0)}</text><text x="${W - L}" y="${H - 8}" text-anchor="end" class="pg-d">${short(x.list.at(-1).t)}</text></svg>`;
  }
  function strength() {
    const list = trends(); if (!list.length) return '';
    const x = list.find(t => t.id === V.exp) || list[0], shown = list.slice(0, 5); if (!shown.includes(x)) shown.push(x);
    return `<section class="pg-sec" id="pgFuerza"><h2>${esc(x.say)}</h2><p>${esc(x.e.name)}${x.unit === 'kg' ? '' : x.last.kg > 0 ? `, con ${fmt(x.last.kg)} kg` : ''}</p>
      ${x.list.length > 1 ? line(x) : '<p class="pg-note">Repítelo otro día y verás aquí cómo mejoras.</p>'}
      ${shown.length > 1 ? `<div class="pg-exs">${shown.map(t => `<button data-a="pgEx" data-id="${t.id}" aria-pressed="${t === x}">${thumb(t.e)}<span>${esc(t.e.name)}</span><b class="${t.up ? 'up' : ''}">${t.tag}</b></button>`).join('')}</div>` : ''}
      <button class="gx-text" data-a="openEx" data-id="${x.id}">Ver todo de este ejercicio</button></section>`;
  }

  function weeks() {
    const n = streakWeeks(), start = monday(Date.now()), list = Array.from({ length: 8 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() - (7 - i) * 7); return d.getTime(); });
    const days = list.map((s, i) => new Set(S.workouts.filter(w => w.start >= s && w.start < (list[i + 1] ?? Infinity)).map(w => new Date(w.start).toDateString())).size);
    if (days.filter(Boolean).length < 2) return '';
    const total = days.reduce((a, b) => a + b, 0);
    return `<section class="pg-sec"><h2>${n > 1 ? `Llevas ${n} semanas seguidas entrenando` : `${plural(total, 'día', 'días')} entrenados en dos meses`}</h2><p>Días por semana</p>
      <button class="pg-weeks" data-a="goSub" data-p="calendario" aria-label="Abrir calendario. Días por semana: ${days.join(', ')}">${days.map((d, i) => `<span class="${i === 7 ? 'now' : ''}"><b>${d || ''}</b><i style="height:calc((100% - 46px) * ${d / Math.max(4, ...days)})"></i><small>${i === 7 ? 'Esta' : new Date(list[i]).getDate() + '/' + (new Date(list[i]).getMonth() + 1)}</small></span>`).join('')}</button></section>`;
  }
  function muscles() {
    const items = S.workouts.filter(w => w.start > Date.now() - 30 * DAY).flatMap(w => w.items), names = Musculos.names(items); if (!names.length) return '';
    return `<section class="pg-sec"><h2>Lo que has trabajado este mes</h2><div class="rs-body">${Musculos.figure(items)}<p>Sobre todo, <b>${esc(Musculos.say(names.slice(0, 3)))}</b>.</p></div></section>`;
  }
  function weight() {
    const list = S.body.filter(b => b.peso != null).sort((a, b) => a.t - b.t), last = list.at(-1), old = last && list.filter(b => last.t - b.t >= 26 * DAY).at(-1), base = old || (list.length > 1 ? list[0] : null), d = base ? Math.round((last.peso - base.peso) * 10) / 10 : 0;
    const say = !last ? 'Tu peso' : !base ? `Pesas ${fmt(last.peso)} kg` : !d ? `Pesas lo mismo ${since(base.t, last.t)}` : `Pesas ${fmt(Math.abs(d))} kg ${d > 0 ? 'más' : 'menos'} ${since(base.t, last.t)}`;
    return `<section class="pg-sec"><h2>${say}</h2><p>${last ? `Ahora, ${fmt(last.peso)} kg · ${ago(last.t)}` : 'Si quieres, apúntalo y mira cómo cambia.'}</p>
      ${list.length > 1 ? line({ e: { name: 'Tu peso' }, key: 'peso', unit: 'kg', list: list.slice(Math.max(0, Math.min(list.indexOf(base), list.length - 12))).slice(-24) }) : ''}
      <button class="btn ghost wide" data-a="goSub" data-p="cuerpo">Apuntar mi peso</button></section>`;
  }
  function headline() {
    const { count, goal } = weekInfo();
    if (!count) return ['Esta semana está por estrenar', 'Cuando entrenes, lo verás aquí.'];
    return [goal && count <= goal ? `Has entrenado ${count} de ${goal} días` : `Has entrenado ${plural(count, 'día', 'días')}`, goal && count >= goal ? 'Esta semana. ¡Objetivo cumplido!' : 'Esta semana'];
  }
  function page() {
    if (!S.workouts.length) return ['Tu progreso', `<div class="pg"><section class="hy hy-new"><img src="img/plan/inicio.webp" alt=""><h2>Aquí verás cómo mejoras</h2><p>Haz tu primer entreno y empezamos a contar.</p><button class="btn" data-tab="inicio">Ir a mi entreno</button></section>${S.body.length ? weight() : ''}</div>`];
    const w = weekInfo(), [h, p] = headline();
    return ['Tu progreso', `<div class="pg"><section class="pg-sec pg-first"><h2>${h}</h2><p>${p}</p>
      <button class="weekstrip" data-a="goSub" data-p="calendario" aria-label="Abrir calendario. ${w.count} días entrenados esta semana">${w.strip}</button>
      ${w.count ? `<button class="btn ghost wide" data-a="shareResumen" data-id="week">${uiIcon('share')} Compartir mi semana</button>` : ''}</section>
      ${Pro.link('informe', 'target', 'Tu informe', 'Qué mejora y qué se ha parado')}${strength()}${weeks()}${muscles()}${weight()}
      <details class="more-opts pg-more" ${V.more ? 'open' : ''}><summary>Ver más números</summary>${reportCard()}${weeklyChart(pMetric, true)}${totals()}</details></div>`];
  }
  function totals() {
    const ws = S.workouts, hours = ws.reduce((t, w) => t + (w.end - w.start), 0) / 3.6e6;
    return `<div class="card"><h3>Desde que empezaste</h3><div class="stats"><div><small>Entrenos</small><b>${ws.length}</b></div><div><small>Horas</small><b>${fmt(hours)}</b></div><div><small>Kilos en total</small><b>${fmtKg(ws.reduce((t, w) => t + vol(w), 0))}</b></div></div></div>`;
  }
  // Acceso desde Inicio y Perfil: la mejor noticia que haya.
  function link() {
    if (!S.workouts.length) return ''; const best = trends()[0];
    return `<button class="pg-link" data-a="goSub" data-p="stats">${uiIcon('up')}<span><b>Tu progreso</b><small>${esc(best?.up ? `${best.e.name}: ${best.tag.replace('−', 'menos ')}` : headline()[0])}</small></span>${uiIcon('chevron')}</button>`;
  }
  const actions = { pgEx: d => { V.exp = d.id; const top = $('#view').scrollTop; smooth(render); requestAnimationFrame(() => { $('#view').scrollTop = top; $('#pgFuerza')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }); } };
  return { page, link, actions, trend };
})();
