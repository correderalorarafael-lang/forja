// Menú semanal automático y lista de la compra. Usa el recetario de recetas.js.
const Semana = (() => {
  const R = typeof Recetas !== 'undefined' ? Recetas : require('./recetas.js');
  const DAYS = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
  const SECTIONS = [
    ['Carne y fiambre','pollo pavo ternera picada lomo jamon fiambre'],
    ['Pescado y marisco','salmon merluza bacalao atun atunf sardinas dorada gambas calamar mejillon'],
    ['Huevos, lácteos y bebidas vegetales','huevo claras leche griego batido reques burgos mozza parme feta bsoja'],
    ['Proteína vegetal','tofu tempeh texturi seitan edamame'],
    ['Fruta y verdura','patata boniato brocoli espinaca tomate pimiento cebolla calab champi zanah lechuga pepino judias esparr berenj platano manzana fresas arand naranja kiwi pina aguacate datil'],
    ['Cereales, pan y legumbres','arroz arrozi pasta pastai avena quinoa cuscus pani pan tarroz wrap tmaiz garban lentejas alubias guisan hummus'],
    ['Despensa','triturado maiz aceite aceituna nueces almendra anacardo cacah chia miel choco coco salsoja whey guisprot']
  ].map(([n,keys])=>[n,keys.split(' ')]);
  // Peso medio aproximado de una pieza, para orientar en la tienda.
  const PIECE = {platano:['plátano','plátanos',100],manzana:['manzana','manzanas',180],naranja:['naranja','naranjas',180],kiwi:['kiwi','kiwis',75],tomate:['tomate','tomates',120],
    cebolla:['cebolla','cebollas',150],pimiento:['pimiento','pimientos',160],calab:['calabacín','calabacines',250],zanah:['zanahoria','zanahorias',80],pepino:['pepino','pepinos',250],
    berenj:['berenjena','berenjenas',300],aguacate:['aguacate','aguacates',150],patata:['patata','patatas',170],boniato:['boniato','boniatos',250]};
  const LIQUID = new Set(['leche','bsoja','coco']);
  const KCAL = [1200,4500];
  // Con pocas comidas no caben muchas calorías en raciones normales.
  const minMeals = kcal => kcal>4000?5:kcal>3200?4:3;

  // Fechas 'AAAA-MM-DD' a mediodía UTC: sin saltos por cambio de hora.
  const utc = d => new Date(d+'T12:00:00Z');
  const shift = (d,n) => { const x=utc(d); x.setUTCDate(x.getUTCDate()+n); return x.toISOString().slice(0,10); };
  const dayIx = d => (utc(d).getUTCDay()+6)%7;
  const monday = d => shift(d,-dayIx(d));

  const main = id => R.BY_ID.get(id).ing[0][0];
  const isExtra = id => R.BY_ID.get(id).slots.includes('x');
  const itemsOf = day => day ? day.meals.flatMap(m=>m.items) : [];

  // Lo que «cuesta» repetir plato o ingrediente principal respecto a los demás días.
  const VEGANISH=new Set(['tofu-arroz','seitan-patata','tempeh-quinoa','tofu-boniato','batido-guisante','yogur-soja','gachas-veganas','tostada-tofu','ex-guisante']);
  function costOf(others,near,cfg) {
    const odd=id=>cfg.diet!=='veg'&&cfg.diet!=='vegan'&&VEGANISH.has(id)?.08:0; // quien come de todo rara vez los quiere
    const dishes=new Map(), mains=new Map(), nearDish=new Set(), nearMain=new Set();
    others.forEach(day=>itemsOf(day).forEach(({id})=>{
      dishes.set(id,(dishes.get(id)||0)+1);
      if (!isExtra(id)) mains.set(main(id),(mains.get(main(id))||0)+1);
    }));
    near.forEach(day=>itemsOf(day).forEach(({id})=>{ nearDish.add(id); if (!isExtra(id)) nearMain.add(main(id)); }));
    return (id,slot) => {
      const big=slot==='c'||slot==='n', n=dishes.get(id)||0;
      if (isExtra(id)) return n*.02+(nearDish.has(id)?.04:0)+odd(id);
      return odd(id)+n*(big?.12:.05)+(nearDish.has(id)?.2:0)+(big?(mains.get(main(id))||0)*.04+(nearMain.has(main(id))?.1:0):0);
    };
  }
  const costMeals = (one,meals) => meals.reduce((a,m)=>a+m.items.reduce((b,x)=>b+one(x.id,m.slot),0),0);

  // Genera los días desde `from` (0 = lunes). Los anteriores quedan a null.
  // keep: días ya hechos que se conservan. before: domingo de la semana anterior.
  function make(cfg,{from=0,keep=[],before=null}={}) {
    const days=Array.from({length:7},(_,i)=>keep[i]||null);
    for (let i=from;i<7;i++) {
      if (keep[i]) continue;
      const others=days.filter(Boolean), near=[i?days[i-1]:before,days[i+1]].filter(Boolean);
      const one=costOf(others,near,cfg), r=R.suggest(cfg,meals=>costMeals(one,meals));
      if (r.error) return {error:'Con estas restricciones no hay platos suficientes en el recetario para completar todas las comidas. Quita alguna restricción o algún alimento de la lista.'};
      days[i]={meals:r.meals.map(m=>({n:m.n,slot:m.slot,items:m.items.map(x=>({id:x.id,s:Math.round(x.s*1000)/1000}))}))};
    }
    return {days};
  }
  const redo = (cfg,days,i,before) => {
    const keep=days.slice(); keep[i]=null;
    const r=make(cfg,{from:i,keep:keep.map((d,j)=>j===i?null:d||{meals:[]}),before});
    if (r.error) return r;
    return {days:days.map((d,j)=>j===i?r.days[i]:d)};
  };

  // Alternativas para un plato, con la cantidad ajustada para que el día siga cuadrando.
  function options(days,di,mi,ii,cfg,max=12) {
    const meals=days[di].meals, item=meals[mi].items[ii], slot=isExtra(item.id)?'x':meals[mi].slot;
    const used=new Set(itemsOf(days[di]).map(x=>x.id)), now=R.macros(item);
    const one=costOf(days.filter((d,j)=>d&&j!==di),[days[di-1],days[di+1]].filter(Boolean),cfg);
    const rest=R.add(meals.flatMap((m,a)=>m.items.filter((_,b)=>a!==mi||b!==ii)).map(R.macros));
    const all=R.DISHES.filter(d=>d.slots.includes(slot)&&!used.has(d.id)&&!R.conflict(d,cfg)).map(d=>{
      const base=R.fit(d.id,now.k).s; let best=null;
      for (let q=-6;q<=6;q++) {
        const x={id:d.id,s:Math.round(R.clamp(base+q*.05,.6,1.9)*1000)/1000}, m=R.macros(x);
        const e=R.error(R.add([rest,m]),cfg)+.4*Math.abs(m.k-now.k)/Math.max(now.k,1);
        if (!best||e<best.e-1e-9) best={item:x,m,e,dev:(rest.k+m.k)/cfg.kcal-1};
      }
      return {item:best.item,m:best.m,dev:best.dev,e:best.e+one(d.id,meals[mi].slot)};
    }).sort((a,b)=>a.e-b.e);
    // Primero, y casi siempre solo, los que mantienen el día en sus calorías.
    const limit=Math.max(.07,Math.abs((rest.k+now.k)/cfg.kcal-1)+.005), good=all.filter(x=>Math.abs(x.dev)<=limit);
    return (good.length>=4?good:[...good,...all.filter(x=>!good.includes(x)).slice(0,4-good.length)]).slice(0,max);
  }

  // Gramos por alimento: suma exacta de las cantidades que se ven en el menú.
  function need(days) {
    const sum={};
    days.forEach(day=>itemsOf(day).forEach(({id,s})=>R.BY_ID.get(id).ing.forEach(([k,g])=>{ sum[k]=(sum[k]||0)+R.grams(k,g,s); })));
    return sum;
  }
  const num = (v,d=2) => v.toLocaleString('es-ES',{maximumFractionDigits:d});
  function amount(k,g) {
    const unit=R.FOODS[k][5];
    if (unit) { const n=Math.ceil(g/unit-1e-9); return `${n} ${n===1?'unidad':'unidades'}`; }
    const [small,large]=LIQUID.has(k)?['ml','l']:['g','kg'];
    return g>=1000?`${num(Math.ceil(g/10)/100)} ${large}`:`${num(Math.ceil(g),0)} ${small}`;
  }
  function pieces(k,g) {
    const p=PIECE[k]; if (!p) return '';
    const n=Math.max(1,Math.ceil(g/p[2]-.15)); return `unas ${n} piezas`.replace(/^unas 1 piezas$/,'1 pieza aprox.');
  }
  function shopping(days,bought={}) {
    const sum=need(days);
    return SECTIONS.map(([n,keys])=>({n,items:keys.filter(k=>sum[k]).map(k=>{
      const have=bought[k]||0, done=have>=sum[k];
      return {k,n:R.FOODS[k][0],g:sum[k],text:amount(k,sum[k]),hint:pieces(k,sum[k]),done,missing:!done&&have>0?amount(k,sum[k]-have):''};
    }).sort((a,b)=>a.n.localeCompare(b.n,'es'))})).filter(s=>s.items.length);
  }
  const listText = days => shopping(days).map(s=>s.n.toUpperCase()+'\n'+s.items.map(x=>`- ${x.n}: ${x.text}${x.hint?` (${x.hint})`:''}`).join('\n')).join('\n\n');

  // El día del menú con la forma que usa el diario de Nutrición.
  function planMeals(day,date) {
    return day.meals.map((m,mi)=>({n:m.n,items:m.items.map(x=>{ const v=R.macros(x); return {ref:`w:${date}:${mi}:${x.id}`,n:R.nameOf(x),ing:R.ingredients(x),m:{k:v.k,p:v.p,c:v.c,f:v.f}}; })}));
  }
  // La semana guardada que toca en esa fecha, o null.
  const dayOf = (week,date) => week?.weeks?.[monday(date)]?.days?.[dayIx(date)] || null;

  // Descarta lo que no se entienda (copia antigua, plato retirado) y las semanas viejas.
  function clean(week,now) {
    if (!week || typeof week!=='object') return null;
    const oldest=shift(monday(now),-28), weeks={};
    for (const [mon,w] of Object.entries(week.weeks||{})) {
      if (!/^\d{4}-\d\d-\d\d$/.test(mon) || mon<oldest || !Array.isArray(w?.days)) continue;
      const days=Array.from({length:7},(_,i)=>{
        const d=w.days[i];
        const ok=d&&Array.isArray(d.meals)&&d.meals.length&&d.meals.every(m=>m&&typeof m.n==='string'&&Array.isArray(m.items)&&m.items.length&&m.items.every(x=>x&&R.BY_ID.has(x.id)&&x.s>=.6&&x.s<=1.9));
        return ok?d:null;
      });
      if (days.some(Boolean)) weeks[mon]={days,bought:w.bought&&typeof w.bought==='object'?w.bought:{}};
    }
    return {...week,weeks};
  }

  // Necesidades aproximadas (Mifflin-St Jeor). goal: 'lose' | 'keep' | 'gain'.
  const ACTIVITY = [['1.35','Poco: trabajo sentado'],['1.5','Entreno 1-3 días'],['1.65','Entreno 4-5 días'],['1.8','Entreno casi a diario o trabajo físico']];
  function estimate({sex,age,height,weight,activity,goal}) {
    const base=10*weight+6.25*height-5*age+(sex==='m'?5:-161), keep=base*activity;
    const want=keep*(goal==='lose'?.82:goal==='gain'?1.1:1);
    const kcal=Math.min(KCAL[1],Math.max(sex==='m'?1500:KCAL[0],Math.round(want/10)*10));
    // Con mucho sobrepeso, la proteína se calcula sobre un peso de referencia (IMC 27).
    const ref=Math.min(weight,27*(height/100)**2);
    const p=Math.min(Math.round(ref*(goal==='lose'?2:1.8)),Math.round(kcal*.35/4)), f=Math.round(kcal*.28/9);
    return {kcal,p,f,c:Math.round((kcal-4*p-9*f)/4)};
  }
  // Completa los macros que falten y comprueba que casan con las calorías.
  function goals({kcal,p,c,f}) {
    if (!(kcal>=KCAL[0]&&kcal<=KCAL[1])) return {error:`Las calorías deben estar entre ${num(KCAL[0])} y ${num(KCAL[1])}.`};
    const given=[p,c,f].filter(Boolean).length;
    if (given===3) {
      const k=4*p+4*c+9*f;
      if (Math.abs(k-kcal)/kcal>.1) return {error:`Esos macros suman ${num(Math.round(k))} kcal, no ${num(kcal)}. Corrige uno de los datos o deja un macro vacío y lo calculo yo.`};
      return {kcal,p,c,f};
    }
    if (!p) p=f&&c?Math.round((kcal-9*f-4*c)/4):Math.round(kcal*.25/4);
    if (!f) f=c?Math.round((kcal-4*p-4*c)/9):Math.round(kcal*.28/9);
    if (!c) c=Math.round((kcal-4*p-9*f)/4);
    if (p<30||f<20||c<20) return {error:'Con esas calorías, los macros no cuadran. Baja alguno o déjalos vacíos y los calculo yo.'};
    return {kcal,p,c,f};
  }
  // Días que se alejan más de un 7 % de las calorías pedidas.
  const off = (days,cfg) => days.flatMap((d,i)=>d&&Math.abs(R.totals(d.meals).k-cfg.kcal)/cfg.kcal>.07?[i]:[]);

  return {DAYS,SECTIONS,ACTIVITY,KCAL,minMeals,shift,dayIx,monday,make,redo,options,need,amount,shopping,listText,planMeals,dayOf,clean,estimate,goals,off,num};
})();
if (typeof module !== 'undefined') module.exports = Semana;


