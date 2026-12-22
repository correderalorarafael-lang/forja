/* Hazme un plan: tres preguntas y la app crea la semana de rutinas ya colocada por días. */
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
    gym:{A:[39, 6, 10, 20, 44, 51], B:[133, 83, 13, 21, 42, 52], C:[38, 1, 14, 140, 28, 118], T1:[6, 10, 20, 13, 28, 118], T2:[83, 14, 74, 21, 29, 32],
      P1:[39, 133, 42, 44, 47, 51], P2:[38, 140, 43, 49, 48, 151], E:[6, 20, 83, 21, 118], Ti:[10, 13, 25, 28, 29]},
    db:{A:[123, 77, 12, 19, 138, 51], B:[133, 79, 12, 130, 21, 147], C:[129, 77, 12, 19, 28, 73], T1:[77, 12, 19, 24, 28, 73], T2:[79, 12, 21, 24, 29, 73],
      P1:[123, 133, 129, 138, 145, 51], P2:[130, 133, 139, 123, 145, 147], E:[77, 19, 79, 21, 73], Ti:[12, 24, 28, 29, 148]},
    none:{A:[125, 79, 138, 148, 146], B:[129, 103, 139, 81, 147], C:[131, 79, 136, 148, 150], T1:[79, 103, 148, 147, 150], T2:[81, 103, 148, 146, 152],
      P1:[125, 138, 129, 145, 146], P2:[131, 139, 136, 145, 150]}
  };

  /* days: índices de la semana, 0 = lunes. Devuelve las rutinas sin guardar. */
  function build(goal, days, place) {
    const g = GOAL[goal], list = [...new Set(days)].sort((a, b) => a - b), n = list.length;
    if (!g || !EX[place] || n < 1 || n > 6) return [];
    const split = (place === 'none' && SPLIT_NONE[n]) || SPLIT[n];
    return list.map((d, i) => ({
      name: `${DAY[d]} · ${NAME[split[i]]}`,
      items: EX[place][split[i]].map(k => ex('b' + k)).filter(Boolean)
        .map(e => ({exId:e.id, sets:3, reps:/\(segundos\)/.test(e.name) ? '30-45' : g.reps, rest:g.rest}))
    }));
  }

  function create(goal, days, place) {
    const routines = build(goal, days, place);
    if (!routines.length) return null;
    const u = Date.now(), id = uid();
    S.folders.forEach(f => { if (f.on) { f.on = false; f.u = u; } });
    S.folders.push({id, name:`Mi plan: ${GOAL[goal].label.toLowerCase()}`, on:true, u});
    routines.forEach(r => S.routines.push({id:uid(), ...r, folder:id, u}));
    save();
    return routines;
  }

  function dialog() {
    const chip = (group, value, text, on, label) => `<button type="button" class="chip${on ? ' on' : ''}" data-${group}="${value}" aria-pressed="${on}"${label ? ` aria-label="${label}"` : ''}>${text}</button>`;
    const el = nuOpen('Hazme un plan', `<form class="wk-form" novalidate>
      <p class="muted">Tres preguntas y tendrás tus rutinas listas. Luego puedes cambiar lo que quieras.</p>
      <span class="mb-label">¿Qué buscas?</span>
      <div class="mb-chips" role="group" aria-label="Qué buscas">${Object.entries(GOAL).map(([k, g], i) => chip('goal', k, g.label, !i)).join('')}</div>
      <span class="mb-label">¿Qué días puedes entrenar?</span>
      <div class="mb-chips plan-days" role="group" aria-label="Días de entreno">${DAY.map((d, i) => chip('day', i, 'LMXJVSD'[i], [0, 2, 4].includes(i), d)).join('')}</div>
      <span class="mb-label">¿Dónde entrenas?</span>
      <div class="mb-chips" role="group" aria-label="Dónde entrenas">${Object.entries(PLACE).map(([k, n], i) => chip('place', k, n, !i)).join('')}</div>
      <p class="mb-msg bad" role="alert"></p>
      <button class="btn wide" type="submit">Crear mi plan</button>
      <p class="muted">Empieza con poco peso y para si algo te duele. Si tienes una lesión o una enfermedad, pregunta antes a tu médico.</p></form>`);
    if (!el) return;
    const form = el.querySelector('form'), msg = el.querySelector('.mb-msg');
    const set = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
    form.addEventListener('click', e => {
      const b = e.target.closest('.chip');
      if (!b) return;
      msg.textContent = '';
      if (b.dataset.day) set(b, !b.classList.contains('on'));
      else b.parentElement.querySelectorAll('.chip').forEach(x => set(x, x === b));
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const days = [...form.querySelectorAll('[data-day].on')].map(b => +b.dataset.day);
      msg.textContent = !days.length ? 'Elige al menos un día.' : days.length > 6 ? 'Deja al menos un día de descanso.' : '';
      if (msg.textContent) return;
      const made = create(form.querySelector('[data-goal].on').dataset.goal, days, form.querySelector('[data-place].on').dataset.place);
      if (!made) return;
      nuClose();
      render();
      toast(made.length === 1 ? 'Plan listo: 1 rutina' : `Plan listo: ${made.length} rutinas`);
    });
  }

  document.addEventListener('click', e => { if (e.target.closest('[data-plan]')) dialog(); });
  return {build, create, dialog, GOAL, PLACE};
})();
