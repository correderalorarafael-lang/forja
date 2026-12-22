// Diario de comidas del cliente: dieta activa (S.diet), lo comido cada día (S.diary) y progreso de macros.
const Nutricion = (() => {
  const KEEP_DAYS = 180, DEFAULT_MEALS = ['Desayuno','Comida','Merienda','Cena'];
  const MACROS = [['p','Proteína'],['c','Carbohidratos'],['f','Grasa']];
  const r1 = x => Math.round(x * 10) / 10;
  const int = x => Math.round(x).toLocaleString('es');
  // Acepta coma o punto; vacío o no válido = null.
  const dec = v => { const s = String(v ?? '').trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null; };
  const sum = list => list.reduce((t, x) => ({k:t.k+(+x.k||0), p:t.p+(+x.p||0), c:t.c+(+x.c||0), f:t.f+(+x.f||0)}), {k:0,p:0,c:0,f:0});
  const macrosOf = m => { const x = /(\d+) kcal · P(\d+) C(\d+) G(\d+)/.exec(m || ''); return x ? {k:+x[1],p:+x[2],c:+x[3],f:+x[4]} : null; };
  const shift = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

  // Tomas de la dieta. «Comida (2)» es la continuación de «Comida» (el chat reparte las tomas largas).
  function planMeals(diet) {
    const out = [];
    for (const [i, meal] of (Array.isArray(diet?.meals) ? diet.meals : []).entries()) {
      const name = String(meal?.n || 'Comida').replace(/ \(\d+\)$/, '');
      let target = out.find(x => x.n === name);
      if (!target) out.push(target = {n:name, items:[]});
      String(meal?.t || '').split('\n').forEach((line, j) => {
        if (!line.trim()) return;
        const dish = Recetas.parseLine(line);
        target.items.push({ref:`${diet.id}:${i}:${j}`, n:dish ? dish.n : line.trim(), ing:dish?.ing || '', m:dish ? macrosOf(dish.m) : null});
      });
    }
    return out;
  }
  // Objetivos del día; si el entrenador no los puso, se suman los platos (solo si todos llevan macros).
  function goalsOf(diet) {
    const g = {k:+diet?.kcal || 0, p:+diet?.p || 0, c:+diet?.c || 0, f:+diet?.f || 0};
    const items = planMeals(diet).flatMap(x => x.items);
    if (items.length && items.every(x => x.m)) {
      const t = sum(items.map(x => x.m));
      for (const key of ['k','p','c','f']) if (!g[key]) g[key] = t[key];
    }
    if (!g.k && g.p && g.c && g.f) g.k = 4*g.p + 4*g.c + 9*g.f;
    return g;
  }
  const prune = (diary, now) => { const from = shift(now, -KEEP_DAYS); return diary.filter(x => x.d >= from); };
  return {DEFAULT_MEALS, MACROS, r1, int, dec, sum, shift, planMeals, goalsOf, prune};
})();
if (typeof module !== 'undefined') module.exports = Nutricion;

/* ---------- Pantalla y diario ---------- */
let nuDay = null, nuDialog = null, nuClosing = false; // nuDay null = hoy

const nuToday = () => nuDay && nuDay < today() ? nuDay : today();
const nuDiet = () => S.diet?.id ? S.diet : null;
const nuEntries = d => (S.diary || []).filter(x => x.d === d);
// Lo que toca comer ese día: el menú semanal si lo hay y vale; si no, la dieta activa.
const nuWeekDay = d => wkApplies() ? Semana.dayOf(wkWeek(), d) : null;
const nuPlan = d => { const day = nuWeekDay(d); return day ? Semana.planMeals(day, d) : Nutricion.planMeals(nuDiet()); };
const nuMac = x => `${Nutricion.int(x.k)} kcal · P${Math.round(x.p)} C${Math.round(x.c)} G${Math.round(x.f)}`;