/* ---------- Pantalla: Nutrición › Menú semanal ---------- */
const WK_EMPTY = {diet:'omni', exclude:[], dislikes:'', count:4};
const wkWeek = () => Semana.clean(S.week, today());
const wkDate = (d, o = {day:'numeric', month:'short'}) => new Date(d + 'T12:00').toLocaleDateString('es-ES', o);
const wkInt = v => Semana.num(Math.round(v), 0);
// El menú manda salvo que haya una dieta del entrenador distinta de la que había al crearlo.
const wkApplies = () => { const diet = nuDiet(); return !diet?.meals?.length || diet.id === S.week?.base; };
const wkEaten = date => new Set(nuEntries(date).map(x => x.ref).filter(r => r?.startsWith(`w:${date}:`)));

function wkSave(patch) {
  S.week = {...(wkWeek() || {weeks:{}}), ...patch, u:Date.now()};
  save();
}
function wkSaveWeek(mon, value, patch = {}) {
  const weeks = {...(wkWeek()?.weeks || {})};
  if (value) weeks[mon] = value; else delete weeks[mon];
  wkSave({...patch, weeks});
}
// Qué semana y qué día se están viendo.
function wkView() {
  const week = wkWeek(), now = today(), cur = Semana.monday(now), next = Semana.shift(cur, 7), has = m => !!week?.weeks[m];
  const auto = !has(cur) && (has(next) || Semana.dayIx(now) === 6) ? next : cur;
  const mon = V.wk === cur || V.wk === next ? V.wk : auto;
  const data = week?.weeks[mon] || null, days = data?.days || [], ix = Semana.dayIx(now);
  let di = V.wd;
  if (!days[di]) di = mon === cur && days[ix] ? ix : days.findIndex(Boolean);
  return {week, now, cur, next, mon, data, days, di, date:di >= 0 ? Semana.shift(mon, di) : null, before:week?.weeks[Semana.shift(mon, -7)]?.days[6] || null};
}

