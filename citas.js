// Calendario de citas: presenciales o por videollamada. El entrenador propone y el cliente confirma.
const Citas = (() => {
  const DAY = 864e5, HOUR = 44; // px por hora en la semana de escritorio
  const wide = matchMedia('(min-width:1000px)');
  let ag = { own:[], booked:[] }, span = null, week = null, day = null;
  const mid = t => { const x = new Date(t); return new Date(x.getFullYear(), x.getMonth(), x.getDate()); };
  const shift = (t, n) => { const x = new Date(t); return new Date(x.getFullYear(), x.getMonth(), x.getDate()+n, x.getHours(), x.getMinutes()); };
  const monday = t => { const x = mid(t); return shift(x, -((x.getDay()+6)%7)); };
  const hm = t => new Date(t).toLocaleTimeString('es-ES',{ hour:'2-digit', minute:'2-digit' });
  const end = c => c.start + c.minutes*6e4;
  const live = c => c.status==='pending' || c.status==='confirmed';
  const STATUS = { pending:'Por confirmar', confirmed:'Confirmada', declined:'Rechazada', cancelled:'Cancelada' };
  const KIND = { presencial:'Presencial', video:'Videollamada' };
  const same = (a, b) => mid(a).getTime()===mid(b).getTime();
  const dayName = t => { const n = Math.round((mid(t)-mid(Date.now()))/DAY); return n===0 ? 'Hoy' : n===1 ? 'Mañana' : new Date(t).toLocaleDateString('es-ES',{ weekday:'long', day:'numeric', month:'long' }); };
  const find = id => ag.own.find(c => c.id===id) || ag.booked.find(c => c.id===id);
  const mine = c => ag.own.includes(c);
  const safeUrl = u => /^https:\/\//i.test(u||'') ? u : '';
  const who = c => mine(c) ? c.client : c.trainer || 'Tu entrenador';
  const of = thread => ag.own.filter(c => c.thread===thread).sort((a,b) => b.start-a.start);
  const upcoming = (n = 99) => ag.own.filter(c => live(c) && end(c)>Date.now()).sort((a,b) => a.start-b.start).slice(0,n);
  const reset = () => { ag = { own:[], booked:[] }; span = null; };

  async function load(call = Panel.post) {
    week ||= monday(Date.now()); day ||= mid(Date.now());
    const from = Math.min(shift(week,-7).getTime(), Date.now()-DAY), to = Math.max(shift(week,28).getTime(), Date.now()+60*DAY);
    const range = to-from>98*DAY ? [shift(week,-7).getTime(), shift(week,60).getTime()] : [from,to];
    const r = await call('agenda',{ from:range[0], to:range[1] });
    ag = { own:r.own||[], booked:r.booked||[] }; span = range;
  }
  const refresh = async () => { await load(); if (Panel.alive) Panel.draw(); };

  const line = c => `<button type="button" class="w-row w-cita ${c.status}" data-w="cita" data-k="${esc(c.id)}"><span class="w-when"><b>${hm(c.start)}</b><small>${dayName(c.start).slice(0,1).toUpperCase()+dayName(c.start).slice(1).split(',')[0].slice(0,9)}</small></span><span><b>${esc(who(c))}</b><small>${esc(c.title)} · ${KIND[c.kind]}</small></span><span class="w-tag ${c.status==='pending'?'warn':''}">${STATUS[c.status]}</span></button>`;

  // ---------- entrenador ----------
  function trainerView() {
    week ||= monday(Date.now()); day ||= mid(Date.now());
    const days = [...Array(7)].map((_,i) => shift(week,i)), last = days[6];
    const name = days[0].getMonth()===last.getMonth() ? days[0].toLocaleDateString('es-ES',{ month:'long', year:'numeric' }) : `${days[0].toLocaleDateString('es-ES',{ month:'short' }).replace('.','')} – ${last.toLocaleDateString('es-ES',{ month:'short', year:'numeric' })}`;
    const inWeek = ag.own.filter(c => live(c) && c.start>=days[0].getTime() && c.start<shift(week,7).getTime()).sort((a,b) => a.start-b.start);
    const waiting = ag.own.filter(c => c.status==='pending' && c.start>Date.now()).length;
    return `<div class="w-bar w-calbar"><div class="w-weeknav"><button type="button" class="icon" data-w="week" data-k="-7" aria-label="Semana anterior">‹</button><button type="button" class="btn ghost sm" data-w="week" data-k="0">Hoy</button><button type="button" class="icon" data-w="week" data-k="7" aria-label="Semana siguiente">›</button><h2>${name}</h2></div>
      ${waiting?`<span class="w-tag warn">${Panel.plural(waiting,'cita por confirmar','citas por confirmar')}</span>`:''}<div class="w-acts end">${Panel.btn('Nueva cita','book','','main')}</div></div>
      ${wide.matches ? grid(days, inWeek) : list(days, inWeek)}`;
  }
  function list(days, cs) {
    if (!days.some(x => same(x,day))) day = days.find(x => same(x,Date.now())) || days[0];
    const today = cs.filter(c => same(c.start,day));
    return `<div class="w-days" role="group" aria-label="Días de la semana">${days.map(x => { const n = cs.filter(c => same(c.start,x)).length; return `<button type="button" data-w="day" data-k="${x.getTime()}" aria-pressed="${same(x,day)}" class="${same(x,Date.now())?'today':''}" aria-label="${x.toLocaleDateString('es-ES',{ weekday:'long', day:'numeric' })}, ${Panel.plural(n,'cita','citas')}"><small>${x.toLocaleDateString('es-ES',{ weekday:'narrow' })}</small><b>${x.getDate()}</b><i ${n?'':'hidden'}></i></button>`; }).join('')}</div>
      <section class="w-card"><div class="w-head"><h2 class="w-cap">${dayName(day)}</h2></div>${today.map(line).join('') || `<p class="muted">Sin citas este día.</p><button type="button" class="btn ghost sm" data-w="slot" data-k="${defaultStart(day)}">Añadir cita</button>`}</section>
      ${cs.length>today.length?`<section class="w-card"><div class="w-head"><h2>Resto de la semana</h2></div>${cs.filter(c => !same(c.start,day)).map(line).join('')}</section>`:''}`;
  }
  function grid(days, cs) {
    const hours = cs.flatMap(c => [new Date(c.start).getHours(), same(end(c)-1,c.start) ? new Date(end(c)-1).getHours()+1 : 24]);
    const lo = Math.min(8,...hours), hi = Math.max(21,...hours), now = new Date(), at = t => { const x = new Date(t); return (x.getHours()+x.getMinutes()/60-lo)*HOUR; };
    const col = x => { // citas que coinciden, en paralelo
      const evs = cs.filter(c => same(c.start,x)), out = []; let group = [], until = 0;
      const flush = () => { const lanes = []; group.forEach(c => { let l = lanes.findIndex(e => e<=c.start); if (l<0) l = lanes.length; lanes[l] = end(c); c._l = l; }); group.forEach(c => out.push([c,lanes.length])); group = []; };
      for (const c of evs) { if (group.length && c.start>=until) flush(); group.push(c); until = Math.max(until&&group.length>1?until:0,end(c)); } flush();
      return out.map(([c,n]) => `<button type="button" class="w-ev ${c.status} ${c.kind}" data-w="cita" data-k="${esc(c.id)}" style="top:${at(c.start)}px;height:${Math.max(24,Math.min(c.minutes/60*HOUR,(hi*HOUR-lo*HOUR)-at(c.start))-2)}px;left:${c._l/n*100}%;width:calc(${100/n}% - 3px)" title="${esc(c.client)} · ${esc(c.title)}"><b>${esc(c.client)}</b><small>${hm(c.start)} · ${c.status==='pending'?STATUS.pending:KIND[c.kind]}</small></button>`).join('');
    };
    return `<section class="w-card w-week"><div class="w-wkhead"><span></span>${days.map(x => `<div class="${same(x,now)?'today':''}"><small>${x.toLocaleDateString('es-ES',{ weekday:'short' }).replace('.','')}</small><b>${x.getDate()}</b></div>`).join('')}</div>
      <div class="w-wkbody" style="height:${(hi-lo)*HOUR}px;--h:${HOUR}px"><div class="w-hours" aria-hidden="true">${[...Array(hi-lo)].map((_,i) => `<span style="top:${i*HOUR}px">${Panel.pad2(lo+i)}:00</span>`).join('')}</div>
      ${days.map(x => `<div class="w-col ${same(x,now)?'today':''}" data-w="slotAt" data-k="${x.getTime()}" data-lo="${lo}">${same(x,now)&&now.getHours()>=lo&&now.getHours()<hi?`<i class="w-now" style="top:${at(now)}px"></i>`:''}${col(x)}</div>`).join('')}</div></section>
      <p class="muted">Pulsa en un hueco para crear una cita a esa hora.</p>`;
  }
  const defaultStart = d0 => { const x = mid(d0), n = new Date(); if (same(x,n)) { x.setHours(n.getHours()+1); return x.getTime(); } x.setHours(10); return x.getTime(); };

  function form({ thread = '', start = null, edit = null } = {}) {
    const s = new Date(edit?.start || start || defaultStart(day && day>=mid(Date.now()) ? day : Date.now())), kind = edit?.kind || 'presencial', mins = edit?.minutes || 60;
    const durations = [30,45,60,75,90,120]; if (!durations.includes(mins)) durations.push(mins);
    const el = Panel.openDialog(edit?'Cambiar cita':'Nueva cita', `${edit?.id && !edit.thread ? `<label>Nombre<input class="field" name="client" maxlength="60" required value="${esc(edit.client)}"></label><input type="hidden" name="thread" value="">` : Panel.clientSelect(edit?.thread || thread || Panel.data?.clients[0]?.id)}
      <div class="w-seg full" role="radiogroup" aria-label="Tipo de cita">${Object.entries(KIND).map(([k,l]) => `<label><input type="radio" name="kind" value="${k}" ${k===kind?'checked':''}><span>${l}</span></label>`).join('')}</div>
      <label>Título<input class="field" name="title" maxlength="80" required value="${esc(edit?.title||'Entrenamiento personal')}"></label>
      <div class="w-three"><label>Día<input class="field" type="date" name="date" required min="${Panel.isoDay(new Date())}" value="${Panel.isoDay(s)}"></label><label>Hora<input class="field" type="time" name="time" required step="300" value="${Panel.pad2(s.getHours())}:${Panel.pad2(s.getMinutes())}"></label>
      <label>Duración<select class="field" name="minutes">${durations.sort((a,b) => a-b).map(m => `<option value="${m}" ${m===mins?'selected':''}>${m<60?`${m} min`:m%60?`${Math.floor(m/60)} h ${m%60} min`:`${m/60} h`}</option>`).join('')}</select></label></div>
      <label><span class="w-placelabel"></span><input class="field" name="place" maxlength="300" value="${esc(edit?.place||'')}"></label>
      ${edit?'':`<label>Repetir<select class="field" name="repeat">${[1,2,4,6,8,12].map(n => `<option value="${n}">${n===1?'No se repite':`Cada semana, ${n} semanas`}</option>`).join('')}</select></label>`}
      <label>Nota (la verá el cliente)<textarea class="field" name="notes" rows="2" maxlength="400">${esc(edit?.notes||'')}</textarea></label>
      <p class="w-clash" role="status"></p><button class="btn wide" type="submit">${edit?'Guardar cambios':'Crear cita'}</button><p class="muted w-hint"></p>`,
      async (v, box) => {
        const starts = times(v), other = !v.thread;
        if (starts.some(t => !(t>Date.now()))) throw Error('Elige una hora futura.');
        const place = v.place.trim(); if (v.kind==='video' && place && !safeUrl(place)) throw Error('El enlace debe empezar por https://');
        const moved = edit && (starts[0]!==edit.start || +v.minutes!==edit.minutes || v.kind!==edit.kind || place!==edit.place);
        await Panel.post('book',{ id:edit?.id||'', thread:v.thread, client:other?v.client.trim():'', title:v.title.trim(), kind:v.kind, place, notes:v.notes.trim(), minutes:+v.minutes, starts });
        box.close();
        if (v.thread && (!edit || moved)) await Panel.post('send',{ id:v.thread, key:crypto.randomUUID(), body:`${edit?'Cita cambiada':'Cita propuesta'}: ${v.title.trim()}, ${new Date(starts[0]).toLocaleDateString('es-ES',{ weekday:'long', day:'numeric', month:'long' })} a las ${hm(starts[0])}${starts.length>1?`, ${starts.length} semanas seguidas`:''}. Confírmala aquí arriba o en «Mis citas».` }).catch(() => toast('Cita guardada, pero no se pudo avisar por el chat'));
        week = monday(starts[0]); day = mid(starts[0]); toast(edit?'Cita actualizada':starts.length>1?`${starts.length} citas creadas`:'Cita creada');
        await refresh();
      });
    const f = el.querySelector('form');
    const times = v => { const [y,m,d] = v.date.split('-').map(Number), [h,mi] = v.time.split(':').map(Number); return [...Array(+(v.repeat||1))].map((_,i) => new Date(y,m-1,d+i*7,h,mi).getTime()); };
    const sync = () => {
      const v = Object.fromEntries(new FormData(f)), video = v.kind==='video';
      el.querySelector('.w-placelabel').textContent = video ? 'Enlace de la videollamada' : 'Lugar';
      f.place.placeholder = video ? 'https://meet.google.com/…' : 'Gimnasio, parque, domicilio…'; f.place.inputMode = video ? 'url' : 'text';
      el.querySelector('.w-hint').textContent = (video ? 'Crea la reunión en Meet, Zoom o Teams y pega aquí el enlace. ' : '') + (v.thread ? 'El cliente recibirá un aviso en el chat para confirmarla.' : '');
      let hit = null; if (v.date && v.time) for (const t of times(v)) hit ||= ag.own.find(c => c.id!==edit?.id && live(c) && c.start<t+v.minutes*6e4 && end(c)>t);
      el.querySelector('.w-clash').textContent = hit ? `Coincide con ${hit.client}, ${new Date(hit.start).toLocaleDateString('es-ES',{ day:'numeric', month:'short' })} a las ${hm(hit.start)}.` : '';
    };
    Panel.wireOther(el); f.addEventListener('input', sync); f.addEventListener('change', sync); sync();
  }

  // ---------- detalle ----------
  function detail(c) {
    const own = mine(c), future = c.start>Date.now(), on = end(c)>Date.now() && live(c), url = c.kind==='video' && safeUrl(c.place);
    Panel.openDialog(c.title, `<dl class="w-dl"><dt>${own?'Cliente':'Entrenador'}</dt><dd>${esc(who(c))}</dd><dt>Cuándo</dt><dd>${new Date(c.start).toLocaleDateString('es-ES',{ weekday:'long', day:'numeric', month:'long' })}, ${hm(c.start)}–${hm(end(c))}</dd><dt>Tipo</dt><dd>${KIND[c.kind]}</dd>${c.place?`<dt>${url?'Enlace':'Lugar'}</dt><dd>${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>`:esc(c.place)}</dd>`:''}${c.notes?`<dt>Nota</dt><dd>${esc(c.notes)}</dd>`:''}<dt>Estado</dt><dd><span class="w-tag ${c.status==='pending'?'warn':''}">${STATUS[c.status]}</span></dd></dl>
      ${url&&on?`<a class="btn wide" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Entrar en la videollamada</a>`:''}
      ${!own&&c.status==='pending'&&future?`<div class="w-two"><button type="button" class="btn" data-d="confirmed">Confirmar</button><button type="button" class="btn ghost" data-d="declined">No puedo</button></div>`:''}
      ${on?`<div class="w-two">${own&&future?'<button type="button" class="btn ghost" data-d="edit">Cambiar</button>':''}<button type="button" class="btn ghost" data-d="ics">Añadir a mi calendario</button></div>`:''}
      ${own&&c.thread?'<button type="button" class="btn ghost wide" data-d="chat">Abrir chat</button>':''}
      ${on&&(own||c.status==='confirmed')?'<button type="button" class="btn ghost danger wide" data-d="cancel">Cancelar cita</button>':''}`, null, async (a,k,b,box) => {
      if (a==='edit') { box.close(); return form({ edit:c }); }
      if (a==='chat') { box.close(); return go('thread',{ id:c.thread }); }
      if (a==='ics') return ics(c);
      if (a==='cancel') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Pulsa otra vez para cancelarla'; return; } await call('cancelBook',{ id:c.id }); box.close(); toast('Cita cancelada'); return after(); }
      await call('answer',{ id:c.id, status:a }); box.close(); toast(a==='confirmed'?'Cita confirmada':'Cita rechazada'); await after();
    });
  }
  // Llamada propia: sirve también desde el chat y desde Inicio, donde no hay panel montado.
  async function call(action, fields) {
    const r = await accountFetch('/entrenadores',{ method:'POST', headers:{ Authorization:'Bearer '+acct.token,'Content-Type':'application/json' }, body:JSON.stringify({ id:'', action, ...fields }) });
    const out = await r.json().catch(() => ({})); if (!r.ok) throw Error(out.error||'No se pudo completar.'); return out;
  }
  async function after() { await load(call); if (V.p==='thread') strip(); else if (Panel.alive) Panel.draw(); else if (V.p==='inicio') render(); }
  function ics(c) {
    const z = t => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g,''), t = s => String(s||'').replace(/([\\;,])/g,'\\$1').replace(/\r?\n/g,'\\n');
    const text = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Harder Flame//Citas//ES','BEGIN:VEVENT',`UID:${c.id}@forja`,`DTSTAMP:${z(Date.now())}`,`DTSTART:${z(c.start)}`,`DTEND:${z(end(c))}`,`SUMMARY:${t(c.title+' · '+who(c))}`,`LOCATION:${t(c.place)}`,`DESCRIPTION:${t(c.notes)}`,'END:VEVENT','END:VCALENDAR'].join('\r\n');
    const file = new File([text],'cita-forja.ics',{ type:'text/calendar' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files:[file] })) return navigator.share({ files:[file] }).catch(() => {});
    Panel.download(file);
  }

  // ---------- cliente ----------
  const booked = () => ag.booked.filter(c => live(c) && end(c)>Date.now()).sort((a,b) => a.start-b.start);
  const ask = c => c.status==='pending' && c.start>Date.now() && !mine(c) ? `<div class="w-two"><button type="button" class="btn sm" data-w="yes" data-k="${esc(c.id)}">Confirmar</button><button type="button" class="btn ghost sm" data-w="no" data-k="${esc(c.id)}">No puedo</button></div>` : '';
  function clientView() {
    const next = booked(), old = ag.booked.filter(c => !next.includes(c)).sort((a,b) => b.start-a.start).slice(0,10);
    return `<section class="w-card"><div class="w-head"><h2>Próximas</h2></div>${next.map(c => line(c)+ask(c)).join('') || Panel.empty('calendar','No tienes citas próximas','Cuando tu entrenador te proponga una, podrás confirmarla aquí.')}</section>${old.length?`<section class="w-card"><div class="w-head"><h2>Anteriores</h2></div>${old.map(line).join('')}</section>`:''}`;
  }
  // Franja sobre el chat con las próximas citas de esa conversación.
  function strip() {
    const box = $('#citaStrip'); if (!box) return;
    const cs = [...upcoming(), ...booked()].filter(c => c.thread===V.id).sort((a,b) => a.start-b.start).slice(0,2);
    box.innerHTML = cs.map(c => line(c)+ask(c)).join(''); box.hidden = !cs.length;
  }
  async function thread() { try { await load(call); strip(); } catch {} }
  function homeCard() {
    if (!acct || trainerMode()) return '';
    const c = booked()[0]; return c ? `<button class="tcard quiet" data-a="citas">${uiIcon('calendar')}<span><b>${c.status==='pending'?'Confirma tu cita':'Próxima cita'}</b><small>${dayName(c.start)}, ${hm(c.start)} · ${esc(who(c))}</small></span>${uiIcon('chevron')}</button>` : '';
  }
  let checked = null;
  async function check() { // al abrir la app, una vez por sesión
    if (!acct || checked===acct.token) return; checked = acct.token; reset();
    try { await load(call); if (V.p==='inicio' && booked().length) render(); } catch {}
  }
  const actions = {
    cita:k => detail(find(k)), week:k => { week = +k ? shift(week,+k) : monday(Date.now()); day = +k ? week : mid(Date.now()); Panel.draw(); Motion.slide(document.querySelector('#ws .w-wkbody,#ws .w-days'), +k || 1); if (!span || week.getTime()<span[0] || shift(week,7).getTime()>span[1]) return refresh(); },
    day:k => { day = new Date(+k); Panel.draw(); }, slot:k => form({ start:+k }),
    slotAt:(k,b,e) => { const y = e.clientY-b.getBoundingClientRect().top, half = Math.floor(y/HOUR*2), x = new Date(+k); x.setHours(+b.dataset.lo,half*30); if (x.getTime()<Date.now()) return toast('Elige una hora futura'); form({ start:x.getTime() }); },
    yes:k => call('answer',{ id:k, status:'confirmed' }).then(() => { toast('Cita confirmada'); return after(); }),
    no:k => call('answer',{ id:k, status:'declined' }).then(() => { toast('Cita rechazada'); return after(); }),
  };
  document.addEventListener('click', async e => { const b = e.target.closest('#citaStrip [data-w]'); if (!b || b.disabled) return; b.disabled = true; try { await actions[b.dataset.w]?.(b.dataset.k,b,e); } catch (err) { toast(err.message); } b.disabled = false; });
  wide.addEventListener('change', () => { if (V.p==='agenda' && Panel.alive) Panel.draw(); });
  return { load, reset, upcoming, of, line, trainerView, clientView, form, actions, thread, homeCard, check };
})();
