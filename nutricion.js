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
const nuMac = x => `Proteínas ${Math.round(x.p)} g · Hidratos ${Math.round(x.c)} g · Grasas ${Math.round(x.f)} g`;

function nuAdd(list) {
  const { r1 } = Nutricion, d = nuToday(), made = list.map(x => ({id:uid(), d, n:x.n.slice(0, 120), k:r1(x.k), p:r1(x.p), c:r1(x.c), f:r1(x.f), meal:x.meal, ...(x.ref ? {ref:x.ref} : {}), u:Date.now()}));
  S.diary = Nutricion.prune([...(S.diary || []), ...made], today());
  save();
  return made.map(x => x.id);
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

const nuNum = v => Math.round(v).toLocaleString('es', {useGrouping:'always'});
// Lo que queda por comer hoy, de un vistazo.
function nuRing(eaten, goal) {
  const left = goal.k - eaten.k, pct = goal.k ? Math.min(100, eaten.k / goal.k * 100) : 0;
  return `<div class="nt-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="53"/>${pct ? `<circle class="v" cx="60" cy="60" r="53" pathLength="100" stroke-dasharray="${pct} 100"/>` : ''}</svg>
    <p><b>${nuNum(goal.k ? Math.abs(left) : eaten.k)}</b><span>${goal.k ? left >= 0 ? 'calorías te quedan' : 'calorías de más' : 'calorías hoy'}</span></p></div>
    ${goal.k ? `<p class="nt-of">Has comido <b>${nuNum(eaten.k)}</b> de ${nuNum(goal.k)}</p>` : ''}`;
}
function nuMacros(eaten, goal) {
  const rows = [['p','Proteínas'],['c','Hidratos'],['f','Grasas']].map(([key, label]) => {
    const g = goal[key], v = eaten[key];
    return `<div class="nu-${key}"><span>${label}</span><b>${Math.round(v)}${g ? ` de ${Math.round(g)}` : ''} g</b>${g ? `<i><i style="width:${Math.min(100, v / g * 100)}%"></i></i>` : ''}</div>`;
  }).join('');
  return `<details class="more-opts nt-macros" ${V.macros ? 'open' : ''}><summary>Ver proteínas, hidratos y grasas</summary><div>${rows}</div></details>`;
}
// Lo que más se come, con su ración de casa: [clave, nombre en el catálogo, texto, una, varias, gramos].
const NU_COMUN = [
  ['cafe','Café con leche','Café con leche','taza','tazas',200], ['tostada','Pan de barra','Tostada','tostada','tostadas',50],
  ['huevo','Huevo','Huevo','huevo','huevos',55], ['yogur','Yogur natural','Yogur','yogur','yogures',125],
  ['platano','Plátano','Plátano','pieza','piezas',120], ['manzana','Manzana','Manzana','pieza','piezas',180],
  ['arroz','Arroz blanco cocido','Arroz','plato','platos',180], ['pollo','Pechuga de pollo','Pollo','filete','filetes',130],
  ['pasta','Pasta cocida','Pasta','plato','platos',220], ['ensalada','Ensalada variada en bolsa','Ensalada sin aliñar','plato','platos',120],
  ['lentejas','Lentejas cocidas','Lentejas','plato','platos',250], ['tortilla','Tortilla de patatas','Tortilla de patatas','trozo','trozos',130],
  ['salmon','Salmón','Salmón','filete','filetes',140], ['queso','Queso semicurado','Queso','ración','raciones',40],
  ['nueces','Nueces','Nueces','puñado','puñados',25], ['sandwich','Sándwich mixto','Sándwich mixto','sándwich','sándwiches',130]
];
const NU_ORDEN = {
  desayuno:'cafe tostada huevo yogur platano manzana queso sandwich nueces', merienda:'yogur manzana platano nueces cafe sandwich queso tostada huevo',
  comida:'arroz pollo ensalada pasta lentejas salmon tortilla huevo tostada', cena:'ensalada tortilla huevo salmon pollo queso arroz tostada yogur'
};
const nuFoto = (id, cls = '') => `<img class="${cls}" src="img/comida/${id}.webp" alt="" width="360" height="360">`;
const nuMealFoto = n => /desayuno/i.test(n) ? 'desayuno' : /merienda|media|tentempi|snack|recena/i.test(n) ? 'merienda' : /cena/i.test(n) ? 'cena' : 'comida';
// Aviso con «Deshacer».
function nuUndo(text, undo) {
  toast(text);
  const el = document.querySelector('#toast'), b = document.createElement('button');
  b.type = 'button'; b.textContent = 'Deshacer'; el.append(b); el.classList.add('act');
  const end = () => { el.classList.remove('on', 'act'); };
  b.onclick = () => { end(); undo(); render(); };
  clearTimeout(toast.t); toast.t = setTimeout(end, 6000);
}

// Una fila del diario: nombre y detalle a la izquierda, kcal a la derecha.
function nuRow(name, ing, m) {
  return `<span class="nu-text"><b>${esc(name)}</b>${ing ? `<small class="nu-ing">${esc(ing)}</small>` : ''}<small>${m ? nuMac(m) : 'Tócalo para apuntar cuánto has comido'}</small></span>${m ? `<span class="nu-kcal">${Nutricion.int(m.k)}<span class="nu-sr"> kcal</span></span>` : ''}`;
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
    const mine = entries.filter(x => x.meal === meal.n), extra = mine.filter(x => !refs.has(x.ref)), k = Nutricion.sum(mine).k;
    const pending = meal.items.filter(x => x.m && !entries.some(e => e.ref === x.ref));
    const row = (x, ing, m) => `<span class="nu-text"><b>${esc(x)}</b>${ing ? `<small>${esc(ing)}</small>` : ''}${m ? `<small class="nt-mac">${nuMac(m)}</small>` : '<small>Tócalo para apuntar cuánto has comido</small>'}</span>${m ? `<span class="nu-kcal">${nuNum(m.k)}<span class="nu-sr"> calorías</span></span>` : ''}`;
    return `<section class="nt-meal"><button class="nt-mh" data-nu="food" data-meal="${esc(meal.n)}" aria-label="Añadir a ${esc(meal.n)}">${nuFoto(nuMealFoto(meal.n))}<span><b>${esc(meal.n)}</b><small>${k ? `${nuNum(k)} calorías` : meal.items.length ? `${meal.items.length} ${meal.items.length === 1 ? 'plato' : 'platos'} en tu menú` : 'Sin apuntar'}</small></span><i>${uiIcon('add')}</i></button>
      ${meal.items.map(x => {
        const done = entries.find(e => e.ref === x.ref);
        return `<button class="nu-item ${done ? 'on' : ''}" data-nu="toggle" data-ref="${esc(x.ref)}" aria-pressed="${!!done}"><i class="nu-check">${done ? uiIcon('check') : ''}</i>${row(x.n, x.ing, done || x.m)}</button>`;
      }).join('')}
      ${extra.map(x => `<div class="nu-item on">${row(x.n, '', x)}<button class="nu-x" data-nu="remove" data-id="${esc(x.id)}" aria-label="Quitar ${esc(x.n)}">${uiIcon('trash')}</button></div>`).join('')}
      ${pending.length > 1 ? `<button class="gx-text" data-nu="all" data-meal="${esc(meal.n)}">He comido todo esto</button>` : ''}</section>`;
  }).join('');
  // Sin objetivo, dieta ni nada apuntado: solo la invitación a calcular y un botón para apuntar.
  const fresh = !goal.k && !entries.length && !plan.length, eaten = Nutricion.sum(entries), hour = new Date().getHours();
  const slot = hour < 11 ? 'desayuno' : hour < 16 ? 'comida' : hour < 19 ? 'merienda' : 'cena', nowMeal = (meals.find(x => nuMealFoto(x.n) === slot) || meals[0]).n;
  const add = `<button class="btn ${fresh ? 'ghost' : ''} wide" data-nu="food" data-meal="${esc(nowMeal)}">${fresh ? 'Solo apuntar lo que como' : `${uiIcon('add')} Añadir a ${esc(nowMeal.toLowerCase())}`}</button>`;
  const day = `<div class="nu-day"><button data-nu="day" data-n="-1" aria-label="Día anterior">${uiIcon('chevron')}</button><b aria-live="polite">${esc(label.charAt(0).toUpperCase() + label.slice(1))}</b><button data-nu="day" data-n="1" aria-label="Día siguiente" ${d === now ? 'disabled' : ''}>${uiIcon('chevron')}</button></div>`;
  if (fresh) return ['Nutrición', `${d === now ? '' : day}<div class="nt-new">${nuFoto('comida')}<h2>¿Cuánto deberías comer?</h2><p>Te lo calculamos en un minuto. Después, solo tienes que apuntar lo que comes.</p><button class="btn wide" data-nu="goals">Calcularlo</button>${add}</div>`];
  return ['Nutrición', `<div class="nt"><section class="nt-top">${day}${nuRing(eaten, goal)}${add}
      ${goal.k ? '' : '<button class="gx-text" data-nu="goals">Calcular cuánto debería comer</button>'}${nuMacros(eaten, goal)}</section>
    <div class="nt-meals">${week || !diet?.meals?.length ? '' : `<div class="nu-diet"><h2>${esc(diet.name)}</h2>${diet.notes ? `<p>${esc(diet.notes)}</p>` : ''}</div>`}${cards}</div>
    <section class="nt-more">${goal.k || week ? wkEntry() : ''}${S.diary?.length ? Pro.link('comer', 'target', 'Cómo estás comiendo', 'Tus medias y tu peso') : ''}
    <details class="more-opts"><summary>Más opciones</summary><button class="btn ghost wide" data-nu="goals">${goal.k ? 'Cambiar mi objetivo' : 'Poner un objetivo'}</button>${diet && !(week && !diet.meals?.length) ? `<button class="btn ghost wide" data-nu="drop">${diet.meals?.length ? 'Quitar esta dieta' : 'Quitar mi objetivo'}</button>` : ''}
    <p>Las calorías son aproximadas. Si tienes alergias, revisa las etiquetas.</p></details></section></div>`];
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
  const el = nuOpen(`Añadir a ${meal.toLowerCase()}`, '');
  if (!el) return;
  const box = el.querySelector('.mb-scroll'), {recent, all} = nuCatalog();
  let shown = [], query = '';
  const finish = x => { const ids = nuAdd([{...x, meal, ref:preset?.ref}]); nuClose(); render(); nuUndo(`Añadido a ${meal.toLowerCase()}`, () => nuRemove(ids)); };
  const comun = [...new Set([...NU_ORDEN[nuMealFoto(meal)].split(' '), ...NU_COMUN.map(x => x[0])])].flatMap(id => { const [, n, label, one, many, g] = NU_COMUN.find(x => x[0] === id), x = all.find(y => y.n === n); return x ? [{...x, food:true, label, por:[one, many, g]}] : []; });
  let full = false;

  // Productos de supermercado (Open Food Facts). Solo cuenta la última petición.
  const last = localStorage.getItem('forja-super') || ''; // el supermercado de la última vez sale el primero
  let shop = '', net = {items:[], next:0, state:'', sig:''}, ctrl = null, timer = 0;
  const chain = () => Alimentos.SUPERS.find(x => x[0] === shop)?.[1];
  const stop = () => { clearTimeout(timer); ctrl?.abort(); ctrl = null; };
  el.addEventListener('close', stop);

  function search() {
    const chip = ([key, name]) => `<button type="button" class="chip ${key === shop ? 'on' : ''}" data-shop="${key}" aria-pressed="${key === shop}">${esc(name)}</button>`;
    const shops = [...Alimentos.SUPERS].sort((a, b) => (b[0] === last) - (a[0] === last));
    box.innerHTML = `<input class="field" type="search" autocomplete="off"><div class="nu-shops" role="group" aria-label="Supermercado">${[['', 'Todos'], ...shops].map(chip).join('')}</div><div data-home></div><div data-list></div><button class="btn ghost wide" type="button" data-hand>Escribirlo a mano</button>`;
    const input = box.querySelector('input');
    input.value = query;
    input.addEventListener('input', () => { query = input.value; ask(350); });
    choose(shop);
    const on = box.querySelector('.nu-shops .on'), bar = on.parentElement;
    bar.scrollLeft = on.offsetLeft - bar.offsetLeft - 60;
  }
  function choose(key) {
    shop = key;
    if (key) localStorage.setItem('forja-super', key);
    for (const b of box.querySelectorAll('[data-shop]')) { b.classList.toggle('on', b.dataset.shop === key); b.setAttribute('aria-pressed', b.dataset.shop === key); }
    const input = box.querySelector('input');
    input.placeholder = key ? `Buscar en ${chain()}` : 'Buscar otra comida';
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
  const row = (x, i) => `<button class="nt-row" type="button" data-pick="${i}" ${x.id ? 'data-net' : ''}><span><b>${esc(x.n)}</b><small>${nuNum(x.m.k)} calorías${x.food ? ' por 100 g' : x.recent ? '' : ' por ración'}</small></span>${uiIcon('chevron')}</button>`;
  function list() {
    const target = box.querySelector('[data-list]');
    if (!target) return;
    const words = Recetas.plain(query).split(/\s+/).filter(Boolean);
    const hit = x => { const n = Recetas.plain(x.n); return words.every(w => n.includes(w)); };
    const first = x => { const n = Recetas.plain(x.n); return n.startsWith(words[0]) ? 0 : n.includes(' ' + words[0]) ? 1 : 2; };
    // Con un supermercado elegido solo salen sus productos.
    const home = !shop && !words.length, top = box.querySelector('[data-home]');
    top.innerHTML = home ? `${recent.length ? `<h3 class="nt-h">Lo último que comiste</h3>${recent.slice(0, 3).map((x, i) => row(x, `r${i}`)).join('')}` : ''}<h3 class="nt-h">Lo más habitual</h3><div class="nt-quick">${comun.slice(0, full ? 99 : 8).map((x, i) => `<button type="button" data-pick="f${i}">${esc(x.label)}</button>`).join('')}${full ? '' : '<button type="button" data-full>Ver más</button>'}</div>` : '';
    const old = shop ? [] : words.length ? recent.filter(hit) : [];
    const rest = shop ? [] : words.length ? all.filter(hit).sort((a, b) => first(a) - first(b)).slice(0, 40) : [];
    shown = [...old, ...rest, ...net.items];
    const part = (title, items, from) => items.length ? `<h3 class="nt-h">${title}</h3>${items.map((x, i) => row(x, i + from)).join('')}` : '';
    const where = shop ? `Productos de ${esc(chain())}` : 'Productos de supermercado';
    let foot = '';
    if (net.state === 'load') foot = '<p class="muted" role="status">Buscando productos…</p>';
    else if (net.state === 'error') foot = `<p class="muted" role="status">No he podido cargar los productos. Revisa la conexión.</p><button class="btn sm ghost mb-full" type="button" data-more>Reintentar</button>`;
    else if (net.next) foot = '<button class="btn sm ghost mb-full" type="button" data-more>Ver más productos</button>';
    if (net.state === 'ok' && !net.items.length) foot = (shop ? `<p class="muted" role="status">No encuentro ese producto en ${esc(chain())}. Prueba con otra palabra o escríbelo a mano.</p><button class="btn sm ghost mb-full" type="button" data-shop="">Buscar en todos</button>` : '') + foot;
    if (net.items.length) foot += '<p class="nu-source">Datos de <a href="https://es.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a> (ODbL), una base abierta: compara con la etiqueta.</p>';
    target.innerHTML = (part('Recientes', old, 0) + part(words.length ? 'Resultados' : 'Alimentos', rest, old.length) + part(where, net.items, old.length + rest.length) + foot)
      || (home ? '' : '<p class="muted">No encuentro ese alimento. Puedes escribirlo a mano con los datos de la etiqueta.</p>');
    if (!home && !shop && !shown.length && net.state === 'ok') target.insertAdjacentHTML('afterbegin', '<p class="muted" role="status">No encuentro ese alimento. Puedes escribirlo a mano con los datos de la etiqueta.</p>');
  }
  function amount(x) {
    let mode = x.por ? 'p' : x.food ? x.unit ? 'u' : 'g' : 'r';
    const names = {p:x.por, u:['unidad', 'unidades'], g:['gramo', 'gramos'], r:['ración', 'raciones']}, by = {p:.5, u:1, g:10, r:.5};
    const each = {p:x.por?.[2], u:x.unit}, value = {p:'1', u:'1', g:String(x.por?.[2] || 100), r:'1'};
    const main = mode, show = v => String(v).replace('.', ',');
    const result = () => {
      const q = Nutricion.dec(value[mode]);
      if (!q || q > (mode === 'g' ? 5000 : 50)) return null;
      const s = mode === 'g' ? q / 100 : each[mode] ? q * each[mode] / 100 : q, name = x.label || x.n;
      const n = mode === 'g' ? `${name} (${show(q)} g)` : mode === 'r' ? q === 1 ? name : `${name} × ${show(q)}` : `${name} (${show(q)} ${mode === 'u' ? 'ud.' : names.p[+(q > 1)]})`;
      return {n, k:x.m.k*s, p:x.m.p*s, c:x.m.c*s, f:x.m.f*s};
    };
    const paint = () => {
      const m = result(), q = Nutricion.dec(value[mode]);
      box.querySelector('.nt-kcal').innerHTML = m ? `<b>${nuNum(m.k)}</b> calorías<small>${nuMac(m)}</small>` : 'Escribe una cantidad válida.';
      box.querySelector('.nt-step span').textContent = names[mode][+(q !== null && q !== 1 && !(q < 1))] + (each[mode] ? ` de ${nuNum(each[mode])} g` : '');
      box.querySelector('[type=submit]').disabled = !m;
    };
    const draw = () => {
      const other = mode === 'g' ? main !== 'g' && main !== 'r' ? main : '' : mode === 'r' ? '' : 'g';
      box.innerHTML = `<form class="nt-amount" novalidate><h2>${esc(x.label || x.n)}</h2>${x.ing ? `<p>${esc(x.ing)}</p>` : ''}
        <div class="nt-step"><button type="button" data-by="-1" aria-label="Menos">−</button><label><input name="q" inputmode="decimal" autocomplete="off" maxlength="6" aria-label="Cantidad" value="${show(value[mode])}"><span></span></label><button type="button" data-by="1" aria-label="Más">+</button></div>
        <p class="nt-kcal" aria-live="polite"></p>
        <div class="nt-foot"><button class="btn wide" type="submit">Añadir a ${esc(meal.toLowerCase())}</button><button class="gx-text" type="button" data-back>Elegir otra comida</button>${other ? `<button class="gx-text" type="button" data-mode="${other}">${other === 'g' ? 'Poner los gramos' : `Contar por ${names[other][1]}`}</button>` : ''}</div></form>`;
      box.scrollTop = 0;
      box.querySelector('input').addEventListener('input', e => { value[mode] = e.target.value; paint(); });
      box.querySelector('input').addEventListener('focus', e => e.target.select());
      paint();
    };
    box.onsubmit = e => { e.preventDefault(); const m = result(); if (m) finish(m); };
    box.onclick = e => {
      const b = e.target.closest('button');
      if (b?.dataset.by) {
        const now = Nutricion.dec(value[mode]) || 0, step = by[mode];
        value[mode] = String(Math.max(step, Math.min(mode === 'g' ? 5000 : 50, Math.round((now + step * b.dataset.by) * 100) / 100)));
        box.querySelector('input').value = show(value[mode]); paint();
      } else if (b?.dataset.mode) { mode = b.dataset.mode; draw(); }
      else if (b && 'back' in b.dataset) start();
    };
    draw();
  }
  function hand(name = '') {
    box.innerHTML = `<form novalidate>${nuField('n', 'Nombre', name.slice(0, 80), 'text')}<div class="nu-grid">${nuField('k', 'Calorías')}${nuField('p', 'Proteínas (g)')}${nuField('c', 'Hidratos (g)')}${nuField('f', 'Grasas (g)')}</div>
      <p class="muted">Con el nombre y las calorías basta. Pon lo que has comido, no lo de 100 g.</p><p class="mb-msg bad" role="alert"></p>
      <button class="btn wide" type="submit">Añadir</button><button class="btn wide ghost" type="button" data-back>Buscar en la lista</button></form>`;
    box.onclick = e => { if (e.target.closest('[data-back]')) start(); };
    box.onsubmit = e => {
      e.preventDefault();
      const form = e.target.elements, n = form.n.value.trim(), v = {};
      let bad = '';
      for (const key of ['p','c','f','k']) { const raw = form[key].value.trim(); v[key] = raw ? Nutricion.dec(raw) : 0; if (v[key] === null || v[key] > (key === 'k' ? 9999 : 999)) bad = 'Revisa las cantidades: solo números.'; }
      if (!bad && !form.k.value.trim()) v.k = 4*v.p + 4*v.c + 9*v.f;
      if (!n) bad = 'Escribe el nombre.'; else if (!bad && !v.k) bad = 'Escribe las calorías.';
      if (bad) { box.querySelector('.mb-msg').textContent = bad; return; }
      finish({n, ...v});
    };
    box.querySelector(name ? '[name=k]' : '[name=n]').focus();
  }
  function start() {
    box.onsubmit = null;
    box.onclick = e => {
      const pick = e.target.closest('[data-pick]'), store = e.target.closest('[data-shop]');
      if (store) choose(store.dataset.shop);
      else if (e.target.closest('[data-more]')) { const page = net.next || 1; if (net.state !== 'load') more(page); if (!net.items.length) list(); }
      else if (e.target.closest('[data-full]')) { full = true; list(); }
      else if (pick) { const id = pick.dataset.pick; amount(id[0] === 'f' ? comun[id.slice(1)] : id[0] === 'r' ? recent[id.slice(1)] : shown[id]); }
      else if (e.target.closest('[data-hand]')) hand(query.trim());
    };
    search();
  }
  if (preset) hand(preset.n); else start();
}