function nuAdd(list) {
  const { r1 } = Nutricion, d = nuToday();
  S.diary = Nutricion.prune([...(S.diary || []), ...list.map(x => ({id:uid(), d, n:x.n.slice(0, 120), k:r1(x.k), p:r1(x.p), c:r1(x.c), f:r1(x.f), meal:x.meal, ...(x.ref ? {ref:x.ref} : {}), u:Date.now()}))], today());
  save();
}
function nuRemove(ids) {
  for (const id of ids) gone('d:' + id);
  S.diary = (S.diary || []).filter(x => !ids.includes(x.id));
  save();
}
// Dieta recibida en el chat → dieta activa.
function useDiet(id, plan) {
  S.diet = {id, name:String(plan.name || 'Mi dieta'), kcal:+plan.kcal || 0, p:+plan.p || 0, c:+plan.c || 0, f:+plan.f || 0, meals:plan.meals, notes:String(plan.notes || ''), u:Date.now()};
  nuDay = null;
  save();
}

function nuSummary(eaten, goal) {
  const { int } = Nutricion, over = goal.k && eaten.k > goal.k, pct = goal.k ? Math.min(1, eaten.k / goal.k) : 0, len = 2 * Math.PI * 52;
  const big = goal.k ? int(Math.abs(goal.k - eaten.k)) : int(eaten.k);
  const stat = (label, v) => `<div><span>${label}</span><b>${v}</b></div>`;
  const macros = [['c','Carbohidratos'],['f','Grasa'],['p','Proteína']].map(([key, label]) => {
    const g = goal[key], v = eaten[key], left = Math.round(g - v);
    return `<div class="nu-macro nu-${key}"><span>${label}</span><b>${Math.round(v)}<i>${g ? `/${Math.round(g)}` : ''} g</i></b>
      ${g ? `<div class="nu-bar" aria-hidden="true"><i style="width:${Math.min(100, v / g * 100)}%"></i></div><small>${left > 0 ? `Faltan ${left} g` : left < 0 ? `${-left} g de más` : 'Cumplido'}</small>` : ''}</div>`;
  }).join('');
  return `<div class="card nu-sum ${over ? 'over' : ''}"><h3>Calorías</h3>${goal.k ? '<p>Restantes = Objetivo − Alimentos</p>' : ''}
    <div class="nu-top"><div class="nu-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle class="on" cx="60" cy="60" r="52" stroke-dasharray="${pct * len} ${len}" ${pct ? '' : 'hidden'}/></svg>
      <div><b>${big}</b><small>${goal.k ? over ? 'de más' : 'restantes' : 'kcal hoy'}</small></div></div>
    <div class="nu-stats">${stat('Objetivo', goal.k ? int(goal.k) : '—')}${stat('Alimentos', int(eaten.k))}</div></div>
    <div class="nu-macros">${macros}</div></div>`;
}

// Una fila del diario: nombre y detalle a la izquierda, kcal a la derecha.
function nuRow(name, ing, m) {
  return `<span class="nu-text"><b>${esc(name)}</b>${ing ? `<small class="nu-ing">${esc(ing)}</small>` : ''}<small>${m ? `C ${Math.round(m.c)} g · G ${Math.round(m.f)} g · P ${Math.round(m.p)} g` : 'Sin macros: tócalo para anotarlos'}</small></span>${m ? `<span class="nu-kcal">${Nutricion.int(m.k)}<span class="nu-sr"> kcal</span></span>` : ''}`;
}