function pSemana() {
  const v = wkView(), {week, now, cur, next, mon, data} = v, diet = nuDiet();
  const range = `${wkDate(mon)} – ${wkDate(Semana.shift(mon, 6))}`;
  const head = `<div class="wk-seg" role="group" aria-label="Semana">${[[cur, 'Esta semana'], [next, 'Próxima semana']].map(([m, n]) => `<button data-wk="week" data-v="${m}" aria-pressed="${m === mon}" class="${m === mon ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  if (!data) return ['Menú semanal', `${head}
    <section class="card wk-start"><span class="wk-ico">${uiIcon('target')}</span><h2>Tu semana de comidas, hecha</h2>
    <p class="muted">Dime tus calorías y lo que no comes. Preparo el menú ${mon === cur && now !== mon ? 'desde hoy hasta el domingo' : 'de lunes a domingo'} y la lista de la compra con las cantidades sumadas.</p>
    <button class="btn wide" data-wk="setup">Crear mi menú</button><small class="muted">${range}</small></section>`];
  const cfg = week.cfg, goal = Nutricion.goalsOf(diet), notes = [];
  if (!wkApplies()) notes.push(`<div class="wk-note"><p>Tu dieta activa es «${esc(diet.name)}», así que en el diario sale esa y no este menú.</p><button class="btn sm ghost" data-wk="use">Usar este menú</button></div>`);
  else if (cfg && ['k', 'p', 'c', 'f'].some(x => goal[x] && Math.round(goal[x]) !== Math.round(cfg[x === 'k' ? 'kcal' : x]))) notes.push('<div class="wk-note"><p>Tus objetivos han cambiado desde que se hizo este menú.</p><button class="btn sm ghost" data-wk="setup">Rehacer el menú</button></div>');
  const list = V.wt === 'list';
  return ['Menú semanal', `${head}${notes.join('')}
    <div class="wk-tabs" role="group" aria-label="Vista"><button data-wk="view" data-v="menu" aria-pressed="${!list}" class="${list ? '' : 'on'}">Menú</button><button data-wk="view" data-v="list" aria-pressed="${list}" class="${list ? 'on' : ''}">Lista de la compra</button></div>
    ${list ? wkList(v) : wkMenu(v)}`];
}

function wkMenu({week, now, mon, days, di, date}) {
  const cfg = week.cfg, day = days[di], past = date < now, eaten = wkEaten(date), sum = Recetas.totals(day.meals);
  const bad = cfg ? Semana.off(days, cfg).includes(di) : false;
  const pick = Semana.DAYS.map((n, i) => `<button data-wk="day" data-v="${i}" class="${i === di ? 'on' : ''}" aria-pressed="${i === di}" aria-label="${n} ${wkDate(Semana.shift(mon, i))}${days[i] ? '' : ', sin menú'}" ${days[i] ? '' : 'disabled'}><small>${n === 'Miércoles' ? 'X' : n[0]}</small><b>${+Semana.shift(mon, i).slice(8)}</b></button>`).join('');
  const meals = day.meals.map((m, mi) => `<section class="card nu-meal"><div class="nu-mh"><h3>${esc(m.n)}</h3><span class="nu-kcal">${wkInt(Recetas.totals([m]).k)} kcal</span></div>
    ${m.items.map((x, ii) => { const done = eaten.has(`w:${date}:${mi}:${x.id}`); return `<div class="wk-dish">${nuRow(Recetas.nameOf(x), Recetas.ingredients(x), Recetas.macros(x))}${done ? `<span class="wk-done">${uiIcon('check')} Comido</span>` : past ? '' : `<button class="mb-pick" data-wk="swap" data-mi="${mi}" data-ii="${ii}" aria-label="Cambiar ${esc(Recetas.nameOf(x))}">Cambiar</button>`}</div>`; }).join('')}</section>`).join('');
  return `<div class="wk-days" role="group" aria-label="Día">${pick}</div>
    <div class="wk-sum"><h2>${Semana.DAYS[di]}${date === now ? ' · hoy' : ''}</h2><p><b>${wkInt(sum.k)}</b>${cfg ? ` de ${wkInt(cfg.kcal)}` : ''} kcal</p>
    <small class="muted">Proteína ${wkInt(sum.p)}${cfg ? `/${wkInt(cfg.p)}` : ''} g · Carbohidratos ${wkInt(sum.c)}${cfg ? `/${wkInt(cfg.c)}` : ''} g · Grasas ${wkInt(sum.f)}${cfg ? `/${wkInt(cfg.f)}` : ''} g</small>
    ${bad ? '<p class="wk-warn">Este día se aleja de tus calorías. Cambia algún plato o pide otro día distinto.</p>' : ''}</div>
    ${meals}
    <div class="nu-tools">${date <= now && wkApplies() ? '<button class="btn sm" data-wk="log">Anotar lo que he comido</button>' : ''}${past || eaten.size || !cfg ? '' : '<button class="btn sm ghost" data-wk="redo">Otro día distinto</button>'}</div>
    <p class="nu-note">Pesos en crudo, salvo que el plato diga otra cosa.${cfg?.exclude?.length || cfg?.dislikes ? ' El filtro mira los ingredientes del recetario; con alergias, revisa siempre las etiquetas.' : ''}</p>
    <div class="nu-tools"><button class="btn sm ghost" data-wk="setup">Rehacer el menú</button><button class="btn sm ghost" data-wk="drop">Borrar menú</button></div>`;
}

function wkList({data, days, mon}) {
  const secs = Semana.shopping(days, data.bought), all = secs.flatMap(s => s.items), done = all.filter(x => x.done).length;
  const first = days.findIndex(Boolean), last = 6 - [...days].reverse().findIndex(Boolean);
  return `<div class="wk-sum"><h2>${done === all.length ? 'Todo comprado' : `${done} de ${all.length} comprados`}</h2>
    <small class="muted">Para ${first === last ? `el ${Semana.DAYS[first].toLowerCase()}` : `todo el menú, de ${Semana.DAYS[first].toLowerCase()} a ${Semana.DAYS[last].toLowerCase()}`} · 1 persona · pesos en crudo</small>
    <div class="wk-bar" aria-hidden="true"><i style="width:${Math.round(done / all.length * 100)}%"></i></div></div>
    ${secs.map(s => `<section class="card wk-sec"><h3>${esc(s.n)}</h3>${s.items.map(x => `<button class="wk-buy${x.done ? ' on' : ''}" role="checkbox" aria-checked="${x.done}" data-wk="buy" data-v="${x.k}"><span class="nu-check">${x.done ? uiIcon('check') : ''}</span><span class="wk-name">${esc(x.n)}${x.hint ? `<small>${x.hint}</small>` : ''}${x.missing ? `<small class="wk-miss">Ya tienes parte: faltan ${x.missing}</small>` : ''}</span><b>${x.text}</b></button>`).join('')}</section>`).join('')}
    <div class="nu-tools"><button class="btn sm" data-wk="share">Compartir lista</button>${done ? '<button class="btn sm ghost" data-wk="unbuy">Desmarcar todo</button>' : ''}</div>`;
}

/* Preguntas para crear el menú */
function wkSetup() {
  const v = wkView(), {week, mon, cur, now, days} = v, diet = nuDiet(), goal = Nutricion.goalsOf(diet), old = week?.cfg;
  const trainer = !!diet?.meals?.length && diet.id !== week?.base;
  const f = {...WK_EMPTY, ...(old ? {diet:old.diet, exclude:[...(old.exclude || [])], dislikes:old.dislikes || '', count:old.count} : {}), shop:localStorage.getItem('forja-super') || ''};
  const show = (x, o) => { const n = goal[x] || (goal.k ? 0 : old?.[o]); return n ? String(Math.round(n)) : ''; };
  const chips = (key, list, many) => `<div class="mb-chips" role="group">${list.map(([k, n]) => { const on = many ? f[key].includes(k) : String(f[key]) === String(k); return `<button type="button" class="chip${on ? ' on' : ''}" aria-pressed="${on}" data-k="${key}" data-o="${k}">${n}</button>`; }).join('')}</div>`;
  const el = nuOpen(days.length ? 'Rehacer el menú' : 'Crear mi menú', `<form novalidate class="wk-form">
    ${trainer ? `<div class="wk-note"><p>Ahora sigues la dieta «${esc(diet.name)}». Si creas este menú, el diario mostrará el menú en su lugar. La dieta no se borra: vuelve si borras el menú.</p></div>` : ''}
    <span class="mb-label">Calorías al día</span>
    ${nuField('k', 'kcal', show('k', 'kcal'), 'numeric')}
    ${nuCalcHtml()}
    <span class="mb-label">Comidas al día</span>${chips('count', [[3, '3'], [4, '4'], [5, '5']])}
    <span class="mb-label">Cómo comes</span>${chips('diet', Object.entries(Recetas.DIETS))}
    <span class="mb-label">Quitar</span>${chips('exclude', Object.entries(Recetas.EXCLUDE), true)}
    <p class="muted">El filtro mira los ingredientes del recetario; con alergias, revisa siempre las etiquetas.</p>
    <details class="more-opts"${f.dislikes ? ' open' : ''}><summary>Más opciones</summary>
    <span class="mb-label">Macros al día (si los dejas vacíos, los calculo yo)</span>
    <div class="nu-grid">${nuField('p', 'Proteína (g)', show('p', 'p'), 'numeric')}${nuField('c', 'Carbohidratos (g)', show('c', 'c'), 'numeric')}${nuField('f', 'Grasas (g)', show('f', 'f'), 'numeric')}</div>
    ${nuField('dislikes', 'No me gusta (separado por comas)', esc(f.dislikes), 'text')}
    <span class="mb-label">Tu supermercado (al buscar alimentos verás solo sus productos)</span>${chips('shop', [['', 'Cualquiera'], ...Alimentos.SUPERS])}
    </details>
    <p class="mb-msg bad" role="alert" data-msg></p>
    <button class="btn wide" type="submit">${trainer ? 'Crear y usar este menú' : days.length ? 'Rehacer el menú' : 'Crear mi menú'}</button></form>`);
  if (!el) return;
  const form = el.querySelector('form'), val = n => Nutricion.dec(form.elements[n].value), msg = el.querySelector('[data-msg]'), more = form.querySelector('.more-opts');
  // Con los macros plegados, cambiar las calorías los recalcula en vez de chocar con los antiguos.
  form.elements.k.addEventListener('input', () => { if (!more.open) for (const n of ['p', 'c', 'f']) form.elements[n].value = ''; });
  const paint = () => form.querySelectorAll('[data-k]').forEach(b => {
    const on = b.dataset.k === 'exclude' ? f.exclude.includes(b.dataset.o) : String(f[b.dataset.k]) === b.dataset.o;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
  });
  let warned = '';
  form.addEventListener('click', e => {
    const b = e.target.closest('[data-k]');
    if (b) {
      const {k, o} = b.dataset;
      if (k === 'exclude') f.exclude = f.exclude.includes(o) ? f.exclude.filter(x => x !== o) : [...f.exclude, o];
      else f[k] = k === 'count' ? +o : o;
      msg.textContent = '';
      return paint();
    }
    if (e.target.closest('[data-calc]')) nuCalc(form);
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const fail = t => { msg.textContent = t; msg.scrollIntoView({block:'nearest'}); };
    const raw = ['p', 'c', 'f'].find(n => form.elements[n].value.trim() && !(val(n) >= 0));
    if (raw) { more.open = true; return fail('Revisa los macros: solo números.'); }
    const g = Semana.goals({kcal:Math.round(val('k') || 0), p:Math.round(val('p') || 0), c:Math.round(val('c') || 0), f:Math.round(val('f') || 0)});
    if (g.error) { if (/macros/.test(g.error)) more.open = true; return fail(g.error); }
    const min = Semana.minMeals(g.kcal);
    if (f.count < min) { f.count = min; paint(); return fail(`Con ${wkInt(g.kcal)} kcal hacen falta al menos ${min} comidas para que los platos no sean enormes. Lo he cambiado: pulsa otra vez para seguir.`); }
    f.dislikes = form.elements.dislikes.value.trim();
    const unknown = Recetas.unknownTerms(f.dislikes);
    if (unknown.length && warned !== f.dislikes) { warned = f.dislikes; return fail(`No encuentro en el recetario: ${unknown.join(', ')}. Corrígelo o pulsa otra vez para seguir sin tenerlo en cuenta.`); }
    const cfg = {...g, count:f.count, diet:f.diet, exclude:f.exclude, dislikes:f.dislikes};
    // Esta semana se hace desde hoy; si hoy ya hay algo comido del menú, desde mañana.
    let from = 0;
    if (mon === cur) { from = Semana.dayIx(now); if (days[from] && wkEaten(now).size && from < 6) from++; }
    const made = Semana.make(cfg, {from, keep:Array.from({length:7}, (_, i) => i < from ? days[i] || null : null), before:v.before});
    if (made.error) return fail(made.error);
    if (f.shop) localStorage.setItem('forja-super', f.shop); else localStorage.removeItem('forja-super');
    if (['k', 'p', 'c', 'f'].some(x => Math.round(goal[x] || 0) !== g[x === 'k' ? 'kcal' : x])) S.diet = {...(diet || {id:'own', name:'Mis objetivos', meals:[], notes:''}), kcal:g.kcal, p:g.p, c:g.c, f:g.f, u:Date.now()};
    wkSaveWeek(mon, {days:made.days, bought:v.data?.bought || {}}, {cfg, base:diet?.meals?.length ? diet.id : null});
    V.wk = mon; V.wt = 'menu'; V.wd = made.days[from] ? from : undefined;
    nuClose(); render(); toast('Menú listo');
  });
}

/* Cambiar un plato */
function wkSwap(mi, ii) {
  const v = wkView(), cfg = v.week?.cfg, item = v.days[v.di]?.meals[mi]?.items[ii];
  if (!item || !cfg) return;
  const list = Semana.options(v.days, v.di, mi, ii, cfg);
  const el = nuOpen('Cambiar plato', `<p class="muted">En lugar de «${esc(Recetas.nameOf(item))}» (${wkInt(Recetas.macros(item).k)} kcal)</p>${list.length ? list.map((o, i) => `<button type="button" class="wk-opt" data-opt="${i}">${nuRow(Recetas.nameOf(o.item), Recetas.ingredients(o.item), o.m)}${Math.abs(o.dev) >= .05 ? `<small class="wk-miss">El día quedaría un ${Math.round(Math.abs(o.dev) * 100)} % por ${o.dev > 0 ? 'encima' : 'debajo'}</small>` : ''}</button>`).join('') : '<p>No hay otro plato que encaje con tus filtros en esta comida.</p>'}`);
  el?.addEventListener('click', e => {
    const b = e.target.closest('[data-opt]');
    if (!b) return;
    const days = v.days.map((d, i) => i !== v.di ? d : {...d, meals:d.meals.map((m, j) => j !== mi ? m : {...m, items:m.items.map((x, k) => k === ii ? list[+b.dataset.opt].item : x)})});
    wkSaveWeek(v.mon, {...v.data, days});
    nuClose(); render(); toast('Plato cambiado');
  });
}

async function wkShare(v) {
  const text = `Lista de la compra (${wkDate(v.mon)} – ${wkDate(Semana.shift(v.mon, 6))})\n\n${Semana.listText(v.days)}`;
  try {
    if (navigator.share) return await navigator.share({text});
    await navigator.clipboard.writeText(text);
    toast('Lista copiada');
  } catch (e) { if (e.name !== 'AbortError') toast('No se ha podido compartir la lista'); }
}

// Acceso desde Nutrición.
function wkEntry() {
  const v = wkView(), day = Semana.dayOf(v.week, v.now), any = v.data;
  return `<button class="card wk-entry" data-wk="open"><span class="wk-ico">${uiIcon('target')}</span><span><b>Menú semanal</b><small>${day && wkApplies() ? 'Ver la semana y la lista de la compra' : any ? 'Tienes un menú preparado' : 'Te preparo la semana y la lista de la compra'}</small></span>${uiIcon('chevron')}</button>`;
}

if (typeof document !== 'undefined') document.addEventListener('click', async e => {
  const b = e.target.closest('[data-wk]');
  if (!b) return;
  const {wk, v:value, mi, ii} = b.dataset;
  if (wk === 'open') { V.wk = V.wd = V.wt = undefined; return go('semana', {tab:'nutricion'}); }
  if (wk === 'setup') return wkSetup();
  if (wk === 'swap') return wkSwap(+mi, +ii);
  const v = wkView();
  if (wk === 'share') return wkShare(v);
  if (wk === 'log') { nuDay = v.date; return go('nutricion'); }
  if (wk === 'week') { V.wk = value; V.wd = undefined; }
  if (wk === 'day') V.wd = +value;
  if (wk === 'view') V.wt = value;
  if (wk === 'buy') {
    const bought = {...v.data.bought}, need = Semana.need(v.days)[value];
    if ((bought[value] || 0) >= need) delete bought[value]; else bought[value] = need;
    wkSaveWeek(v.mon, {...v.data, bought});
  }
  if (wk === 'unbuy') {
    if (!await askForja({title:'¿Desmarcar toda la lista?', body:'Los productos volverán a salir como pendientes.', accept:'Desmarcar', icon:'edit'})) return;
    wkSaveWeek(v.mon, {...v.data, bought:{}});
  }
  if (wk === 'redo') {
    const r = Semana.redo(v.week.cfg, v.days, v.di, v.before);
    if (r.error) return toast(r.error);
    wkSaveWeek(v.mon, {...v.data, days:r.days});
    toast('Día cambiado');
  }
  if (wk === 'use') {
    if (!await askForja({title:'¿Usar este menú?', body:'El diario mostrará este menú en lugar de la dieta de tu entrenador. La dieta no se borra.', accept:'Usar menú', icon:'check'})) return;
    wkSave({base:nuDiet()?.id || null});
  }
  if (wk === 'drop') {
    if (!await askForja({title:'¿Borrar este menú?', body:'Se borran el menú y la lista de la compra de esta semana. Lo que ya has anotado en el diario se queda.', accept:'Borrar menú', danger:true, icon:'trash'})) return;
    wkSaveWeek(v.mon, null);
    V.wd = undefined; V.wk = v.mon;
  }
  render();
  document.querySelector(`#view [data-wk="${wk}"]${value === undefined ? '' : `[data-v="${value}"]`}`)?.focus({preventScroll:true});
});