/* Calculadora de calorías compartida por los objetivos y el menú semanal. Rellena k, p, c y f del formulario. */
function nuCalcHtml() {
  return `<details class="wk-calc"><summary>¿No sabes cuántas calorías necesitas?</summary>${nuCalcFields()}</details>`;
}
function nuCalcFields() {
  const kg = [...S.body].filter(x => x.peso).sort((a, b) => b.t - a.t)[0]?.peso;
  return `<div class="nu-grid"><label class="nu-field"><span>Sexo</span><select class="field" name="sex"><option value="m">Hombre</option><option value="w">Mujer</option></select></label>${nuField('age', 'Edad', '', 'numeric')}${nuField('height', 'Altura (cm)', '', 'numeric')}${nuField('weight', 'Peso (kg)', kg ? String(kg).replace('.', ',') : '')}</div>
      <label class="nu-field"><span>Actividad</span><select class="field" name="activity">${Semana.ACTIVITY.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
      <label class="nu-field"><span>Qué buscas</span><select class="field" name="goal"><option value="lose">Perder grasa</option><option value="keep" selected>Mantenerme</option><option value="gain">Ganar músculo</option></select></label>
      <p class="mb-msg bad" role="alert" data-calcmsg></p><button type="button" class="btn sm ghost" data-calc>Calcular</button>
      <p class="muted">Es una estimación. Si estás embarazada o tienes una enfermedad, pregunta antes a tu médico.</p>`;
}
function nuCalc(form) {
  const val = n => Nutricion.dec(form.elements[n].value), out = form.querySelector('[data-calcmsg]'), age = val('age'), height = val('height'), weight = val('weight');
  out.textContent = !(age >= 18 && age <= 90) ? 'Pon una edad entre 18 y 90 años.' : !(height >= 130 && height <= 220) ? 'Pon la altura en centímetros, entre 130 y 220.' : !(weight >= 35 && weight <= 250) ? 'Pon el peso en kilos, entre 35 y 250.' : '';
  if (out.textContent) return;
  const r = Semana.estimate({sex:form.elements.sex.value, age, height, weight, activity:+form.elements.activity.value, goal:form.elements.goal.value});
  for (const [n, x] of [['k', r.kcal], ['p', r.p], ['c', r.c], ['f', r.f]]) form.elements[n].value = x;
  const box = form.querySelector('.wk-calc');
  if (box) { box.open = false; form.elements.k.focus(); toast(`Calculado: ${wkInt(r.kcal)} calorías al día`); }
  return r;
}
function nuGoalsDialog() {
  const diet = nuDiet(), goal = Nutricion.goalsOf(diet), show = x => x ? String(Math.round(x)) : '';
  const own = `<div class="nu-grid">${nuField('k', 'Calorías', show(goal.k), 'numeric')}${nuField('p', 'Proteínas (g)', show(goal.p), 'numeric')}${nuField('c', 'Hidratos (g)', show(goal.c), 'numeric')}${nuField('f', 'Grasas (g)', show(goal.f), 'numeric')}</div>
    <p class="mb-msg bad" role="alert" data-msg></p><button class="btn wide" type="submit">Guardar</button>`;
  const el = goal.k ? nuOpen('Tu objetivo', `<form novalidate>${diet?.meals?.length ? '<p class="muted">Tu entrenador ha fijado este objetivo. Si lo cambias, solo cambia en tu diario.</p>' : ''}${own}${nuCalcHtml()}</form>`)
    : nuOpen('¿Cuánto deberías comer?', `<form class="nt-calc" novalidate><div data-ask>${nuCalcFields()}</div><div class="nt-res" data-res hidden></div><details class="more-opts"><summary>Prefiero poner mis números</summary>${own}</details></form>`);
  if (!el) return;
  el.querySelector('[data-calc]').addEventListener('click', () => {
    const r = nuCalc(el.querySelector('form')), res = el.querySelector('[data-res]');
    if (!r || !res) return;
    el.querySelector('[data-ask]').hidden = true; res.hidden = false;
    res.innerHTML = `<p>Come unas</p><b>${nuNum(r.kcal)}</b><p>calorías al día</p><small>${nuMac(r)}</small><button class="btn wide" type="submit">Empezar</button><button class="gx-text" type="button" data-redo>Cambiar mis datos</button>`;
    res.querySelector('[data-redo]').onclick = () => { res.hidden = true; el.querySelector('[data-ask]').hidden = false; };
    res.querySelector('.btn').focus();
  });
  el.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    const v = {};
    for (const key of ['k','p','c','f']) { const raw = e.target.elements[key].value.trim(); v[key] = raw ? Nutricion.dec(raw) : 0; }
    if (Object.values(v).includes(null) || v.k > 9999 || Math.max(v.p, v.c, v.f) > 999 || !(v.k || v.p || v.c || v.f)) { el.querySelector('[data-msg]').textContent = 'Escribe al menos un objetivo, solo con números.'; return; }
    S.diet = {...(diet || {id:'own', name:'Mi objetivo', meals:[], notes:''}), kcal:v.k, p:v.p, c:v.c, f:v.f, u:Date.now()};
    save(); nuClose(); render(); toast('Objetivo guardado');
  });
}

// El desglose sigue abierto o cerrado al repintar.
if (typeof document !== 'undefined') document.addEventListener('toggle', e => { if (e.target.classList?.contains('nt-macros')) V.macros = e.target.open; }, true);
if (typeof document !== 'undefined') document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-nu]');
  if (!b) return;
  const {nu, ref, id, meal, n} = b.dataset, plan = nuPlan(nuToday()), entries = nuEntries(nuToday());
  if (nu === 'open') { nuDay = null; return go('nutricion'); }
  if (nu === 'food') return nuFoodDialog(meal);
  if (nu === 'goals') return nuGoalsDialog();
  if (nu === 'day') { const next = Nutricion.shift(nuToday(), +n); nuDay = next >= today() ? null : next; }
  if (nu === 'remove') { const x = entries.find(y => y.id === id); nuRemove([id]); if (x) nuUndo('Quitado', () => { S.diary = [...S.diary, {...x, id:uid(), u:Date.now()}]; save(); }); }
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