function pNutricion() {
  const d = nuToday(), now = today(), diet = nuDiet(), entries = nuEntries(d), week = nuWeekDay(d), cfg = week && S.week.cfg;
  let goal = Nutricion.goalsOf(diet);
  if (!goal.k && cfg) goal = {k:cfg.kcal, p:cfg.p, c:cfg.c, f:cfg.f};
  const plan = nuPlan(d), meals = plan.length ? plan : Nutricion.DEFAULT_MEALS.map(n => ({n, items:[]}));
  const names = new Set(meals.map(x => x.n)), refs = new Set(plan.flatMap(x => x.items.map(i => i.ref)));
  for (const x of entries) if (!names.has(x.meal)) { names.add(x.meal); meals.push({n:x.meal, items:[]}); }
  const label = d === now ? 'Hoy' : d === Nutricion.shift(now, -1) ? 'Ayer' : new Date(d + 'T12:00:00').toLocaleDateString('es', {weekday:'long', day:'numeric', month:'short'});
  const cards = meals.map(meal => {
    const mine = entries.filter(x => x.meal === meal.n), extra = mine.filter(x => !refs.has(x.ref));
    const pending = meal.items.filter(x => x.m && !entries.some(e => e.ref === x.ref));
    return `<section class="card nu-meal"><div class="nu-mh"><h3>${esc(meal.n)}</h3><b>${Nutricion.int(Nutricion.sum(mine).k)}<span class="nu-sr"> kcal</span></b></div>
      ${meal.items.map(x => {
        const done = entries.find(e => e.ref === x.ref);
        return `<button class="nu-item ${done ? 'on' : ''}" data-nu="toggle" data-ref="${esc(x.ref)}" aria-pressed="${!!done}"><i class="nu-check">${done ? uiIcon('check') : ''}</i>${nuRow(x.n, x.ing, done || x.m)}</button>`;
      }).join('')}
      ${extra.map(x => `<div class="nu-item on">${nuRow(x.n, '', x)}<button class="nu-x" data-nu="remove" data-id="${esc(x.id)}" aria-label="Quitar ${esc(x.n)}">${uiIcon('trash')}</button></div>`).join('')}
      <div class="nu-acts"><button data-nu="food" data-meal="${esc(meal.n)}">${uiIcon('add')} Añadir alimento</button>${pending.length > 1 ? `<button data-nu="all" data-meal="${esc(meal.n)}">${uiIcon('check')} Toda la toma</button>` : ''}</div></section>`;
  }).join('');
  // Sin objetivo, dieta ni nada apuntado: solo la tarjeta de calorías y un botón para apuntar.
  const fresh = !goal.k && !entries.length && !plan.length, hour = new Date().getHours();
  const nowMeal = Nutricion.DEFAULT_MEALS[hour < 11 ? 0 : hour < 16 ? 1 : hour < 19 ? 2 : 3];
  return ['Nutrición', `<div class="nu-day"><button data-nu="day" data-n="-1" aria-label="Día anterior">${uiIcon('chevron')}</button><b aria-live="polite">${esc(label)}</b><button data-nu="day" data-n="1" aria-label="Día siguiente" ${d === now ? 'disabled' : ''}>${uiIcon('chevron')}</button></div>
    ${goal.k ? nuSummary(Nutricion.sum(entries), goal) : `<section class="card plan-start"><h2>¿Cuánto deberías comer?</h2><p class="muted">Te calculamos tus calorías con tu edad, altura y peso. Después solo tienes que apuntar lo que comes.</p><button class="btn wide" data-nu="goals">Calcular mis calorías</button></section>${entries.length ? nuSummary(Nutricion.sum(entries), goal) : ''}`}
    ${goal.k || week ? wkEntry() : ''}
    ${week ? '' : diet ? `<div class="nu-diet"><b>${esc(diet.name)}</b>${diet.notes ? `<p class="muted">${esc(diet.notes)}</p>` : ''}</div>` : ''}
    ${fresh ? `<button class="btn ghost wide" data-nu="food" data-meal="${nowMeal}">${uiIcon('add')} Añadir alimento</button>` : `${cards}
    <div class="nu-tools"><button class="btn sm ghost" data-nu="goals">${uiIcon('target')} ${goal.k ? 'Cambiar objetivos' : 'Poner objetivos'}</button>${diet && !(week && !diet.meals?.length) ? `<button class="btn sm ghost" data-nu="drop">${diet.meals?.length ? 'Quitar dieta' : 'Quitar objetivos'}</button>` : ''}</div>
    <p class="muted nu-note">Valores aproximados. Si tienes alergias, revisa las etiquetas.</p>`}`];
}

