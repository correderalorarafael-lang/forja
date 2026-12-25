// Entrenadores, lado del cliente: Descubrir, Buscar, Favoritos y Mis entrenadores.
// Las claves de estas listas son las mismas que acepta el servidor (src/mercado.js).
const Mercado = (() => {
  const GOALS = { musculo:'Ganar músculo', grasa:'Perder grasa', fuerza:'Tener más fuerza', rendimiento:'Rendir más en mi deporte', competicion:'Preparar una competición', forma:'Ponerme en forma', movilidad:'Moverme mejor', habitos:'Crear buenos hábitos' };
  const SPECS = { hipertrofia:'Hipertrofia', fuerza:'Fuerza', funcional:'Funcional', preparacion:'Preparación física', running:'Correr', deportes:'Deportes concretos', movilidad:'Movilidad', principiantes:'Principiantes' };
  const LANGS = { es:'Español', en:'Inglés', fr:'Francés', de:'Alemán', it:'Italiano', pt:'Portugués', ca:'Catalán', gl:'Gallego', eu:'Euskera', ar:'Árabe' };
  const AVAIL = { mananas:'Mañanas', mediodias:'Mediodías', tardes:'Tardes', noches:'Noches', findes:'Fines de semana' };
  const MODES = { local:'Presencial', online:'Online', both:'Híbrido' };
  const TABS = { descubrir:'Descubrir', buscar:'Buscar', favoritos:'Favoritos', mios:'Mis entrenadores' };
  const SORTS = { rec:'Recomendados', rating:'Mejor valorados', price:'Menor precio', years:'Más experiencia', nuevo:'Más recientes', near:'Más cercanos' };
  const UNITS = ['Sesión','Semana','Mes','Bono'];
  // Quien aún no ha rellenado los datos nuevos aparece por lo que dice su especialidad, que es texto libre.
  const WORDS = { musculo:['hipertrofia','musculo','culturismo','volumen'], grasa:['grasa','perdida','adelgaz','definicion'], fuerza:['fuerza','powerlifting','halterofilia'], rendimiento:['rendimiento','deportiv'], competicion:['competicion','oposicion'], movilidad:['movilidad','postura','pilates','yoga'],
    hipertrofia:['hipertrofia','musculo','culturismo'], funcional:['funcional','crossfit','hiit','calistenia'], preparacion:['preparacion fisica','preparador'], running:['running','correr','maraton','triatlon'], principiantes:['principiante'] };
  const ENOUGH = 3; // reseñas a partir de las que la nota cuenta para ordenar
  const heart = '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S3.5 15.6 3.5 9.3A4.7 4.7 0 0 1 12 6.5a4.7 4.7 0 0 1 8.5 2.8c0 6.3-8.5 11.2-8.5 11.2Z"/></svg>';
  const glass = '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>';
  const people = n => n === 1 ? '1 entrenador' : n + ' entrenadores';
  const names = (map, keys) => (keys || []).map(k => map[k]).filter(Boolean);
  const photos = new Map();
  let box, api, view, data, mine, alive, watcher, own;

  function ready(t) {
    const guess = map => Object.keys(map).filter(k => WORDS[k]?.some(w => norm(t.specialty || '').includes(w)));
    const goals = t.goals?.length ? t.goals : guess(GOALS), specs = t.specs?.length ? t.specs : guess(SPECS);
    const other = [t.localPrice, t.onlinePrice].filter(p => p != null);
    const price = t.adPrice ?? (other.length ? Math.min(...other) : null);
    const full = [t.hasPhoto, t.bio, price != null, t.goals?.length, t.years != null, t.avail?.length].filter(Boolean).length;
    return { ...t, goals, specs, price, unit: t.adPrice != null ? t.adUnit : null, full,
      text: norm([t.name, t.specialty, t.location, MODES[t.mode], ...names(GOALS, goals), ...names(SPECS, specs)].join(' ')) };
  }
  const score = t => t.total >= ENOUGH ? t.rating : 0;
  const byName = (a, b) => a.name.localeCompare(b.name, 'es');
  const best = (a, b) => b.full - a.full || score(b) - score(a) || (b.created || 0) - (a.created || 0) || byName(a, b);
  const where = t => (t.mode === 'online' ? 'Online' : esc(t.location) + (t.mode === 'both' ? ' y online' : '')) + (isFinite(t.km ?? NaN) ? ` · a unos ${fmt(t.km)} km` : '');
  const priceHtml = t => t.price == null ? 'Precio a consultar' : t.unit ? `<b>${priceText(t.price)}</b> por ${esc(t.unit.toLowerCase())}` : `Desde <b>${priceText(t.price)}</b>`;
  const face = t => `<span class="pro-avatar" data-face="${esc(t.trainer || t.id)}">${photos.has(t.trainer || t.id) ? `<img alt="" src="${esc(photos.get(t.trainer || t.id))}">` : esc((t.name[0] || '?').toUpperCase())}</span>`;
  const favBtn = t => `<button type="button" class="mk-fav" data-m="fav" data-k="${esc(t.id)}" aria-pressed="${!!t.fav}" aria-label="${t.fav ? 'Quitar de favoritos' : 'Guardar en favoritos'}: ${esc(t.name)}">${heart}</button>`;
  const card = t => `<article class="mk-card"><button type="button" class="mk-open" data-m="open" data-k="${esc(t.id)}">${face(t)}
      <span class="mk-who"><b>${esc(t.name)}</b><span>${esc(t.specialty)}</span><span>${where(t)}</span>${t.total ? ratingText(t.rating, t.total) : ''}<span class="mk-ok">${uiIcon('check')}Titulación verificada</span></span>
      <span class="mk-price"><span>${priceHtml(t)}</span><i>Ver perfil</i></span></button>${favBtn(t)}</article>`;
  const cards = l => `<div class="mk-list">${l.map(card).join('')}</div>`;
  const chip = (act, k, label, on) => `<button type="button" class="chip" data-m="${act}" data-k="${esc(k)}" aria-pressed="${!!on}">${label}</button>`;
  const empty = (title, text, action = '') => `<div class="mk-empty"><h2>${title}</h2><p>${text}</p>${action}</div>`;
  const button = (act, label, k = '', cls = '') => `<button type="button" class="btn ${cls}" data-m="${act}" data-k="${esc(k)}">${label}</button>`;
  const nobody = () => empty('Todavía no hay entrenadores', 'Cada perfil se publica cuando comprobamos su titulación. En cuanto haya alguno, lo verás aquí.') + ad();
  const ad = () => own ? `<div class="mk-own"><h2>Tu anuncio</h2><div class="pr-two">${button('own', 'Ver mi anuncio', '', 'ghost')}${button('panel', 'Abrir mi panel', '', 'ghost')}</div></div>` : altaCard();

  /* ---- Descubrir ---- */
  function count(key, map) { return Object.keys(map).map(k => [k, data.filter(t => t[key].includes(k)).length]).filter(x => x[1]); }
  function discover() {
    if (!data.length) return nobody();
    const goals = count('goals', GOALS), specs = count('specs', SPECS), many = data.length >= 8;
    const tile = (act, k, label, n) => `<button type="button" class="mk-tile" data-m="${act}" data-k="${k}"><b>${label}</b><span>${people(n)}</span></button>`;
    const top = [...data].sort(best).slice(0, 4), seen = new Set(top.map(t => t.id));
    const rated = data.filter(t => t.total >= ENOUGH).sort((a, b) => b.rating - a.rating || b.total - a.total).slice(0, 3);
    const fresh = data.filter(t => t.created > Date.now() - 45 * 864e5 && !seen.has(t.id)).sort((a, b) => b.created - a.created).slice(0, 3);
    const modes = [['local', data.filter(t => t.mode !== 'online').length], ['online', data.filter(t => t.mode !== 'local').length], ['both', data.filter(t => t.mode === 'both').length]].filter(x => x[1]);
    return `<div class="mk-hero"><h2>Encuentra tu entrenador</h2><p>Compara perfiles, pregunta tus dudas y elige con calma.</p>
        <button type="button" class="mk-find" data-m="find">${glass}<span>Nombre, ciudad o especialidad</span></button></div>
      ${goals.length ? `<section><h2>¿Qué quieres conseguir?</h2><div class="mk-tiles">${goals.map(([k, n]) => tile('goal', k, GOALS[k], n)).join('')}</div></section>` : ''}
      <section><h2>${many ? 'Destacados' : 'Entrenadores'}</h2>${many ? '<p>Los perfiles más completos y mejor valorados.</p>' : ''}${cards(many ? top : [...data].sort(best))}
        ${many ? button('all', `Ver los ${data.length}`, '', 'wide ghost') : ''}</section>
      ${modes.length > 1 ? `<section><h2>¿Cómo prefieres entrenar?</h2><div class="mk-tiles three">${modes.map(([k, n]) => tile('mode', k, MODES[k], n)).join('')}</div></section>` : ''}
      ${specs.length ? `<section><h2>Por especialidad</h2><div class="mk-chips">${specs.map(([k, n]) => chip('spec', k, `${SPECS[k]} <small>${n}</small>`)).join('')}</div></section>` : ''}
      ${many && rated.length > 1 ? `<section><h2>Mejor valorados</h2><p>Con ${ENOUGH} reseñas o más de clientes suyos.</p>${cards(rated)}</section>` : ''}
      ${many && fresh.length ? `<section><h2>Nuevos</h2>${cards(fresh)}</section>` : ''}
      ${ad()}`;
  }

  /* ---- Buscar ---- */
  function found() {
    const f = view.f, words = norm(view.q || '').split(/\s+/).filter(Boolean), max = Number(f.max) * 100;
    const l = data.map(t => view.origin ? { ...t, km: t.mode === 'online' ? NaN : kmBetween(view.origin, t) } : t).filter(t =>
      words.every(w => t.text.includes(w)) && (!f.mode || t.mode === f.mode || (f.mode !== 'both' && t.mode === 'both')) &&
      (!f.goal || t.goals.includes(f.goal)) && (!f.spec || t.specs.includes(f.spec)) && (!f.unit || (t.unit === f.unit && (!max || t.price <= max))) &&
      (!f.years || t.years >= +f.years) && (!f.avail || t.avail?.includes(f.avail)) && (!f.lang || t.langs?.includes(f.lang)) && (!f.rating || (t.total && t.rating >= +f.rating)) &&
      (!view.origin || !f.km || t.km <= +f.km));
    const unit = t => t.price == null ? 9 : t.unit ? UNITS.indexOf(t.unit) : 8, far = t => isFinite(t.km ?? NaN) ? t.km : 1e9;
    return l.sort({ rec: best, rating: (a, b) => score(b) - score(a) || (b.rating || 0) - (a.rating || 0) || byName(a, b), price: (a, b) => unit(a) - unit(b) || a.price - b.price,
      years: (a, b) => (b.years ?? -1) - (a.years ?? -1) || byName(a, b), nuevo: (a, b) => (b.created || 0) - (a.created || 0) || byName(a, b), near: (a, b) => far(a) - far(b) || byName(a, b) }[view.sort] || best);
  }
  function applied() {
    const f = view.f;
    return [['mode', MODES[f.mode]], ['goal', GOALS[f.goal]], ['spec', SPECS[f.spec]], ['unit', f.unit && (f.max ? `Hasta ${f.max} € por ${f.unit.toLowerCase()}` : `Precio por ${f.unit.toLowerCase()}`)],
      ['years', f.years && `${f.years} años o más`], ['avail', AVAIL[f.avail]], ['lang', LANGS[f.lang]], ['rating', f.rating && `${f.rating} estrellas o más`], ['km', view.origin && f.km && `A menos de ${f.km} km`]].filter(x => x[1]);
  }
  function sorts() {
    return Object.keys(SORTS).filter(k => k === 'rec' || (k === 'rating' && data.some(t => t.total)) || (k === 'price' && data.filter(t => t.price != null).length > 1) ||
      (k === 'years' && data.some(t => t.years != null)) || (k === 'nuevo' && data.some(t => t.created)) || (k === 'near' && view.origin));
  }
  function results() {
    const out = box.querySelector('#mkOut'), l = found(), on = applied();
    let group = '';
    const head = t => { if (view.sort !== 'price') return ''; const g = t.price == null ? 'Precio a consultar' : t.unit ? 'Precio por ' + t.unit.toLowerCase() : 'Otros servicios'; return g === group ? '' : (group = g, `<h3>${g}</h3>`); };
    out.innerHTML = `${on.length ? `<div class="mk-chips">${on.map(([k, label]) => `<button type="button" class="chip on" data-m="drop" data-k="${k}" aria-label="Quitar filtro: ${esc(label)}">${esc(label)} ${uiIcon('x')}</button>`).join('')}</div>` : ''}
      <p class="mk-count" role="status">${people(l.length)}</p>
      ${l.length ? `<div class="mk-list">${l.map(t => head(t) + card(t)).join('')}</div>` : empty('No hay ninguno así', 'Prueba con menos filtros o con otra palabra.', button('clear', 'Quitar todo', '', 'ghost'))}`;
    const n = box.querySelector('#mkN'); if (n) n.textContent = on.length ? `Filtros (${on.length})` : 'Filtros';
    faces();
  }
  function search() {
    if (!data.length) return nobody();
    const s = sorts();
    return `<form class="mk-search" role="search">${glass}<input id="mkQ" type="search" class="field" value="${esc(view.q || '')}" placeholder="Nombre, ciudad o especialidad" aria-label="Buscar entrenador" autocomplete="off" enterkeyhint="search"></form>
      <div class="mk-tools"><button type="button" class="btn ghost" data-m="filters" id="mkN">Filtros</button>
        ${s.length > 1 ? `<select class="field" id="mkSort" aria-label="Ordenar">${s.map(k => `<option value="${k}" ${view.sort === k ? 'selected' : ''}>${SORTS[k]}</option>`).join('')}</select>` : ''}</div>
      <div id="mkOut"></div>`;
  }
  // Cada filtro sale solo si separa a unos entrenadores de otros: nunca un filtro que no pueda funcionar.
  function filters() {
    const f = { ...view.f }, some = test => { const n = data.filter(test).length; return n && n < data.length; };
    const opts = (key, map, test) => Object.entries(map).filter(([k]) => f[key] === k || data.some(t => test(t, k)));
    const group = (title, key, list, note = '') => list.length ? `<fieldset data-g="${key}"><legend>${title}</legend>${note ? `<p>${note}</p>` : ''}<div class="mk-chips">${list.map(([k, label]) => `<button type="button" class="chip" data-d="pick" data-k="${key}:${esc(k)}" aria-pressed="${f[key] === k}">${esc(label)}</button>`).join('')}</div></fieldset>` : '';
    const units = UNITS.filter(u => data.some(t => t.unit === u)), placed = data.some(t => t.lat != null && t.mode !== 'online');
    const html = `<div class="mk-filters">
      ${new Set(data.map(t => t.mode)).size > 1 ? group('Cómo', 'mode', opts('mode', MODES, (t, k) => t.mode === k || (k !== 'both' && t.mode === 'both'))) : ''}
      ${group('Qué quieres conseguir', 'goal', opts('goal', GOALS, (t, k) => t.goals.includes(k)))}
      ${group('Especialidad', 'spec', opts('spec', SPECS, (t, k) => t.specs.includes(k)))}
      ${placed ? `<fieldset data-g="km"><legend>Cerca de mí</legend><div id="mkNear">${near(f)}</div></fieldset>` : ''}
      ${units.length ? `<fieldset data-g="unit"><legend>Precio</legend><div class="mk-chips">${units.map(u => `<button type="button" class="chip" data-d="pick" data-k="unit:${u}" aria-pressed="${f.unit === u}">Por ${u.toLowerCase()}</button>`).join('')}</div>
        <label class="mk-max" ${f.unit ? '' : 'hidden'}>Como mucho (€)<input class="field" name="max" type="number" inputmode="numeric" min="1" max="10000" step="1" value="${esc(f.max || '')}"></label></fieldset>` : ''}
      ${data.some(t => t.years >= 2) ? group('Experiencia', 'years', [['2','2 años o más'],['5','5 años o más'],['10','10 años o más']].filter(([k]) => f.years === k || some(t => t.years >= +k) || data.every(t => t.years >= +k)), 'Es la que indica cada entrenador.') : ''}
      ${group('Cuándo', 'avail', opts('avail', AVAIL, (t, k) => t.avail?.includes(k)))}
      ${new Set(data.flatMap(t => t.langs || [])).size > 1 ? group('Idioma', 'lang', opts('lang', LANGS, (t, k) => t.langs?.includes(k))) : ''}
      ${data.some(t => t.total) ? group('Opiniones', 'rating', [['4','4 estrellas o más']]) : ''}
      <p>Todos los perfiles tienen la titulación comprobada.</p></div>
      <div class="pr-two mk-foot"><button type="button" class="btn ghost" data-d="reset">Quitar todo</button><button type="submit" class="btn main">Ver resultados</button></div>`;
    Panel.openDialog('Filtros', html, (v, dlg) => {
      f.max = f.unit ? v.max : ''; view.f = f; dlg.close(); results();
    }, async (d, k, b, dlg) => {
      if (d === 'reset') { view.f = {}; view.origin = null; if (view.sort === 'near') view.sort = 'rec'; dlg.close(); paint(); return; }
      if (d === 'near') {
        b.disabled = true; b.textContent = 'Buscando tu zona…';
        try { view.origin = await getZone(); f.km = f.km || '25'; }
        catch { if (dlg.isConnected) { dlg.querySelector('#mkNear').innerHTML = near(f); throw Error('No tenemos tu ubicación. Actívala en el navegador o busca por ciudad.'); } }
        if (alive() && !box.querySelector('#mkSort option[value=near]')) box.querySelector('#mkSort')?.insertAdjacentHTML('beforeend', `<option value="near">${SORTS.near}</option>`);
        if (dlg.isConnected) dlg.querySelector('#mkNear').innerHTML = near(f);
        return;
      }
      const [key, val] = k.split(':'); f[key] = f[key] === val ? '' : val;
      dlg.querySelectorAll(`[data-g="${key}"] [data-d=pick]`).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.k === key + ':' + f[key])));
      if (key === 'unit') dlg.querySelector('.mk-max').hidden = !f.unit;
    });
  }
  const near = f => view.origin ? `<div class="mk-chips">${['5','10','25','50','100'].map(k => `<button type="button" class="chip" data-d="pick" data-k="km:${k}" aria-pressed="${f.km === k}">${k} km</button>`).join('')}</div>`
    : '<p>Tu ubicación solo se usa en este móvil para medir la distancia.</p><button type="button" class="btn ghost" data-d="near">Usar mi ubicación</button>';

  /* ---- Favoritos ---- */
  function favorites() {
    const l = data.filter(t => t.fav).sort(byName), lost = Math.max(0, view.saved - l.length);
    const note = lost ? `<p class="mk-count">${lost === 1 ? '1 entrenador que guardaste ya no está disponible.' : lost + ' entrenadores que guardaste ya no están disponibles.'}</p>` : '';
    if (!l.length) return empty('Guarda los que te gusten', 'Toca el corazón de un entrenador y lo tendrás aquí, también en tus otros dispositivos.', button('tab', 'Ver entrenadores', 'descubrir')) + note;
    const row = (label, get) => `<tr><th scope="row">${label}</th>${l.map(t => `<td>${get(t) || '—'}</td>`).join('')}</tr>`;
    return cards(l) + note + (l.length > 1 ? `<details class="mk-compare" ${view.cmp ? 'open' : ''}><summary>Comparar los ${l.length}</summary><div tabindex="0" role="region" aria-label="Comparación"><table><thead><tr><td></td>${l.map(t => `<th scope="col">${esc(t.name)}</th>`).join('')}</tr></thead><tbody>
      ${row('Precio', priceHtml)}${row('Cómo', t => MODES[t.mode])}${row('Dónde', t => t.mode === 'online' ? 'Online' : esc(t.location))}${row('Experiencia', t => t.years != null && years(t.years))}${row('Cuándo', t => names(AVAIL, t.avail).join(', '))}${row('Reseñas', t => t.total ? `${Number(t.rating).toFixed(1).replace('.', ',')} (${t.total})` : 'Sin reseñas')}</tbody></table></div></details>` : '');
  }
  const years = n => n === 0 ? 'Menos de un año' : n === 1 ? '1 año' : n + ' años';

  /* ---- Mis entrenadores ---- */
  const when = (t, opt) => { const s = new Date(t).toLocaleDateString('es', opt || { day:'numeric', month:'long' }); return s; };
  function relations() {
    const state = { done:'Finalizado', accepted:'Aceptado', pending:'Esperando respuesta', declined:'Rechazado', cancelled:'Cancelado' };
    const line = s => `<li><span><b>${esc(s.title)}</b><small>${state[s.done?'done':s.status]} · ${when(s.created)}</small></span><b>${priceText(s.cents)}</b></li>`;
    const hired = mine.filter(r => r.services.some(s => s.status === 'accepted' && !s.done)), rest = mine.filter(r => !hired.includes(r));
    const waiting = rest.filter(r => r.services.some(s => s.status === 'pending')), talks = rest.filter(r => !waiting.includes(r));
    const old = mine.flatMap(r => r.services.filter(s => s.done || s.status === 'declined' || s.status === 'cancelled').map(s => ({ ...s, title: r.name + ': ' + s.title }))).sort((a, b) => b.created - a.created);
    const date = d => `<button type="button" class="mk-date" data-m="dates">${uiIcon('calendar')}<span><b>${d.status === 'pending' ? 'Confirma tu sesión' : 'Próxima sesión'}</b><small>${when(d.start, { weekday:'long', day:'numeric', month:'long' })}, ${new Date(d.start).toLocaleTimeString('es', { hour:'2-digit', minute:'2-digit' })}</small></span>${uiIcon('chevron')}</button>`;
    const sent = r => [r.routines && (r.routines === 1 ? '1 rutina' : r.routines + ' rutinas'), r.diets && (r.diets === 1 ? '1 dieta' : r.diets + ' dietas')].filter(Boolean).join(' y ');
    const big = r => `<article class="mk-rel"><header>${face(r)}<div><h3>${esc(r.name)}</h3><p>${esc(r.specialty)}</p></div></header>
      <ul>${r.services.filter(s => !s.done && (s.status === 'accepted' || s.status === 'pending')).map(line).join('')}</ul>
      ${r.dates.length ? date(r.dates[0]) : ''}${sent(r) ? `<p>Te ha enviado ${sent(r)}. Las tienes en el chat.</p>` : ''}
      ${r.services.some(s => s.status === 'accepted' && !s.done) ? `<p>${r.shared ? 'Ve qué días entrenas.' : 'No ve tus entrenos.'} Lo cambias en las opciones del chat.</p>` : ''}
      <div class="pr-two">${button('chat', 'Abrir chat', r.id, '')}${r.listed ? button('open', 'Ver perfil', r.trainer, 'ghost') : ''}</div></article>`;
    const small = r => `<button type="button" class="mk-talk" data-m="chat" data-k="${esc(r.id)}">${face(r)}<span><b>${esc(r.name)}</b><small>${r.services.some(s => s.status === 'pending') ? 'Esperando respuesta' : r.last ? 'Último mensaje: ' + when(r.last) : 'Sin mensajes'}</small></span>${uiIcon('chevron')}</button>`;
    if (!mine.length) return empty('Aún no tienes entrenador', 'Cuando escribas a uno o pidas un servicio, lo tendrás aquí con su chat y tus sesiones.', button('tab', 'Ver entrenadores', 'descubrir'));
    return `${hired.length ? `<section><h2>${hired.length === 1 ? 'Tu entrenador' : 'Tus entrenadores'}</h2>${hired.map(big).join('')}</section>` : ''}
      ${waiting.length ? `<section><h2>Solicitudes enviadas</h2>${waiting.map(big).join('')}</section>` : ''}
      ${talks.length ? `<section><h2>Conversaciones</h2>${talks.map(small).join('')}</section>` : ''}
      ${old.length ? `<details class="mk-old"><summary>Solicitudes anteriores</summary><ul>${old.map(line).join('')}</ul></details>` : ''}`;
  }

  /* ---- Pantalla ---- */
  function faces() {
    watcher?.disconnect();
    watcher = new IntersectionObserver(seen => { for (const e of seen) if (e.isIntersecting) { watcher.unobserve(e.target); load(e.target); } }, { rootMargin: '200px' });
    const has = new Set([...data.filter(t => t.hasPhoto).map(t => t.id), ...(mine || []).filter(r => r.hasPhoto && r.listed).map(r => r.trainer)]);
    box.querySelectorAll('[data-face]').forEach(el => { if (has.has(el.dataset.face) && !el.querySelector('img')) watcher.observe(el); });
    async function load(el) {
      const id = el.dataset.face;
      try {
        if (!photos.has(id)) { const { photo } = await api('photo', { id }); if (!photo) return; photos.set(id, photo); }
        if (el.isConnected) { const img = new Image(); img.alt = ''; img.src = photos.get(id); el.replaceChildren(img); }
      } catch {}
    }
  }
  async function paint() {
    const tab = view.tabM, body = box.querySelector('#mkBody');
    box.querySelectorAll('.mk-tabs button').forEach(b => { const on = b.dataset.k === tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on) b.scrollIntoView({ block:'nearest', inline:'center' }); });
    body.setAttribute('aria-labelledby', 'mk-' + tab);
    if (tab === 'mios' && !mine) {
      body.innerHTML = '<div class="skel" role="status" aria-label="Cargando"><i></i><i></i></div>';
      try { mine = (await api('mine', { id:'' })).relations; }
      catch (e) { if (alive() && view.tabM === 'mios') body.innerHTML = empty('No se ha podido cargar', esc(e.message), button('tab', 'Reintentar', 'mios')); return; }
      if (!alive() || view.tabM !== 'mios') return;
    }
    body.innerHTML = { descubrir: discover, buscar: search, favoritos: favorites, mios: relations }[tab]();
    if (tab === 'buscar' && data.length) results(); else faces();
  }
  function show(tab, extra = {}) { Object.assign(view, extra, { tabM: tab }); paint(); $('#view').scrollTop = 0; }
  async function toggle(id, el) {
    const t = data.find(x => x.id === id), on = !t.fav, mark = v => {
      t.fav = v; view.saved += v ? 1 : -1;
      box.querySelectorAll(`.mk-fav[data-k="${CSS.escape(id)}"]`).forEach(b => { b.setAttribute('aria-pressed', String(v)); b.setAttribute('aria-label', (v ? 'Quitar de favoritos: ' : 'Guardar en favoritos: ') + t.name); });
    };
    mark(on); el.disabled = true;
    try { await api('fav', { id, on }); if (alive() && view.tabM === 'favoritos') { view.cmp = box.querySelector('.mk-compare')?.open; paint(); } toast(on ? 'Guardado en favoritos' : 'Quitado de favoritos'); }
    catch (e) { mark(!on); toast(e.message); }
    el.disabled = false;
  }
  const act = {
    tab: k => { if (k === 'mios') mine = null; show(k); }, find: () => { show('buscar', { f: {}, q: '' }); box.querySelector('#mkQ')?.focus(); }, all: () => show('buscar', { f: {}, q: '' }),
    goal: k => show('buscar', { f: { goal: k }, q: '' }), spec: k => show('buscar', { f: { spec: k }, q: '' }), mode: k => show('buscar', { f: { mode: k }, q: '' }),
    open: k => go('professional', { id: k, serviceMode: view.f.mode === 'both' ? '' : view.f.mode }), chat: k => go('thread', { id: k }), dates: () => go('citas'), own: () => go('professional', { id: own }), panel: () => go('dashboard'),
    filters, drop: k => { view.f[k] = ''; if (k === 'unit') view.f.max = ''; results(); }, clear: () => { view.f = {}; view.q = ''; paint(); }, fav: toggle,
  };
  function mount(el, opt, dir) {
    ({ api, view, alive } = opt); own = dir.mine; mine = null; data = dir.list.map(ready);
    view.tabM ||= 'descubrir'; view.f ||= {}; view.sort ||= 'rec'; view.saved = dir.saved || 0;
    el.innerHTML = `<div class="mk"><div class="mk-tabs" role="tablist" aria-label="Entrenadores">${Object.entries(TABS).map(([k, t]) => `<button type="button" role="tab" id="mk-${k}" aria-controls="mkBody" data-m="tab" data-k="${k}">${t}</button>`).join('')}</div><div id="mkBody" role="tabpanel"></div></div>`;
    box = el.firstElementChild;
    box.onclick = e => { const b = e.target.closest('[data-m]'); if (b) act[b.dataset.m]?.(b.dataset.k, b); };
    box.onkeydown = e => {
      const b = e.target.closest('[role=tab]'), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!b || !d) return;
      const l = Object.keys(TABS), k = l[(l.indexOf(b.dataset.k) + d + l.length) % l.length]; e.preventDefault(); act.tab(k); box.querySelector('#mk-' + k).focus();
    };
    box.oninput = e => { if (e.target.id === 'mkQ') { view.q = e.target.value; results(); } };
    box.onchange = e => { if (e.target.id === 'mkSort') { e.stopPropagation(); view.sort = e.target.value; results(); } };
    box.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); document.activeElement?.blur(); });
    return paint();
  }

  /* ---- Datos del perfil: los rellena el entrenador y los ve el cliente ---- */
  const checks = (name, title, map, on, note = '') => `<fieldset class="mk-pick"><legend>${title}</legend>${note ? `<p class="muted">${note}</p>` : ''}<div>${Object.entries(map).map(([k, t]) => `<label><input type="checkbox" name="${name}" value="${k}" ${(on || []).includes(k) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
  const fields = (i = {}) => `${checks('goals', 'Qué ayudas a conseguir', GOALS, i.goals, 'Elige hasta 4.')}${checks('specs', 'Tus especialidades', SPECS, i.specs, 'Elige hasta 4.')}
    <label>Años de experiencia<input class="field" name="years" type="number" inputmode="numeric" min="0" max="60" step="1" value="${esc(i.years ?? '')}"></label>
    ${checks('avail', 'Cuándo trabajas', AVAIL, i.avail)}${checks('langs', 'Idiomas', LANGS, i.langs)}
    <label>Cómo trabajas <small class="muted">(opcional)</small><textarea class="field" name="method" rows="3" maxlength="600" placeholder="Cómo empiezas con alguien, cada cuánto lo revisas…">${esc(i.method || '')}</textarea></label>
    <label>Con quién trabajas mejor <small class="muted">(opcional)</small><textarea class="field" name="clients" rows="2" maxlength="300" placeholder="Personas que empiezan, corredores…">${esc(i.clients || '')}</textarea></label>`;
  /* Vídeos: solo enlaces; se abren en su página para no cargar nada de fuera dentro de la app */
  const SITES = { 'youtube.com': 'YouTube', 'youtu.be': 'YouTube', 'instagram.com': 'Instagram', 'tiktok.com': 'TikTok', 'vimeo.com': 'Vimeo' };
  const site = url => { try { const h = new URL(url).hostname; return Object.entries(SITES).find(([k]) => h === k || h.endsWith('.' + k))?.[1] || ''; } catch { return ''; } };
  const videoFields = (l = []) => `<h2>Vídeos</h2><p class="muted">Pega el enlace de un vídeo tuyo de YouTube, Instagram, TikTok o Vimeo. Hasta 3.</p>
    ${[0, 1, 2].map(n => `<fieldset class="mk-vid"><legend>Vídeo ${n + 1}</legend><label>Enlace<input class="field" name="vurl" type="url" inputmode="url" maxlength="300" placeholder="https://" value="${esc(l[n]?.url || '')}"></label>
    <label>Qué se ve<input class="field" name="vtitle" maxlength="60" placeholder="Una sesión de fuerza" value="${esc(l[n]?.title || '')}"></label></fieldset>`).join('')}`;
  const videos = l => { l = (l || []).filter(v => site(v.url)); return l.length ? `<h2>Vídeos</h2><div class="mk-list mk-videos">${l.map(v => `<a class="mk-date" href="${esc(v.url)}" target="_blank" rel="noopener noreferrer"><svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14l12-7Z"/></svg><span><b>${esc(v.title)}</b><small>Se abre en ${site(v.url)}</small></span>${uiIcon('chevron')}</a>`).join('')}</div>` : ''; };

  /* Titulaciones: la principal decide si el perfil se publica; las demás se suman */
  const STATES = { verified: 'Comprobada', pending: 'En revisión', registered: 'Sin comprobar', rejected: 'No se pudo comprobar' };
  function titles(p, list, own) {
    const all = [...(p.certTitle ? [{ title: p.certTitle, status: p.certStatus, main: true }] : []), ...(list || [])];
    if (!all.length && !own) return '';
    const row = t => { const s = own || t.status === 'verified' ? t.status : 'registered';
      return `<li><span><b>${esc(t.title)}</b>${t.issuer ? `<small>${esc(t.issuer)}</small>` : ''}<span class="mk-state s-${s}">${s === 'verified' ? uiIcon('check') : ''}${STATES[s] || STATES.registered}</span></span>
      ${own && !t.main ? `<span class="mk-acts">${t.status === 'verified' ? '' : `<button type="button" class="btn ghost" data-pro="title" data-key="${esc(t.id)}">${t.status === 'registered' ? 'Añadir documento' : 'Cambiar'}</button>`}<button type="button" class="btn ghost" data-pro="removeTitle" data-key="${esc(t.id)}">Quitar</button></span>` : ''}</li>`; };
    return `<h2>Formación</h2>${all.length ? `<ul class="mk-titles">${all.map(row).join('')}</ul>` : ''}<p class="muted">«Comprobada» quiere decir que hemos visto el documento.</p>
      ${own && (list || []).length < 6 ? '<button type="button" class="btn ghost" data-pro="title" data-key="">Añadir titulación</button>' : ''}`;
  }
  function titleDialog(t, save) {
    Panel.openDialog(t ? 'Cambiar titulación' : 'Añadir titulación', `<label>Titulación<input class="field" name="title" maxlength="80" required placeholder="Ej. Curso de movilidad" value="${esc(t?.title || '')}"></label>
      <label>Centro que la da (opcional, se verá en tu perfil)<input class="field" name="issuer" maxlength="60" value="${esc(t?.issuer || '')}"></label>
      <label>Foto del documento (opcional)<input class="field" name="file" type="file" accept="image/*"></label>
      <p class="muted">El documento es privado: solo lo usamos para comprobarla. Sin él aparecerá como «Sin comprobar».</p>
      <label class="cert-check"><input type="checkbox" name="declared" required> Esta titulación es real y es mía.</label>
      <button type="submit" class="btn main">Guardar</button>`, async (v, dlg) => {
      const file = dlg.querySelector('[type=file]').files[0]; let document;
      if (file) try { document = await adPhoto(file); } catch { throw Error('No se pudo leer la imagen. Prueba con JPG o PNG.'); }
      await save({ id: t?.id || '', title: v.title.trim(), issuer: v.issuer.trim(), document, declared: true });
      dlg.close();
    });
  }
  function replyDialog(r, save) {
    Panel.openDialog(r.answer ? 'Editar respuesta' : 'Responder a la reseña', `<p class="pro-copy">${esc(r.body)}</p><label>Tu respuesta<textarea class="field" name="body" rows="4" maxlength="600" required>${esc(r.answer || '')}</textarea></label>
      <p class="muted">La verá todo el que entre en tu perfil. No cuentes datos personales del cliente.</p>
      <button type="submit" class="btn main">Publicar respuesta</button>${r.answer ? '<button type="button" class="btn ghost" data-d="off">Quitar respuesta</button>' : ''}`,
      async (v, dlg) => { if (!v.body.trim()) throw Error('Escribe tu respuesta.'); await save(v.body.trim()); dlg.close(); },
      async (d, k, b, dlg) => { await save(''); dlg.close(); });
  }
  /* Fotos en grande: se pasan con el dedo o con las flechas */
  function viewer(list, at, name) {
    const d = document.createElement('dialog'); d.className = 'mk-viewer'; d.setAttribute('aria-label', 'Fotos de ' + name);
    d.innerHTML = `<button type="button" class="icon" aria-label="Cerrar">${uiIcon('x')}</button><div tabindex="0">${list.map((src, n) => `<img src="${esc(src)}" alt="Trabajo de ${esc(name)}, foto ${n + 1} de ${list.length}">`).join('')}</div>`;
    document.body.append(d); const strip = d.lastElementChild;
    d.onclose = () => d.remove(); d.onclick = e => { if (!e.target.closest('img')) d.close(); };
    d.onkeydown = e => { const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (s) { e.preventDefault(); strip.scrollBy({ left: s * strip.clientWidth }); } };
    d.showModal(); strip.scrollLeft = at * strip.clientWidth; strip.focus();
  }
  /* Lo que le falta al perfil propio */
  function missing(p) {
    const i = p.info || {}, l = [[p.photo, 'tu foto'], [i.goals?.length, 'a quién ayudas'], [i.years != null, 'años de experiencia'], [i.avail?.length, 'cuándo trabajas'], [i.method, 'cómo trabajas'], [p.gallery?.length, 'fotos de tu trabajo']].filter(x => !x[0]).map(x => x[1]);
    return l.length ? `<p class="mk-missing"><b>Completa tu perfil</b> Falta: ${l.join(', ')}.</p>` : '';
  }
  function read(form) {
    const f = new FormData(form), many = k => f.getAll(k), out = { goals: many('goals'), specs: many('specs'), avail: many('avail'), langs: many('langs'), years: f.get('years') || '', method: f.get('method') || '', clients: f.get('clients') || '' };
    if (!out.goals.length || !out.specs.length) throw Error('Elige al menos un objetivo y una especialidad.');
    if (out.goals.length > 4 || out.specs.length > 4) throw Error('Elige como mucho 4 objetivos y 4 especialidades.');
    const url = many('vurl').map(v => v.trim()), title = many('vtitle').map(v => v.trim());
    out.videos = url.map((u, n) => ({ url: u, title: title[n] })).filter(v => v.url || v.title);
    if (out.videos.some(v => !v.url || !v.title)) throw Error('Cada vídeo necesita su enlace y qué se ve.');
    if (out.videos.some(v => !site(v.url))) throw Error('Usa el enlace de un vídeo de YouTube, Instagram, TikTok o Vimeo.');
    return out;
  }
  function facts(i) {
    if (!i) return '';
    const row = (label, v) => v ? `<div><dt>${label}</dt><dd>${v}</dd></div>` : '';
    const html = row('Te ayuda a', names(GOALS, i.goals).join(', ')) + row('Especialidades', names(SPECS, i.specs).join(', ')) + row('Experiencia', i.years != null && years(i.years) + ', según indica') + row('Cuándo', names(AVAIL, i.avail).join(', ')) + row('Idiomas', names(LANGS, i.langs).join(', '));
    return (html ? `<dl class="mk-facts">${html}</dl>` : '') + (i.method ? `<h2>Cómo trabaja</h2><p class="pro-copy">${esc(i.method)}</p>` : '') + (i.clients ? `<h2>Con quién trabaja mejor</h2><p class="pro-copy">${esc(i.clients)}</p>` : '');
  }
  return { mount, fields, read, facts, heart, videoFields, videos, titles, titleDialog, replyDialog, viewer, missing };
})();
