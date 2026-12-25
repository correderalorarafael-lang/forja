/* Hazme un plan: cinco preguntas, una por pantalla, y la app crea la semana de rutinas ya colocada por días. */
const Plan = (() => {
  const DAY = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const NAME = {A:'Cuerpo completo', B:'Cuerpo completo', C:'Cuerpo completo', T1:'Torso', T2:'Torso', P1:'Pierna', P2:'Pierna', E:'Empuje', Ti:'Tirón'};
  const GOAL = {
    gain:{label:'Ganar músculo', reps:'8-12', rest:120},
    lose:{label:'Perder grasa', reps:'12-15', rest:60},
    fit:{label:'Ponerme en forma', reps:'10-12', rest:90}
  };
  const PLACE = {gym:'Gimnasio', db:'Casa con mancuernas', none:'Casa sin material'};
  const SPLIT = {1:['A'], 2:['A', 'B'], 3:['A', 'B', 'C'], 4:['T1', 'P1', 'T2', 'P2'], 5:['E', 'Ti', 'P1', 'T2', 'P2'], 6:['E', 'Ti', 'P1', 'E', 'Ti', 'P2']};
  const SPLIT_NONE = {5:['T1', 'P1', 'T2', 'P2', 'A'], 6:['T1', 'P1', 'T2', 'P2', 'T1', 'P1']};
  const EX = {
    gym:{A:[39, 6, 10, 20, 44, 25, 51], B:[133, 83, 13, 21, 42, 52], C:[38, 1, 14, 140, 28, 118, 21], T1:[6, 10, 20, 13, 21, 28, 118], T2:[83, 14, 74, 21, 25, 29, 32],
      P1:[39, 133, 42, 44, 47, 51], P2:[38, 140, 43, 49, 48, 151], E:[6, 83, 20, 21, 118], Ti:[10, 13, 25, 28, 29]},
    db:{A:[123, 77, 12, 19, 138, 24, 51], B:[133, 79, 12, 130, 21, 147], C:[129, 77, 12, 19, 28, 73, 21], T1:[77, 12, 19, 21, 24, 28, 73], T2:[79, 12, 21, 24, 29, 73],
      P1:[123, 133, 138, 129, 145, 51], P2:[130, 139, 133, 123, 145, 147], E:[77, 19, 79, 21, 73], Ti:[12, 24, 28, 29, 148]},
    none:{A:[125, 79, 138, 148, 146], B:[129, 103, 139, 81, 147], C:[131, 79, 136, 148, 150], T1:[79, 103, 148, 147, 150], T2:[81, 103, 148, 146, 152],
      P1:[125, 138, 129, 145, 146], P2:[131, 139, 136, 145, 150]}
  };

  // Quien empieza: menos series y ejercicios fáciles de aprender. Quien ya entrena: una serie más en los dos primeros.
  const LEVEL = {new:'No, nunca', some:'Un poco', pro:'Sí, a menudo'};
  // Zonas que molestan: qué ejercicios se quitan y por cuáles se cambian (el primero que no esté ya en la rutina).
  const HURT = {knee:'Rodilla', back:'Espalda baja', shoulder:'Hombro'};
  const AVOID = {knee:[38, 39, 42, 81, 123, 125, 129, 130, 131], back:[12, 38, 51, 52, 130, 133, 147, 150, 151, 152], shoulder:[1, 19, 20, 21, 77, 83, 103], new:[1, 38, 103, 130, 133]};
  const SWAP = {gym:[140, 39, 6, 44, 14, 10, 49, 28, 118, 47], db:[138, 123, 79, 12, 28, 145, 148, 29], none:[138, 79, 148, 125, 145, 139, 146]};
  // Orden de la sesión: primero los que mueven varias articulaciones, luego los aislados y al final el abdomen de aguantar.
  const ONE = [4, 5, 21, 24, 28, 29, 30, 32, 42, 43, 44, 47, 48, 49, 52, 73, 118, 136, 145, 150, 151, 152], HOLD = [51, 146, 147, 148], turn = k => HOLD.includes(k) ? 2 : ONE.includes(k) ? 1 : 0;
  function adapt(list, place, level, hurts) {
    const bad = new Set([...hurts, level].flatMap(k => AVOID[k] || [])), out = [];
    list.forEach((k, i) => {
      const n = bad.has(k) ? SWAP[place].find(x => !bad.has(x) && !out.includes(x) && !list.includes(x)) : k;
      if (n) out.push(n);
    });
    const sorted = out.map((k, i) => [turn(k), i, k]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
    return level === 'new' ? sorted.slice(0, 5) : sorted;
  }

  /* days: índices de la semana, 0 = lunes. Devuelve las rutinas sin guardar. */
  function build(goal, days, place, level = 'some', hurts = []) {
    const g = GOAL[goal], list = [...new Set(days)].sort((a, b) => a - b), n = list.length;
    if (!g || !EX[place] || n < 1 || n > 6) return [];
    const split = (place === 'none' && SPLIT_NONE[n]) || SPLIT[n];
    return list.map((d, i) => ({
      name: `${DAY[d]} · ${NAME[split[i]]}`,
      items: adapt(EX[place][split[i]], place, level, hurts).map(k => ex('b' + k)).filter(Boolean)
        .map((e, j) => ({exId:e.id, sets:level === 'new' || (n > 4 && ONE.includes(+e.id.slice(1))) ? 2 : level === 'pro' && !j ? 4 : 3, // con 5 o 6 días, los aislados llevan 2: ya se repiten
          reps:/\(segundos\)/.test(e.name) ? (level === 'new' ? '15-30' : '30-45') : g.reps, rest:g.rest}))
    }));
  }

  function create(goal, days, place, level, hurts) {
    const routines = build(goal, days, place, level, hurts);
    if (!routines.length) return null;
    const u = Date.now(), id = uid();
    S.folders.forEach(f => { if (f.on) { f.on = false; f.u = u; } });
    S.folders.push({id, name:`Mi plan: ${GOAL[goal].label.toLowerCase()}`, on:true, u});
    routines.forEach(r => S.routines.push(Object.assign(r, {id:uid(), folder:id, u})));
    if (level) S.profile.level = level; // las molestias no se guardan
    save();
    return routines;
  }

  /* ---------- Las preguntas ---------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
#asis{position:fixed;inset:0;width:100%;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:var(--bg);color:var(--txt);overflow:hidden}
#asis[open]{display:flex;flex-direction:column}
#asis>*{width:100%;max-width:560px;margin-inline:auto}
#asis .as-top{display:flex;align-items:center;gap:12px;padding:calc(10px + env(safe-area-inset-top)) 16px 6px}
#asis .as-top button{width:48px;height:48px;flex:none;border:0;border-radius:50%;background:none;color:var(--txt);display:grid;place-items:center;cursor:pointer}
#asis .as-top svg{width:24px;height:24px}
#asis .as-bar{flex:1;height:6px;border-radius:6px;background:var(--line);overflow:hidden}
#asis .as-bar i{display:block;height:100%;border-radius:6px;background:var(--cta);transition:width .35s var(--ease)}
#asis .as-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:14px 20px 20px;display:flex;flex-direction:column}
#asis h2{font-size:clamp(27px,8vw,34px);line-height:1.08;letter-spacing:-.045em;font-weight:850;margin:0 0 8px;outline:0;text-wrap:balance}
#asis .as-sub{color:var(--mut);font-size:16px;line-height:1.45;margin:0 0 20px}
#asis h2+.as-ops{margin-top:12px}
#asis .as-ops{display:grid;gap:12px;flex:1;grid-auto-rows:minmax(104px,1fr);max-height:560px}
#asis .as-op{position:relative;display:flex;align-items:center;gap:16px;width:100%;padding:0 18px 0 0;border:2px solid var(--line);border-radius:20px;background:var(--card);color:var(--txt);font:700 19px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:-.02em;text-align:left;overflow:hidden;cursor:pointer;transition:transform .15s var(--ease),border-color .15s}
#asis .as-op:active{transform:scale(.98)}
#asis .as-op small{display:block;margin-top:4px;font:400 15px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:0;text-transform:none;color:var(--mut)}
#asis .as-op.on{border-color:var(--cta)}
#asis .as-op.on::after,#asis .as-zone.on::after{content:'';position:absolute;right:12px;top:12px;width:28px;height:28px;border-radius:50%;background:var(--cta) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 12.500 4 4 8-9'/%3E%3C/svg%3E") center/18px no-repeat}
#asis .as-op .im{align-self:stretch;width:122px;flex:none;background:#fff;display:grid;place-items:center;overflow:hidden;border-radius:17px}
#asis .as-op .im img{width:112px;height:112px;object-fit:contain}
#asis .as-op .im svg{width:92px;color:#101216}
#asis .as-op.ph{border:0;min-height:130px;align-items:flex-end;padding:0;background:#0c1122;color:#fff}
#asis .as-op.ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 22%}
#asis .as-op.ph span{position:relative;width:100%;padding:44px 18px 15px;font-size:22px;background:linear-gradient(#0c112200,#0c1122d9)}
#asis .as-op.ph.on{outline:4px solid var(--cta);outline-offset:-4px}
#asis .as-days{display:grid;grid-template-columns:repeat(7,1fr);gap:7px;margin-top:6px}
#asis .as-day{height:132px;border:2px solid var(--line);border-radius:16px;background:var(--card);color:var(--txt);font:800 18px/1 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:16px 0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;cursor:pointer;transition:background .18s,transform .15s var(--ease)}
#asis .as-day:active{transform:scale(.96)}
#asis .as-day svg{width:24px;height:24px;opacity:0;transform:scale(.4);transition:.22s var(--ease)}
#asis .as-day.on{background:var(--cta);border-color:var(--cta);color:#fff}
#asis .as-day.on svg{opacity:1;transform:none}
#asis .as-count{font-size:22px;font-weight:800;letter-spacing:-.035em;margin:24px 0 4px}
#asis .as-zones{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
#asis .as-zone{position:relative;border:2px solid var(--line);border-radius:18px;padding:0 0 14px;background:#fff;color:#101216;font:700 16px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;overflow:hidden;cursor:pointer}
#asis .as-zone img{display:block;width:100%;aspect-ratio:1;object-fit:cover;margin-bottom:10px}
#asis .as-zone.on{border-color:var(--cta)}
#asis .as-foot{padding:10px 20px calc(16px + env(safe-area-inset-bottom));display:grid;gap:4px}
#asis .as-foot:empty{display:none}
#asis .as-go{min-height:56px;border:0;border-radius:14px;background:var(--cta);color:#fff;font:700 17px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;cursor:pointer}
#asis .as-go:disabled{opacity:.45}
#asis .as-text{min-height:48px;border:0;background:none;color:var(--txt);font:600 16px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;cursor:pointer}
#asis .as-week{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin:0 0 26px}
#asis .as-week span{display:grid;justify-items:center;gap:7px;font-size:14px;font-weight:700;color:var(--mut)}
#asis .as-week i{width:100%;max-width:44px;aspect-ratio:1;border-radius:50%;background:var(--soft);display:grid;place-items:center;color:#fff}
#asis .as-week .on{color:var(--txt)}#asis .as-week .on i{background:var(--cta)}
#asis .as-week svg{width:52%;height:52%}
#asis .as-first{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:0 0 12px;font-size:19px;letter-spacing:-.03em}
#asis .as-first small{font:500 15px/1.3 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:0;text-transform:none;color:var(--mut)}
#asis .as-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:12px 10px;margin:0;padding:0;list-style:none}
#asis .as-list li{font-size:14px;line-height:1.25;font-weight:600}
#asis .as-list .thumb{display:block;width:100%;height:auto;aspect-ratio:1;border-radius:16px;margin:0 0 7px;background:#fff;object-fit:contain}
#asis .as-note{color:var(--mut);font-size:14px;line-height:1.45;margin:22px 0 0}
@media(prefers-reduced-motion:no-preference){#asis .as-in>*{animation:as-in .34s var(--ease) both}#asis .as-in>:nth-child(2){animation-delay:.04s}#asis .as-in>:nth-child(n+3){animation-delay:.08s}@keyframes as-in{from{opacity:0;transform:translateX(18px)}}}
@media(min-width:760px){#asis>*{max-width:900px}#asis .as-ops{grid-template-columns:repeat(3,1fr);grid-auto-rows:minmax(300px,1fr);max-height:380px}#asis .as-op:not(.ph){flex-direction:column;align-items:stretch;padding:0 0 20px}#asis .as-op:not(.ph)>span:last-child{padding:0 20px}#asis .as-op .im{width:auto;flex:1}#asis .as-op .im img{width:190px;height:190px}#asis .as-op .im svg{width:150px}#asis .as-days,#asis .as-zones{max-width:640px}#asis .as-zones{max-width:620px}#asis .as-go{width:100%;max-width:420px}#asis .as-text{width:100%;max-width:420px}#asis .as-list{grid-template-columns:repeat(6,1fr)}}
@media(max-height:640px){#asis .as-ops{grid-auto-rows:minmax(92px,1fr)}#asis .as-op.ph{min-height:104px}#asis .as-day{height:104px}}
</style>`);
  const bar = n => { // una barra de pesas: vacía, con un disco o cargada
    const disc = Array.from({length:n}, (_, i) => { const h = 34 - i * 7, x = 24 - i * 7; return `<rect x="${x - 5}" y="${24 - h / 2}" width="5" height="${h}" rx="2"/><rect x="${96 - x}" y="${24 - h / 2}" width="5" height="${h}" rx="2"/>`; }).join('');
    return `<svg viewBox="0 0 96 48" aria-hidden="true"><path d="M3 24h90" stroke="currentColor" stroke-width="3.500" stroke-linecap="round"/><path d="M26 19v10M70 19v10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><g fill="#1f2de6">${disc}</g></svg>`;
  };
  const STEPS = ['goal', 'level', 'days', 'place', 'hurt'];
  let box = null, step = 0, pick = null, made = null, after = null;

  const RHYTHM = ['', 'Un día ya cuenta.', 'Buen comienzo.', 'El ritmo ideal para empezar.', 'Buen ritmo.', 'Mucho ritmo. Duerme y come bien.', 'Muy exigente. Un día para descansar.'];
  const screens = {
    goal: () => ['¿Qué quieres conseguir?', '', `<div class="as-ops">${[['lose', 'perder'], ['gain', 'ganar'], ['fit', 'forma']].map(([k, f]) => `<button type="button" class="as-op ph${pick.goal === k ? ' on' : ''}" data-goal="${k}" aria-pressed="${pick.goal === k}"><img src="img/plan/${f}.webp" alt=""><span>${GOAL[k].label}</span></button>`).join('')}</div>`],
    level: () => ['¿Has entrenado antes?', 'Así ponemos un entreno a tu medida.', `<div class="as-ops">${[['new', 'Te explicamos cada paso', 0], ['some', 'Alguna vez o hace tiempo', 1], ['pro', 'Todas o casi todas las semanas', 3]].map(([k, s, n]) => `<button type="button" class="as-op${pick.level === k ? ' on' : ''}" data-level="${k}" aria-pressed="${pick.level === k}"><span class="im">${bar(n)}</span><span>${LEVEL[k]}<small>${s}</small></span></button>`).join('')}</div>`],
    days: () => ['¿Qué días puedes?', 'Toca los días. Los puedes cambiar luego.', `<div class="as-days" role="group" aria-label="Días para entrenar">${DAY.map((d, i) => `<button type="button" class="as-day${pick.days.includes(i) ? ' on' : ''}" data-day="${i}" aria-pressed="${pick.days.includes(i)}" aria-label="${d}">${'LMXJVSD'[i]}${uiIcon('check')}</button>`).join('')}</div><div aria-live="polite" class="as-live"></div>`, 'Continuar'],
    place: () => ['¿Dónde vas a entrenar?', '', `<div class="as-ops">${[['gym', 'En el gimnasio', 'Con máquinas y pesas', 10], ['db', 'En casa, con pesas', 'Un par de mancuernas', 19], ['none', 'En casa, sin nada', 'Solo con tu cuerpo', 79]].map(([k, n, s, b]) => `<button type="button" class="as-op${pick.place === k ? ' on' : ''}" data-place="${k}" aria-pressed="${pick.place === k}"><span class="im"><img src="img/mov/b${b}-tn.jpg" alt=""></span><span>${n}<small>${s}</small></span></button>`).join('')}</div>`],
    hurt: () => ['¿Te molesta alguna zona?', 'Cambiaremos los ejercicios que más la cargan. No guardamos esta respuesta.', `<div class="as-zones" role="group" aria-label="Zonas que te molestan">${[['knee', 'rodilla'], ['back', 'espalda'], ['shoulder', 'hombro']].map(([k, f]) => `<button type="button" class="as-zone${pick.hurts.includes(k) ? ' on' : ''}" data-hurt="${k}" aria-pressed="${pick.hurts.includes(k)}"><img src="img/plan/${f}.webp" alt="">${HURT[k]}</button>`).join('')}</div><p class="as-note">Si tienes una lesión o una enfermedad, pregunta a tu médico antes de empezar.</p>`, pick.hurts.length ? 'Crear mi plan' : 'No, crear mi plan'],
    done: () => {
      const on = new Set(pick.days), t = todayIdx(), r = first(), sets = r.items.reduce((n, it) => n + it.sets, 0), min = Math.max(5, Math.round(r.items.reduce((n, it) => n + it.sets * (45 + it.rest), 0) / 300) * 5);
      return ['Tu plan está listo', `${made.length === 1 ? 'Un día' : made.length + ' días'} a la semana. Lo puedes cambiar cuando quieras.`,
        `<div class="as-week" role="img" aria-label="Entrenas ${pick.days.map(d => DAY[d].toLowerCase()).join(', ')}">${[...'LMXJVSD'].map((l, i) => `<span class="${on.has(i) ? 'on' : ''}">${l}<i>${on.has(i) ? uiIcon('exercise') : ''}</i></span>`).join('')}</div>
        <h3 class="as-first">Tu primer entreno <small>${r.items.length} ejercicios · unos ${min} min</small></h3>
        <ul class="as-list">${r.items.map(it => { const e = ex(it.exId); return `<li>${thumb(e)}${esc(e.name)}</li>`; }).join('')}</ul>
        <p class="as-note">Empieza con poco peso. Si algo te duele, para.</p>`, on.has(t) ? 'Empezar ahora' : 'Empezar hoy', 'Ir a mi inicio'];
    }
  };
  // El primer entreno: el de hoy o, si hoy no toca, el siguiente de la semana.
  const first = () => { const t = todayIdx(), k = d => (dayOf(d) - t + 7) % 7; return [...made].sort((a, b) => k(a) - k(b))[0]; };

  function paint(move = true) {
    const key = made ? 'done' : STEPS[step], [title, sub, body, main, alt] = screens[key]();
    box.innerHTML = `<div class="as-top">${made ? '' : `<button type="button" data-as="back" aria-label="${step ? 'Pregunta anterior' : 'Cerrar'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${step ? 'M15 5l-7 7 7 7' : 'M6 6l12 12M18 6 6 18'}"/></svg></button>
      <div class="as-bar" role="progressbar" aria-label="Pregunta ${step + 1} de ${STEPS.length}" aria-valuemin="0" aria-valuemax="${STEPS.length}" aria-valuenow="${step + 1}"><i style="width:${(step + 1) / STEPS.length * 100}%"></i></div>`}</div>
      <div class="as-body${move ? ' as-in' : ''}"><h2 tabindex="-1">${title}</h2>${sub ? `<p class="as-sub">${sub}</p>` : ''}${body}</div>
      <div class="as-foot">${main ? `<button type="button" class="as-go" data-as="next">${main}</button>` : ''}${alt ? `<button type="button" class="as-text" data-as="home">${alt}</button>` : ''}</div>`;
    if (key === 'days') count();
    if (move) box.querySelector('h2').focus({preventScroll:true});
  }
  function count() {
    const n = pick.days.length;
    box.querySelector('.as-live').innerHTML = `<p class="as-count">${!n ? 'Elige al menos un día' : n > 6 ? 'Deja un día de descanso' : n === 1 ? '1 día a la semana' : n + ' días a la semana'}</p><p class="as-sub">${n && n < 7 ? RHYTHM[n] : ''}</p>`;
    box.querySelector('[data-as=next]').disabled = !n || n > 6;
  }
  function next() {
    if (STEPS[step] !== 'hurt') { step++; paint(); return; }
    made = create(pick.goal, pick.days, pick.place, pick.level, pick.hurts);
    if (made) { render(); paint(); }
  }
  const leave = then => { if (after) return; after = then || (() => {}); history.back(); };
  // «Atrás» del móvil: vuelve a la pregunta anterior; en la primera (o con el plan hecho) cierra.
  addEventListener('popstate', e => {
    if (!box) return;
    e.stopImmediatePropagation();
    if (!after && !made && step) { step--; history.pushState({forjaPlan:true}, ''); paint(); return; }
    const then = after, had = made; box.close(); box.remove(); box = after = made = null;
    then?.();
    if (!then && had) go('inicio');
  });

  function dialog(goal) {
    if (box) return;
    pick = {goal:GOAL[goal] ? goal : '', level:LEVEL[S.profile.level] ? S.profile.level : '', days:[0, 2, 4], place:'', hurts:[]};
    step = pick.goal ? 1 : 0; // desde la portada el objetivo ya viene elegido
    made = after = null;
    box = document.createElement('dialog');
    box.id = 'asis'; box.setAttribute('aria-label', 'Hazme un plan');
    box.addEventListener('cancel', e => { e.preventDefault(); history.back(); });
    box.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || after) return;
      const d = b.dataset;
      if (d.as === 'back') history.back();
      else if (d.as === 'home') leave(() => go('inicio'));
      else if (d.as === 'next') { if (made) { const r = first(); leave(() => startWorkout(r.name, r.items)); } else next(); }
      else if (d.day) {
        const i = +d.day, on = !pick.days.includes(i);
        pick.days = on ? [...pick.days, i].sort() : pick.days.filter(x => x !== i);
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); count();
      } else if (d.hurt) {
        pick.hurts = pick.hurts.includes(d.hurt) ? pick.hurts.filter(x => x !== d.hurt) : [...pick.hurts, d.hurt];
        const on = pick.hurts.includes(d.hurt); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
        box.querySelector('[data-as=next]').textContent = pick.hurts.length ? 'Crear mi plan' : 'No, crear mi plan';
      } else for (const k of ['goal', 'level', 'place']) if (d[k]) {
        pick[k] = d[k];
        b.parentElement.querySelectorAll('.as-op').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
        const at = step; setTimeout(() => { if (box && step === at && !made) next(); }, 180); // se ve lo elegido y pasa sola
      }
    });
    document.body.append(box);
    history.pushState({forjaPlan:true}, '');
    box.showModal(); paint();
  }

  document.addEventListener('click', e => { if (e.target.closest('[data-plan]')) dialog(); });
  // Desde la portada se llega con el objetivo elegido (/?objetivo=lose): tras la bienvenida se abre el plan con él marcado.
  // Se guarda en la sesión porque la app puede recargarse sola la primera vez (al instalarse la copia sin conexión).
  try {
    const asked = new URLSearchParams(location.search).get('objetivo');
    if (asked) { sessionStorage.setItem('forja-objetivo', asked); history.replaceState(null, '', location.pathname); }
    const goal = sessionStorage.getItem('forja-objetivo');
    if (GOAL[goal]) {
      const wait = setInterval(() => {
        if (document.readyState !== 'complete' || document.getElementById('welcome')) return;
        clearInterval(wait); sessionStorage.removeItem('forja-objetivo'); dialog(goal);
      }, 300);
    }
  } catch {}
  return {build, create, dialog, GOAL, PLACE};
})();