function dietCard() {
  const diet = nuDiet();
  if (trainerMode()) return '';
  if (!diet) return `<button class="card wk-entry" data-nu="open"><span class="wk-ico">${uiIcon('target')}</span><span><b>Nutrición</b><small>${Nutricion.goalsOf(null).k ? 'Apunta lo que comes hoy' : 'Calcula tus calorías y apunta lo que comes'}</small></span>${uiIcon('chevron')}</button>`;
  const goal = Nutricion.goalsOf(diet), eaten = Nutricion.sum(nuEntries(today()));
  return `<button class="card nu-home" data-nu="open"><span class="row between"><b>${uiIcon('target')} Nutrición de hoy</b>${uiIcon('chevron')}</span>
    <span class="nu-home-k"><b>${Nutricion.int(eaten.k)}</b>${goal.k ? ` / ${Nutricion.int(goal.k)}` : ''} kcal</span>
    ${goal.k ? `<span class="bar" aria-hidden="true"><i style="width:${Math.min(100, eaten.k / goal.k * 100)}%"></i></span>` : ''}
    <span class="nu-home-m">${Nutricion.MACROS.map(([key, label]) => `<span>${label}<b>${Math.round(eaten[key])}${goal[key] ? ` / ${Math.round(goal[key])}` : ''} g</b></span>`).join('')}</span></button>`;
}

/* ---------- Diálogos ---------- */
// Se registra antes que el popstate de index.html: con el diálogo abierto, «atrás» solo cierra el diálogo.
if (typeof document !== 'undefined') addEventListener('popstate', e => {
  if (!nuDialog) return;
  e.stopImmediatePropagation();
  const el = nuDialog; nuDialog = null; nuClosing = false;
  el.close(); el.remove();
});
function nuOpen(title, body) {
  if (nuDialog) return null;
  const el = document.createElement('dialog');
  el.className = 'mb nu-dialog';
  el.setAttribute('aria-label', title);
  el.innerHTML = `<header><b>${esc(title)}</b><button class="btn sm ghost" type="button" data-close>Cerrar</button></header><div class="mb-scroll">${body}</div>`;
  el.addEventListener('click', e => { if (e.target.closest('[data-close]')) nuClose(); });
  el.addEventListener('cancel', e => { e.preventDefault(); nuClose(); });
  document.body.append(el);
  history.pushState({forjaFood:true}, '');
  nuDialog = el;
  el.showModal();
  return el;
}
function nuClose() {
  if (!nuDialog || nuClosing) return;
  nuClosing = true;
  history.back();
}
const nuField = (name, label, value = '', mode = 'decimal') => `<label class="nu-field"><span>${label}</span><input class="field" name="${name}" inputmode="${mode}" autocomplete="off" maxlength="${mode === 'text' ? 80 : 7}" value="${esc(value)}"></label>`;

// Todo lo que se puede buscar: recientes, platos propios, recetas y alimentos.
function nuCatalog() {
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1), seen = new Set(), out = [];
  const push = x => { const key = Recetas.plain(x.n); if (!seen.has(key)) { seen.add(key); out.push(x); } };
  for (const x of [...(S.diary || [])].sort((a, b) => b.u - a.u)) if (out.length < 12) push({n:x.n, m:x, recent:true});
  const recent = out.splice(0); seen.clear();
  for (const x of S.ownDishes || []) push({n:x.n, m:{k:+x.k||0, p:+x.p||0, c:+x.c||0, f:+x.f||0}});
  for (const x of Recetas.DISHES) push({n:x.n, m:Recetas.macros({id:x.id, s:1}), ing:Recetas.ingredients({id:x.id, s:1})});
  for (const [n, p, c, f, , unit] of Object.values(Recetas.FOODS)) push({n:cap(n), m:{k:4*p+4*c+9*f, p, c, f}, food:true, unit});
  for (const x of Alimentos.lista) push(x);
  return {recent, all:out};
}

function nuFoodDialog(meal, preset) {
  const el = nuOpen(`Añadir a ${meal}`, '');
  if (!el) return;
  const box = el.querySelector('.mb-scroll'), {recent, all} = nuCatalog();
  let shown = [], query = '';
  const finish = x => { nuAdd([{...x, meal, ref:preset?.ref}]); nuClose(); render(); toast('Añadido al diario'); };

  // Productos de supermercado (Open Food Facts). Solo cuenta la última petición.
  let shop = localStorage.getItem('forja-super') || '', net = {items:[], next:0, state:'', sig:''}, ctrl = null, timer = 0;
  if (!Alimentos.SUPERS.some(x => x[0] === shop)) shop = '';
  const chain = () => Alimentos.SUPERS.find(x => x[0] === shop)?.[1];
  const stop = () => { clearTimeout(timer); ctrl?.abort(); ctrl = null; };
  el.addEventListener('close', stop);

  function search() {
    const chip = ([key, name]) => `<button type="button" class="chip ${key === shop ? 'on' : ''}" data-shop="${key}" aria-pressed="${key === shop}">${esc(name)}</button>`;
    box.innerHTML = `<input class="field" type="search" autocomplete="off"><div class="nu-shops" role="group" aria-label="Supermercado">${[['', 'Todos'], ...Alimentos.SUPERS].map(chip).join('')}</div><button class="btn sm ghost mb-full" type="button" data-hand>${uiIcon('edit')} Escribirlo a mano</button><div data-list></div>`;
    const input = box.querySelector('input');
    input.value = query;
    input.addEventListener('input', () => { query = input.value; ask(350); });
    choose(shop);
    const on = box.querySelector('.nu-shops .on'), bar = on.parentElement;
    bar.scrollLeft = on.offsetLeft - bar.offsetLeft - 60;
  }
  function choose(key) {
    shop = key;
    if (key) localStorage.setItem('forja-super', key); else localStorage.removeItem('forja-super');
    for (const b of box.querySelectorAll('[data-shop]')) { b.classList.toggle('on', b.dataset.shop === key); b.setAttribute('aria-pressed', b.dataset.shop === key); }
    const input = box.querySelector('input');
    input.placeholder = key ? `Buscar en ${chain()}` : 'Buscar alimento, plato o marca';
    input.setAttribute('aria-label', input.placeholder);
    ask(0);
  }
  // Con supermercado se puede hojear sin escribir; en «Todos» hacen falta 3 letras.
  function ask(wait) {
    const text = query.trim(), words = shop && text.length < 2 ? '' : text, sig = `${shop}|${words.toLowerCase()}`;
    if (net.sig !== sig || net.state === 'error') {
      stop();
      const need = shop || words.length > 2;
      net = {items:[], next:0, state:need ? 'load' : '', sig, words};
      if (need) timer = setTimeout(() => more(1), wait);
    }
    list();
  }
  async function more(page) {
    stop();
    const mine = ctrl = new AbortController(), limit = setTimeout(() => mine.abort(), 12000), had = net.items.length;
    net.state = 'load'; net.next = page;
    if (had) list();
    try {
      const d = await Alimentos.buscar(net.words, shop, page, mine.signal);
      if (ctrl !== mine) return;
      net.items.push(...d.items.filter(x => !net.items.some(y => y.id === x.id)));
      net.next = d.next; net.state = 'ok';
    } catch { if (ctrl !== mine) return; net.state = 'error'; }
    finally { clearTimeout(limit); }
    list();
    if (had) box.querySelectorAll('[data-net]')[had]?.focus({preventScroll:true});
  }
  function list() {
    const target = box.querySelector('[data-list]');
    if (!target) return;
    const words = Recetas.plain(query).split(/\s+/).filter(Boolean);
    const hit = x => { const n = Recetas.plain(x.n); return words.every(w => n.includes(w)); };
    const first = x => { const n = Recetas.plain(x.n); return n.startsWith(words[0]) ? 0 : n.includes(' ' + words[0]) ? 1 : 2; };
    // Con un supermercado elegido solo salen sus productos.
    const old = shop ? [] : words.length ? recent.filter(hit) : recent;
    const rest = shop ? [] : words.length ? all.filter(hit).sort((a, b) => first(a) - first(b)).slice(0, 40) : all.filter(x => x.food).slice(0, 30);
    shown = [...old, ...rest, ...net.items];
    const row = (x, i) => `<div class="mb-row"><button class="mb-pick" type="button" data-pick="${i}" ${x.id ? 'data-net' : ''}><b>${esc(x.n)}</b><small>${nuMac(x.m)}${x.food ? ' por 100 g' : x.recent ? '' : ' por ración'}</small></button>${uiIcon('chevron')}</div>`;
    const part = (title, items, from) => items.length ? `<h3 class="mb-label">${title}</h3>${items.map((x, i) => row(x, i + from)).join('')}` : '';
    const where = shop ? `Productos de ${esc(chain())}` : 'Productos de supermercado';
    let foot = '';
    if (net.state === 'load') foot = '<p class="muted" role="status">Buscando productos…</p>';
    else if (net.state === 'error') foot = `<p class="muted" role="status">No he podido cargar los productos. Revisa la conexión.</p><button class="btn sm ghost mb-full" type="button" data-more>Reintentar</button>`;
    else if (net.next) foot = '<button class="btn sm ghost mb-full" type="button" data-more>Ver más productos</button>';
    if (net.state === 'ok' && !net.items.length) foot = (shop ? `<p class="muted" role="status">No encuentro ese producto en ${esc(chain())}. Prueba con otra palabra o escríbelo a mano.</p><button class="btn sm ghost mb-full" type="button" data-shop="">Buscar en todos</button>` : '') + foot;
    if (net.items.length) foot += '<p class="nu-source">Datos de <a href="https://es.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a> (ODbL), una base abierta: compara con la etiqueta.</p>';
    target.innerHTML = (part('Recientes', old, 0) + part(words.length ? 'Resultados' : 'Alimentos', rest, old.length) + part(where, net.items, old.length + rest.length) + foot)
      || '<p class="muted">No encuentro ese alimento. Puedes escribirlo a mano con los datos de la etiqueta.</p>';
    if (!shop && !shown.length && net.state === 'ok') target.insertAdjacentHTML('afterbegin', '<p class="muted" role="status">No encuentro ese alimento. Puedes escribirlo a mano con los datos de la etiqueta.</p>');
  }
  function amount(x) {
    let mode = x.food ? x.unit ? 'u' : 'g' : 'r';
    const value = {u:'1', g:'100', r:'1'};
    const draw = () => {
      box.innerHTML = `<h3>${esc(x.n)}</h3>${x.ing ? `<p class="muted">${esc(x.ing)}</p>` : ''}
        ${x.food && x.unit ? `<div class="mb-chips"><button type="button" class="chip ${mode === 'u' ? 'on' : ''}" data-mode="u" aria-pressed="${mode === 'u'}">Unidades (${x.unit} g)</button><button type="button" class="chip ${mode === 'g' ? 'on' : ''}" data-mode="g" aria-pressed="${mode === 'g'}">Gramos</button></div>` : ''}
        <form novalidate>${nuField('q', {u:'Unidades', g:'Gramos', r:'Raciones'}[mode], value[mode])}<p class="nu-preview" aria-live="polite"></p>
        <button class="btn wide" type="submit">Añadir</button><button class="btn wide ghost" type="button" data-back>Volver a buscar</button></form>`;
      const input = box.querySelector('input');
      input.addEventListener('input', () => { value[mode] = input.value; preview(); });
      preview();
      input.focus(); input.select();
    };
    const result = () => {
      const q = Nutricion.dec(value[mode]);
      if (!q || q > (mode === 'g' ? 5000 : 50)) return null;
      const s = mode === 'g' ? q / 100 : mode === 'u' ? q * x.unit / 100 : q, show = String(q).replace('.', ',');
      const n = mode === 'g' ? `${x.n} (${show} g)` : mode === 'u' ? `${x.n} (${show} ud.)` : q === 1 ? x.n : `${x.n} × ${show}`;
      return {n, k:x.m.k*s, p:x.m.p*s, c:x.m.c*s, f:x.m.f*s};
    };
    const preview = () => { const m = result(); box.querySelector('.nu-preview').textContent = m ? nuMac(m) : 'Escribe una cantidad válida.'; box.querySelector('[type=submit]').disabled = !m; };
    box.onsubmit = e => { e.preventDefault(); const m = result(); if (m) finish(m); };
    box.onclick = e => {
      const chip = e.target.closest('[data-mode]');
      if (chip) { mode = chip.dataset.mode; draw(); }
      else if (e.target.closest('[data-back]')) start();
    };
    draw();
  }
  function hand(name = '') {
    box.innerHTML = `<form novalidate>${nuField('n', 'Nombre', name.slice(0, 80), 'text')}<div class="nu-grid">${nuField('p', 'Proteína (g)')}${nuField('c', 'Carbohidratos (g)')}${nuField('f', 'Grasa (g)')}${nuField('k', 'kcal')}</div>
      <p class="muted">Pon lo que has comido, no los valores por 100 g. Si dejas las kcal vacías, las calculo con los macros.</p><p class="mb-msg bad" role="alert"></p>
      <button class="btn wide" type="submit">Añadir</button><button class="btn wide ghost" type="button" data-back>Buscar en la lista</button></form>`;
    box.onclick = e => { if (e.target.closest('[data-back]')) start(); };
    box.onsubmit = e => {
      e.preventDefault();
      const form = e.target.elements, n = form.n.value.trim(), v = {};
      let bad = '';
      for (const key of ['p','c','f','k']) { const raw = form[key].value.trim(); v[key] = raw ? Nutricion.dec(raw) : 0; if (v[key] === null || v[key] > (key === 'k' ? 9999 : 999)) bad = 'Revisa las cantidades: solo números.'; }
      if (!bad && !form.k.value.trim()) v.k = 4*v.p + 4*v.c + 9*v.f;
      if (!n) bad = 'Escribe el nombre.'; else if (!bad && !v.k) bad = 'Escribe las kcal o los macros.';
      if (bad) { box.querySelector('.mb-msg').textContent = bad; return; }
      finish({n, ...v});
    };
    box.querySelector(name ? '[name=p]' : '[name=n]').focus();
  }
  function start() {
    box.onsubmit = null;
    box.onclick = e => {
      const pick = e.target.closest('[data-pick]'), store = e.target.closest('[data-shop]');
      if (store) choose(store.dataset.shop);
      else if (e.target.closest('[data-more]')) { const page = net.next || 1; if (net.state !== 'load') more(page); if (!net.items.length) list(); }
      else if (pick) amount(shown[pick.dataset.pick]);
      else if (e.target.closest('[data-hand]')) hand(query.trim());
    };
    search();
  }
  if (preset) hand(preset.n); else start();
}

/* Calculadora de calorías compartida por los objetivos y el menú semanal. Rellena k, p, c y f del formulario. */
function nuCalcHtml(open) {
  return `<details class="wk-calc"${open ? ' open' : ''}><summary>¿No sabes cuántas kcal necesitas?</summary>
      <div class="nu-grid"><label class="nu-field"><span>Sexo</span><select class="field" name="sex"><option value="m">Hombre</option><option value="w">Mujer</option></select></label>${nuField('age', 'Edad', '', 'numeric')}${nuField('height', 'Altura (cm)', '', 'numeric')}${nuField('weight', 'Peso (kg)', '')}</div>
      <label class="nu-field"><span>Actividad</span><select class="field" name="activity">${Semana.ACTIVITY.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
      <label class="nu-field"><span>Qué buscas</span><select class="field" name="goal"><option value="lose">Perder grasa</option><option value="keep" selected>Mantenerme</option><option value="gain">Ganar músculo</option></select></label>
      <p class="mb-msg bad" role="alert" data-calcmsg></p><button type="button" class="btn sm ghost" data-calc>Calcular</button>
      <p class="muted">Es una estimación. Si estás embarazada o tienes una enfermedad, pregunta antes a tu médico.</p></details>`;
}
function nuCalc(form) {
  const val = n => Nutricion.dec(form.elements[n].value), out = form.querySelector('[data-calcmsg]'), age = val('age'), height = val('height'), weight = val('weight');
  out.textContent = !(age >= 18 && age <= 90) ? 'Pon una edad entre 18 y 90 años.' : !(height >= 130 && height <= 220) ? 'Pon la altura en centímetros, entre 130 y 220.' : !(weight >= 35 && weight <= 250) ? 'Pon el peso en kilos, entre 35 y 250.' : '';
  if (out.textContent) return;
  const r = Semana.estimate({sex:form.elements.sex.value, age, height, weight, activity:+form.elements.activity.value, goal:form.elements.goal.value});
  for (const [n, x] of [['k', r.kcal], ['p', r.p], ['c', r.c], ['f', r.f]]) form.elements[n].value = x;
  form.querySelector('.wk-calc').open = false;
  form.elements.k.focus();
  toast(`Calculado: ${wkInt(r.kcal)} kcal al día`);
}
function nuGoalsDialog() {
  const diet = nuDiet(), goal = Nutricion.goalsOf(diet), show = x => x ? String(Math.round(x)) : '';
  const el = nuOpen('Objetivos del día', `<form novalidate>${diet?.meals?.length ? '<p class="muted">Tu entrenador ha fijado estos objetivos. Si los cambias, solo cambian en tu diario.</p>' : ''}
    ${nuCalcHtml(!goal.k)}
    <div class="nu-grid">${nuField('k', 'kcal', show(goal.k), 'numeric')}${nuField('p', 'Proteína (g)', show(goal.p), 'numeric')}${nuField('c', 'Carbohidratos (g)', show(goal.c), 'numeric')}${nuField('f', 'Grasa (g)', show(goal.f), 'numeric')}</div>
    <p class="mb-msg bad" role="alert" data-msg></p><button class="btn wide" type="submit">Guardar</button></form>`);
  if (!el) return;
  el.querySelector('[data-calc]').addEventListener('click', () => nuCalc(el.querySelector('form')));
  el.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    const v = {};
    for (const key of ['k','p','c','f']) { const raw = e.target.elements[key].value.trim(); v[key] = raw ? Nutricion.dec(raw) : 0; }
    if (Object.values(v).includes(null) || v.k > 9999 || Math.max(v.p, v.c, v.f) > 999 || !(v.k || v.p || v.c || v.f)) { el.querySelector('[data-msg]').textContent = 'Escribe al menos un objetivo, solo con números.'; return; }
    S.diet = {...(diet || {id:'own', name:'Mis objetivos', meals:[], notes:''}), kcal:v.k, p:v.p, c:v.c, f:v.f, u:Date.now()};
    save(); nuClose(); render(); toast('Objetivos guardados');
  });
}

if (typeof document !== 'undefined') document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-nu]');
  if (!b) return;
  const {nu, ref, id, meal, n} = b.dataset, plan = nuPlan(nuToday()), entries = nuEntries(nuToday());
  if (nu === 'open') { nuDay = null; return go('nutricion'); }
  if (nu === 'food') return nuFoodDialog(meal);
  if (nu === 'goals') return nuGoalsDialog();
  if (nu === 'day') { const next = Nutricion.shift(nuToday(), +n); nuDay = next >= today() ? null : next; }
  if (nu === 'remove') { nuRemove([id]); toast('Quitado del diario'); }
  if (nu === 'toggle') {
    const done = entries.filter(x => x.ref === ref);
    if (done.length) nuRemove(done.map(x => x.id));
    else {
      const group = plan.find(x => x.items.some(i => i.ref === ref)), item = group?.items.find(i => i.ref === ref);
      if (!item) return;
      if (!item.m) return nuFoodDialog(group.n, item);
      nuAdd([{n:item.n, ...item.m, meal:group.n, ref}]);
    }
  }
  if (nu === 'all') nuAdd((plan.find(x => x.n === meal)?.items || []).filter(x => x.m && !entries.some(y => y.ref === x.ref)).map(x => ({n:x.n, ...x.m, meal, ref:x.ref})));
  if (nu === 'drop') {
    if (!await askForja({title:'¿Quitar la dieta?', body:'Lo que ya has anotado se conserva. Si te la envió tu entrenador, puedes volver a usarla desde el chat.', accept:'Quitar', danger:true, icon:'target'})) return;
    S.diet = {u:Date.now()}; save();
  }
  render();
  // Al repintar se pierde el foco: se devuelve al mismo control.
  [...document.querySelectorAll('[data-nu]')].find(x => x.dataset.nu === nu && x.dataset.ref === ref && x.dataset.meal === meal && x.dataset.n === n && !x.disabled)?.focus({preventScroll:true});
});
