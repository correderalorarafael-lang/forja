// Espacio de trabajo del entrenador: panel, clientes, rutinas, dietas y recibos. El calendario está en citas.js.
const Panel = (() => {
  const VIEWS = { dashboard:'Panel', clientes:'Clientes', rutinas:'Rutinas', dietas:'Dietas', recibos:'Ingresos', agenda:'Calendario', citas:'Mis citas' };
  const n0 = v => Number(v) || 0, pad2 = v => String(v).padStart(2,'0');
  const isoDay = d => `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
  const monthKey = d => isoDay(d).slice(0,7);
  const parseDay = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d||1); };
  const euro = c => (c/100).toLocaleString('es-ES',{style:'currency',currency:'EUR',minimumFractionDigits:c%100?2:0,maximumFractionDigits:2,useGrouping:'always'});
  const int = v => n0(v).toLocaleString('es-ES',{useGrouping:'always'});
  const plural = (n, one, many) => `${int(n)} ${n===1?one:many}`;
  const st = { chart:'ingresos', range:6, find:'', group:'todos', edit:null, muscle:'', exFind:'' };
  let api, body, d = null, owner = null;
  const post = (action, fields = {}) => api(action, { id:'', ...fields });
  const alive = () => body?.isConnected;

  // ---------- datos ----------
  async function loadData() { d = await post('dashboard'); owner = acct?.token; trainerPending = pendingTotal(); trainerNav(); return d; }
  const pendingTotal = () => (d?.clients||[]).reduce((n,c) => n+n0(c.pending), 0);
  const nameOf = c => c.alias || 'Cliente';
  const months = n => { const now = new Date(); return [...Array(n)].map((_,i) => { const m = new Date(now.getFullYear(), now.getMonth()-n+1+i, 1);
    return { key:monthKey(m), short:m.toLocaleDateString('es-ES',{month:'short'}).replace('.',''), long:m.toLocaleDateString('es-ES',{month:'long',year:'numeric'}) }; }); };
  const recorded = () => (d.paid||[]).length > 0;
  function income(n) {
    const real = recorded(), src = new Map((real ? d.paid : d.months||[]).map(m => [m.month, m]));
    return { real, rows:months(n).map(m => ({ ...m, cents:n0(src.get(m.key)?.cents), n:n0(src.get(m.key)?.n) })) };
  }
  function clientRows() {
    const shared = new Map((d.activity||[]).map(a => { let ds=[]; try { ds=JSON.parse(a.days)||[]; } catch {} return [a.thread, ds.map(Number)]; }));
    return d.clients.map(c => {
      const ds = shared.get(c.id);
      if (!ds) return { c, state:'none', note:'No comparte su actividad' };
      const wk = ds.filter(x => x>d.today-7 && x<=d.today).length, prev = ds.filter(x => x>d.today-14 && x<=d.today-7).length;
      const last = ds.length ? Math.max(...ds) : null, since = last==null ? null : d.today-last;
      if (since==null || since>=7) return { c, state:'idle', note:since==null ? 'Sin entrenos en 4 semanas' : `Último entreno hace ${since} días` };
      return { c, state:prev>wk ? 'worse' : 'well', note:`${plural(wk,'día','días')} esta semana · ${prev} la anterior` };
    });
  }
  const STATES = { well:'Van bien', worse:'Entrenan menos', idle:'Sin entrenar', none:'Sin datos' };

  // ---------- piezas ----------
  const btn = (label, w, k='', cls='') => `<button type="button" class="btn sm ${cls||'ghost'}" data-w="${w}" data-k="${esc(k)}">${label}</button>`;
  const kpi = (label, value, foot, w='') => `<${w?`button type="button" data-w="go" data-k="${w}"`:'div'} class="w-kpi"><span>${label}</span><b>${value}</b><small>${foot}</small></${w?'button':'div'}>`;
  const trendTag = (now, before, tail) => !before ? `<em>${tail}</em>` : (p => `<em class="${p>0?'up':p<0?'down':''}">${p>0?'↑ +':p<0?'↓ ':''}${p} %</em> ${tail}`)(Math.round((now-before)/before*100));
  const empty = (icon, title, text, action='') => `<div class="w-empty">${uiIcon(icon)}<b>${title}</b><p>${text}</p>${action}</div>`;
  function ticks(max, whole) {
    const raw = Math.max(max, whole?4:1)/4, p = 10**Math.floor(Math.log10(raw)); let s = [1,2,2.5,5,10].map(x => x*p).find(x => x>=raw-1e-9);
    if (whole) s = Math.max(1, Math.ceil(s));
    return [0,1,2,3,4].map(i => i*s);
  }
  // Gráfica de área: una serie, cursor al pasar o con flechas, y tabla equivalente.
  const plots = new Map();
  function areaChart(id, rows, { fmt, axis=fmt, whole=false, label }) {
    const tk = ticks(Math.max(0,...rows.map(r => r.v)), whole), top = tk[4], X = i => rows.length>1 ? i/(rows.length-1)*100 : 50, Y = v => 100-v/top*100;
    const pts = rows.map((r,i) => `${X(i).toFixed(2)},${Y(r.v).toFixed(2)}`).join(' L'), last = rows.at(-1);
    plots.set(id, { rows, X, Y, fmt });
    return `<div class="w-plot"><div class="w-y" aria-hidden="true">${tk.map(t => `<span style="bottom:${t/top*100}%">${axis(t)}</span>`).join('')}</div>
      <div class="w-area" data-plot="${id}" tabindex="0" role="img" aria-label="${esc(label)}. Último dato: ${esc(last.name)}, ${esc(fmt(last.v))}. Usa las flechas para recorrerla.">
        ${tk.map(t => `<i class="w-grid" style="bottom:${t/top*100}%"></i>`).join('')}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="wg-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--acc)" stop-opacity=".22"/><stop offset="1" stop-color="var(--acc)" stop-opacity=".02"/></linearGradient></defs>
          <path d="M${X(0)},100 L${pts} L${X(rows.length-1)},100Z" fill="url(#wg-${id})"/><path d="M${pts}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
        <i class="w-cross" hidden></i><i class="w-dot" style="left:${X(rows.length-1)}%;top:${Y(last.v)}%"></i><div class="w-tip" hidden></div></div>
      <div class="w-x" aria-hidden="true">${rows.map((r,i) => r.tick ? `<span style="left:${X(i)}%">${r.tick}</span>` : '').join('')}</div></div>
      <details class="w-table"><summary>Ver datos en tabla</summary><table><tbody>${rows.map(r => `<tr><th scope="row">${esc(r.name)}</th><td>${fmt(r.v)}</td></tr>`).join('')}</tbody></table></details>`;
  }
  function hover(el, i) {
    const p = plots.get(el.dataset.plot); if (!p) return;
    const tip = el.querySelector('.w-tip'), cross = el.querySelector('.w-cross'), dot = el.querySelector('.w-dot');
    const off = i==null, at = off ? p.rows.length-1 : Math.max(0, Math.min(p.rows.length-1, i)), r = p.rows[at];
    el.dataset.at = off ? '' : at;
    tip.hidden = cross.hidden = off;
    dot.style.left = cross.style.left = p.X(at)+'%'; dot.style.top = p.Y(r.v)+'%';
    if (off) return;
    tip.innerHTML = `<b>${p.fmt(r.v)}</b><small>${esc(r.name)}</small>`;
    tip.style.left = Math.max(12, Math.min(88, p.X(at)))+'%';
  }

  // ---------- Panel ----------
  function mainChart() {
    if (st.chart==='visitas') {
      const by = new Map((d.series||[]).map(s => [s.day, n0(s.n)]));
      const rows = [...Array(30)].map((_,i) => { const day = d.today-29+i, dt = new Date(day*864e5), o = { timeZone:'UTC', day:'numeric', month:'short' };
        return { v:by.get(day)||0, name:dt.toLocaleDateString('es-ES',o), tick:(29-i)%7===0 ? dt.toLocaleDateString('es-ES',o).replace('.','') : '' }; });
      return areaChart('main', rows, { fmt:v => plural(v,'visita','visitas'), axis:int, whole:true, label:'Visitas a tu anuncio en los últimos 30 días' });
    }
    const { rows, real } = income(st.range);
    return areaChart('main', rows.map(m => ({ v:m.cents/100, name:m.long, tick:m.short })), { fmt:v => euro(Math.round(v*100)), axis:v => int(v)+' €', whole:true, label:real ? 'Ingresos registrados por mes' : 'Ingresos estimados por mes' });
  }
  function dashboardView() {
    const views = n0(d.views?.now), { rows, real } = income(12), cur = rows[11], prev = rows[10];
    const hired = d.clients.filter(c => c.hires>0), pend = d.clients.filter(c => c.pending>0), f = d.funnel||{};
    const hello = (S.profile.name||'').trim().split(' ')[0];
    if (!views && !d.clients.length && !recorded()) return `<p class="w-hello">${hello?`Hola, ${esc(hello)}`:'Hola'}</p>
      <section class="w-card">${empty('user','Empieza por aquí','Tu panel se llenará solo cuando los clientes vean tu anuncio, te escriban y contraten.',`<div class="w-start">${btn('Revisar mi anuncio','ad','','wide')}${btn('Preparar una rutina','newRoutine')}${btn('Registrar un cobro','pay')}</div>`)}</section>`;
    const steps = [['Visitas',views],['Conversaciones',n0(f.contacts)],['Solicitudes',n0(f.requests)],['Contratan',n0(f.hired)]], big = Math.max(1,...steps.map(s => s[1]));
    const groups = clientRows(), count = k => groups.filter(g => g.state===k).length, care = groups.filter(g => g.state==='idle'||g.state==='worse').slice(0,4);
    const next = Citas.upcoming(3);
    // Lo último del chat es del cliente y no es una solicitud (esas ya tienen su aviso).
    const waiting = d.clients.filter(c => c.lastPro===0 && !c.pending), active = (d.services||[]).filter(s => s.active).length;
    return `<p class="w-hello">${hello?`Hola, ${esc(hello)}. `:''}${new Date().toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'})}</p>
      ${pend.length ? `<section class="w-alert"><span class="w-alert-dot"></span><div><b>${plural(pendingTotal(),'solicitud espera','solicitudes esperan')} tu respuesta</b><small>${esc(pend.slice(0,3).map(nameOf).join(', '))}${pend.length>3?` y ${pend.length-3} más`:''}</small></div>${btn('Responder','thread',pend[0].id,'main')}</section>` : ''}
      ${waiting.length ? `<section class="w-card"><div class="w-head"><h2>${plural(waiting.length,'mensaje sin responder','mensajes sin responder')}</h2></div>${waiting.slice(0,3).map(c => `<button type="button" class="w-row" data-w="thread" data-k="${esc(c.id)}">${face(c)}<span><b>${esc(nameOf(c))}</b></span><em>Responder</em></button>`).join('')}</section>` : ''}
      <div class="w-quick">${[['rutinas','Rutinas','exercise'],['dietas','Dietas','note'],['recibos','Ingresos','bars']].map(([k,l,i]) => `<button type="button" data-w="go" data-k="${k}">${uiIcon(i)}${l}</button>`).join('')}</div>
      <div class="w-kpis">
        ${kpi(real?'Ingresos este mes':'Ingresos estimados', euro(cur.cents), prev.cents?`Mes pasado: ${euro(prev.cents)}`:real?plural(cur.n,'cobro','cobros'):'Según servicios aceptados','recibos')}
        ${kpi('Clientes', int(hired.length), d.clients.length>hired.length?`+ ${plural(d.clients.length-hired.length,'contacto','contactos')} sin contratar`:'Han contratado contigo','clientes')}
        ${kpi('Visitas en 30 días', int(views), trendTag(views, n0(d.views?.before), n0(d.views?.before)?'vs. 30 días antes':'a tu anuncio'))}
        ${kpi('Valoración', d.rating?.n ? n0(d.rating.avg).toFixed(1).replace('.',',')+' <i>/ 5</i>' : '—', d.rating?.n ? plural(d.rating.n,'reseña','reseñas') : 'Aún sin reseñas')}
      </div>
      <section class="w-card"><div class="w-head"><h2>${st.chart==='visitas'?'Visitas a tu anuncio':real?'Ingresos':'Ingresos estimados'}</h2><div class="w-seg" role="group" aria-label="Gráfica">
        ${[['ingresos','Ingresos'],['visitas','Visitas']].map(([k,l]) => `<button type="button" data-w="chart" data-k="${k}" aria-pressed="${st.chart===k}">${l}</button>`).join('')}</div></div>
        ${mainChart()}
        ${st.chart==='ingresos' ? `<div class="w-foot"><span>${real?'Suma de los cobros que has registrado.':'Estimación por solicitudes aceptadas. Registra tus cobros para ver la cifra real.'}</span>${btn('Registrar cobro','pay')}</div>`:''}</section>
      <div class="w-cols">
        <section class="w-card"><div class="w-head"><h2>Próximas citas</h2>${btn('Ver calendario','go','agenda')}</div>
          ${next.length ? next.map(Citas.line).join('') : `<p class="muted">No tienes citas próximas.</p>${btn('Nueva cita','book')}`}</section>
        <section class="w-card"><div class="w-head"><h2>Tus clientes esta semana</h2>${btn('Ver todos','go','clientes')}</div>${statusBar(count)}
          ${care.map(g => `<button type="button" class="w-row" data-w="thread" data-k="${esc(g.c.id)}">${face(g.c)}<span><b>${esc(nameOf(g.c))}</b><small>${g.note}</small></span><em>Escribir</em></button>`).join('')}</section>
        <section class="w-card"><div class="w-head"><h2>De visita a cliente</h2><small class="muted">30 días</small></div>
          <div class="w-funnel">${steps.map(([l,v]) => `<div><span>${l}</span><div><i style="width:${v/big*100}%"></i></div><b>${int(v)}</b></div>`).join('')}</div></section>
        <section class="w-card"><div class="w-head"><h2>Tu precio y servicios</h2><small class="muted">${plural(active,'activo','activos')}</small></div>${priceBox()}${serviceList()}</section>
      </div>`;
  }
  const face = c => `<span class="w-face" aria-hidden="true">${esc(nameOf(c).trim().charAt(0).toUpperCase())}</span>`;
  function statusBar(count) {
    const total = d.clients.length; if (!total) return '<p class="muted">Aún no tienes clientes.</p>';
    if (count('none')===total) return '<p class="muted">Ningún cliente comparte aún su actividad. Pídeles en el chat que activen «Compartir mi actividad».</p>';
    const ks = Object.keys(STATES).filter(count);
    return `<div class="w-stack" aria-hidden="true">${ks.map(k => `<i class="s-${k}" style="flex:${count(k)}"></i>`).join('')}</div><div class="w-legend">${ks.map(k => `<span><i class="s-${k}"></i>${STATES[k]} <b>${count(k)}</b></span>`).join('')}</div>`;
  }
  function priceBox() {
    if (!d.ad || !d.zone) return `<p class="muted">${d.ad?'Aún no hay suficientes entrenadores en tu zona para comparar tu precio.':'Publica un precio en tu anuncio para compararlo con tu zona.'}</p>`;
    const diff = Math.round((d.ad.cents-d.zone.cents)/d.zone.cents*100);
    return `<div class="w-compare"><div><small>Tu anuncio</small><b>${euro(d.ad.cents)}</b></div><div><small>Media en ${esc(d.location||'tu zona')}</small><b>${euro(d.zone.cents)}</b></div></div>
      <p class="muted">${diff>15?'Estás por encima de la media: explica en tu anuncio qué incluyes y tus resultados.':diff<-15?'Estás por debajo de la media: tienes margen para subir el precio.':'Tu precio está en línea con la zona.'}</p>`;
  }
  const serviceList = () => [...(d.services||[])].sort((a,b) => b.hires-a.hires||b.asked-a.asked).slice(0,5).map(s => `<div class="w-line"><span><b>${esc(s.title)}</b><small>${plural(s.asked,'solicitud','solicitudes')} · ${plural(s.hires,'contratado','contratados')}${s.active?'':' · retirado'}</small></span><b>${euro(s.cents)}</b></div>`).join('');

  // ---------- Clientes ----------
  function clientsView() {
    if (!d.clients.length) return `<section class="w-card">${empty('user','Aún no tienes clientes','Aparecerán aquí cuando te escriban desde tu anuncio.',btn('Ver mi anuncio','ad','','main'))}</section>`;
    const all = clientRows(), count = k => all.filter(g => g.state===k).length;
    return `<div class="w-bar"><input type="search" class="field" data-find="clients" placeholder="Buscar cliente" aria-label="Buscar cliente" value="${esc(st.find)}">
      <div class="w-chips">${[['todos',`Todos ${all.length}`],...Object.entries(STATES).filter(([k]) => count(k)).map(([k,l]) => [k,`${l} ${count(k)}`])].map(([k,l]) => `<button type="button" class="chip ${st.group===k?'on':''}" aria-pressed="${st.group===k}" data-w="group" data-k="${k}">${l}</button>`).join('')}</div></div>
      <section class="w-card w-clients" id="wClients">${clientList()}</section>`;
  }
  function clientList() {
    const q = norm(st.find.trim()), rows = clientRows().filter(g => (st.group==='todos'||g.state===st.group) && norm(nameOf(g.c)).includes(q));
    return rows.map(({ c, state, note }) => `<article class="w-client">${face(c)}
      <div class="w-who"><b>${esc(nameOf(c))}</b>${c.pending?`<span class="w-tag warn">${plural(c.pending,'pendiente','pendientes')}</span>`:''}<small>${c.hires?`${plural(c.hires,'servicio','servicios')} · ${euro(c.cents)}`:'Sin contratar aún'}</small></div>
      <div class="w-state"><span class="w-tag"><i class="s-${state}"></i>${STATES[state]}</span><small>${note}</small></div>
      <div class="w-acts">${btn('Ficha','ficha',c.id)}${btn('Chat','thread',c.id,'main')}${btn('Rutina','sendRoutineTo',c.id)}${btn('Dieta','dietFor',c.id)}${btn('Cita','book',c.id)}${btn('Cobro','pay',c.id)}</div></article>`).join('') || '<p class="muted">Ningún cliente coincide.</p>';
  }

  // ---------- Ficha del cliente ----------
  const date = t => new Date(t).toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'});
  async function ficha(id) {
    const c = d.clients.find(x => x.id===id); if (!c) return;
    const [{ messages }] = await Promise.all([post('thread',{ id }), Citas.load().catch(() => {})]);
    const g = clientRows().find(x => x.c.id===id), shared = (d.activity||[]).find(a => a.thread===id);
    let days = []; try { days = JSON.parse(shared?.days||'[]').map(Number).filter(x => x>d.today-28 && x<=d.today); } catch {}
    const line = (a,b,right='') => `<div class="w-line"><span><b>${esc(a)}</b><small>${esc(b)}</small></span><b>${esc(right)}</b></div>`;
    const part = (title, list, none) => `<h3>${title}</h3>${list.length ? list.join('') : `<p class="muted">${none}</p>`}`;
    const states = { pending:'Te espera', accepted:'En marcha', declined:'Rechazada', cancelled:'Cancelada' };
    const plans = messages.filter(m => m.kind==='routine'||m.kind==='nutrition').map(m => { let n=''; try { n = JSON.parse(m.payload).name; } catch {}
      return line(n||(m.kind==='routine'?'Rutina':'Dieta'), `${m.kind==='routine'?'Rutina':'Dieta'} · ${date(m.created)}`); }).reverse();
    const paid = (d.payments||[]).filter(x => x.thread===id && !x.void);
    openDialog(nameOf(c), part('Entrenos', shared ? [line(plural(days.length,'día entrenado','días entrenados'), `Últimas 4 semanas · ${g.note}`)] : [], 'No comparte su actividad. Puede activarlo en el chat.')
      + part('Servicios', messages.filter(m => m.status).map(m => line(m.title||'Servicio', `${m.done?'Finalizado':states[m.status]} · ${date(m.created)}`, euro(n0(m.cents)))).reverse(), 'Sin contrataciones.')
      + part('Rutinas y dietas enviadas', plans.slice(0,10), 'Aún no le has enviado ninguna.')
      + part('Citas', Citas.of(id).slice(0,8).map(x => line(x.title||'Cita', `${date(x.start)}${x.status==='cancelled'||x.status==='declined'?' · Anulada':''}`)), 'Sin citas.')
      + part('Cobros anotados', paid.slice(0,8).map(x => line(x.concept, date(x.day+'T12:00'), euro(x.cents))), 'Ninguno.'));
  }

  // ---------- Diálogos ----------
  let dlg = null;
  function openDialog(title, html, onSubmit, onClick) {
    dlg?.remove();
    const el = dlg = document.createElement('dialog');
    el.className = 'w-dialog'; el.setAttribute('aria-labelledby','wDlgTitle');
    el.innerHTML = `<form novalidate><div class="w-head"><h2 id="wDlgTitle">${esc(title)}</h2><button type="button" class="icon" data-close aria-label="Cerrar">${uiIcon('x')}</button></div><div class="w-dlg">${html}</div><p role="alert"></p></form>`;
    document.body.append(el);
    const warn = t => { el.querySelector('[role=alert]').textContent = t; };
    let busy = false;
    const guard = async fn => { if (busy) return; busy = true; el.classList.add('busy'); warn(''); try { await fn(); } catch (e) { warn(e.message||'No se pudo completar.'); } finally { busy = false; el.classList.remove('busy'); } };
    el.addEventListener('close', () => { el.remove(); if (dlg===el) dlg = null; });
    el.addEventListener('click', e => { if (e.target===el || e.target.closest('[data-close]')) return el.close(); const b = e.target.closest('[data-d]'); if (b && onClick) guard(() => onClick(b.dataset.d, b.dataset.k, b, el)); });
    el.querySelector('form').addEventListener('submit', e => { e.preventDefault(); const f = e.target; if (!f.checkValidity()) return f.reportValidity(); if (onSubmit) guard(() => onSubmit(Object.fromEntries(new FormData(f)), el)); });
    el.showModal();
    return el;
  }
  const clientSelect = (sel='', other=true) => `<label>Cliente<select class="field" name="thread" ${other?'data-other':'required'}>${other?'':'<option value="">Elige un cliente</option>'}${(d?.clients||[]).map(c => `<option value="${esc(c.id)}" ${c.id===sel?'selected':''}>${esc(nameOf(c))}</option>`).join('')}${other?'<option value="">Otra persona…</option>':''}</select></label>${other?`<label class="w-other" ${d?.clients.length?'hidden':''}>Nombre<input class="field" name="client" maxlength="60" autocomplete="off"></label>`:''}`;
  function wireOther(el) { const s = el.querySelector('[data-other]'); if (!s) return; const o = el.querySelector('.w-other'), sync = () => { o.hidden = !!s.value; o.querySelector('input').required = !s.value; }; s.onchange = sync; sync(); }
  function toCents(t) {
    let s = String(t).replace(/[€\s]/g,'');
    if (s.includes(',')) s = s.replace(/\./g,'').replace(',','.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g,'');
    const c = Math.round(Number(s)*100); if (!s || !(c>0)) throw Error('Escribe un importe válido, por ejemplo 45,50.');
    if (c>1000000) throw Error('El máximo por cobro es 10.000 €.');
    return c;
  }
  function payDialog(thread='') {
    const service = (d.services||[]).find(s => s.active);
    const el = openDialog('Registrar cobro', `${clientSelect(thread||d.clients[0]?.id)}
      <label>Concepto<input class="field" name="concept" maxlength="80" required list="wConcepts" value="${esc(service?.title||'')}"></label><datalist id="wConcepts">${(d.services||[]).map(s => `<option value="${esc(s.title)}">`).join('')}</datalist>
      <div class="w-two"><label>Importe (€)<input class="field" name="amount" inputmode="decimal" required placeholder="45,00" autocomplete="off"></label><label>Fecha<input class="field" type="date" name="day" required max="${isoDay(new Date())}" value="${isoDay(new Date())}"></label></div>
      <button class="btn wide" type="submit">Guardar y crear recibo</button><p class="muted">Solo lo ves tú. Harder Flame no mueve dinero: apunta aquí lo que ya has cobrado.</p>`,
      async (v, box) => { await post('pay', { thread:v.thread, client:v.thread?'':v.client.trim(), concept:v.concept.trim(), day:v.day, cents:toCents(v.amount) }); await loadData(); box.close(); if (!alive()) return; draw(); toast('Cobro registrado'); if (d.payments?.[0]) receiptDialog(d.payments[0]); });
    wireOther(el); el.querySelector('[name=amount]').focus();
  }
  // Elige cliente; resuelve null si se cierra.
  const pickClient = title => new Promise(done => {
    const list = d?.clients||[];
    const el = openDialog(title, list.length ? list.map(c => `<button type="button" class="w-row" data-d="pick" data-k="${esc(c.id)}">${face(c)}<span><b>${esc(nameOf(c))}</b></span>${uiIcon('chevron')}</button>`).join('') : '<p class="muted">Todavía no tienes clientes a los que enviarlo.</p>', null,
      (a,k,b,box) => { done(list.find(c => c.id===k)); box.close(); });
    el.addEventListener('close', () => done(null));
  });

  // ---------- Recibos ----------
  const issuer = () => acct?.name || S.profile.name || 'Entrenador';
  const code = p => 'R-'+String(p.number).padStart(4,'0');
  const longDay = s => parseDay(s).toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'});
  function receiptsView() {
    const list = d.payments||[], { rows } = income(12), year = String(new Date().getFullYear()), paid = d.paid||[], ofYear = paid.filter(m => m.month.startsWith(year));
    const cur = paid.find(m => m.month===monthKey(new Date())), total = ofYear.reduce((n,m) => n+n0(m.cents),0), n = ofYear.reduce((a,m) => a+n0(m.n),0);
    if (!list.length) return `<section class="w-card">${empty('note','Lleva tus ingresos al día','Apunta cada cobro y Harder Flame te crea el recibo para compartirlo o imprimirlo, y la gráfica de tus ingresos.',btn('Registrar primer cobro','pay','','main'))}</section>`;
    const top = Math.max(1,...rows.map(r => r.cents)), by = new Map();
    for (const p of list) { const k = p.day.slice(0,7); by.set(k,[...(by.get(k)||[]),p]); }
    return `<div class="w-kpis three">${kpi('Este mes',euro(n0(cur?.cents)),plural(n0(cur?.n),'cobro','cobros'))}${kpi('En '+year,euro(total),plural(n,'cobro','cobros'))}${kpi('Cobro medio',n?euro(Math.round(total/n)):'—','En '+year)}</div>
      <section class="w-card"><div class="w-head"><h2>Últimos 12 meses</h2></div><div class="w-bars">${rows.map(r => `<div tabindex="0" role="img" aria-label="${r.long}: ${euro(r.cents)}"><span class="w-bartip"><b>${euro(r.cents)}</b><small>${r.long}</small></span><div><i style="height:${r.cents/top*100}%"></i></div><small aria-hidden="true">${r.short}</small></div>`).join('')}</div></section>
      <section class="w-card"><div class="w-head"><h2>Recibos</h2><div class="w-acts">${btn('Exportar CSV','csv')}${btn('Registrar cobro','pay','','main')}</div></div>
        ${[...by].sort((a,b) => a[0]<b[0]?1:-1).map(([k,ps]) => `<h3 class="w-month">${parseDay(k+'-01').toLocaleDateString('es-ES',{month:'long',year:'numeric'})}</h3>${ps.sort((a,b) => a.day<b.day?1:a.day>b.day?-1:b.number-a.number).map(p => `<button type="button" class="w-line ${p.void?'void':''}" data-w="receipt" data-k="${esc(p.id)}"><span><b>${esc(p.client)}</b><small>${code(p)} · ${esc(p.concept)} · ${parseDay(p.day).toLocaleDateString('es-ES',{day:'numeric',month:'short'})}${p.void?' · Anulado':''}</small></span><b>${euro(p.cents)}</b></button>`).join('')}`).join('')}
        <p class="muted">${list.length>=200?'Se muestran los últimos 200 cobros. ':''}Los recibos justifican un pago; no sustituyen a una factura.</p></section>`;
  }
  const receiptHtml = p => `<article class="w-receipt ${p.void?'void':''}"><header><b>Recibo ${code(p)}</b><span>${longDay(p.day)}</span></header>${p.void?'<p class="w-void">ANULADO</p>':''}
    <dl><dt>Emitido por</dt><dd>${esc(issuer())}</dd><dt>Recibido de</dt><dd>${esc(p.client)}</dd><dt>Concepto</dt><dd>${esc(p.concept)}</dd></dl><footer><span>Total</span><b>${euro(p.cents)}</b></footer><small>Justificante de pago. No es una factura.</small></article>`;
  function receiptDialog(p) {
    openDialog('Recibo', `${receiptHtml(p)}<div class="w-two"><button type="button" class="btn" data-d="share">Compartir</button><button type="button" class="btn ghost" data-d="print">Imprimir o PDF</button></div>${p.void?'':'<button type="button" class="btn ghost danger wide" data-d="void">Anular cobro</button>'}`, null, async (a,k,b,box) => {
      if (a==='share') {
        const text = `Recibo ${code(p)}${p.void?' (ANULADO)':''}\n${longDay(p.day)}\nDe: ${issuer()}\nPara: ${p.client}\n${p.concept}: ${euro(p.cents)}\nJustificante de pago, no es una factura.`;
        if (navigator.share) await navigator.share({ text }).catch(e => { if (e.name!=='AbortError') throw e; }); else { await navigator.clipboard.writeText(text); toast('Recibo copiado'); b.textContent = 'Copiado'; }
      }
      if (a==='print') { let area = $('#printArea'); if (!area) { area = document.createElement('div'); area.id = 'printArea'; document.body.append(area); } area.innerHTML = receiptHtml(p); box.close(); setTimeout(() => print(), 60); }
      if (a==='void') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Pulsa otra vez para anular'; return; } await post('voidPay',{ id:p.id }); await loadData(); box.close(); if (alive()) draw(); toast('Cobro anulado'); }
    });
  }
  async function exportCsv() {
    const cell = v => { let s = String(v??''); if (/^[=+\-@\t\r]/.test(s)) s = "'"+s; return `"${s.replace(/"/g,'""')}"`; };
    const text = '\ufeff'+[['Recibo','Fecha','Cliente','Concepto','Importe','Estado'],...(d.payments||[]).map(p => [code(p),p.day,p.client,p.concept,(p.cents/100).toFixed(2).replace('.',','),p.void?'Anulado':'Cobrado'])].map(r => r.map(cell).join(';')).join('\r\n');
    const file = new File([text],`harder-cobros-${isoDay(new Date())}.csv`,{ type:'text/csv' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files:[file] })) return navigator.share({ files:[file] }).catch(() => {});
    download(file);
  }
  function download(file) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

  // ---------- Rutinas ----------
  const routines = () => S.routines||[], routine = id => routines().find(r => r.id===id);
  function routinesView() {
    const r = st.edit && routine(st.edit); if (r) return editorView(r);
    st.edit = null;
    return `<div class="w-bar">${btn('Nueva rutina','newRoutine','','main')}</div>${routines().length ? `<div class="w-grid-cards">${routines().map(r => `<article class="w-card w-tpl"><h2>${esc(r.name)}</h2><p class="muted">${plural(r.items.length,'ejercicio','ejercicios')} · ${plural(r.items.reduce((n,i) => n+n0(i.sets),0),'serie','series')}</p>
      <p class="w-peek">${esc(r.items.slice(0,4).map(i => ex(i.exId).name).join(', '))}${r.items.length>4?'…':''}</p><div class="w-acts">${btn('Enviar','sendRoutine',r.id,'main')}${btn('Editar','editRoutine',r.id)}${btn('Duplicar','copyRoutine',r.id)}</div></article>`).join('')}</div>`
      : `<section class="w-card">${empty('list','Crea tu primera rutina','Prepárala una vez y envíala a todos los clientes que quieras.',btn('Nueva rutina','newRoutine','','main'))}</section>`}`;
  }
  const restOpts = v => { const o = [0,30,45,60,75,90,120,150,180,240,300]; if (!o.includes(v)) o.push(v); return o.sort((a,b) => a-b).map(s => `<option value="${s}" ${s===v?'selected':''}>${s?restTxt(s):'Sin descanso'}</option>`).join(''); };
  function itemsHtml(r) {
    if (!r.items.length) return empty('exercise','Añade el primer ejercicio','Búscalo en la lista y pulsa sobre él.');
    return `<div class="w-ihead" aria-hidden="true"><span></span><span>Ejercicio</span><span>Series</span><span>Repes</span><span>Descanso</span><span>Nota para el cliente</span><span></span></div>${r.items.map((it,i) => { const e = ex(it.exId), linked = i>0 && it.ss && it.ss===r.items[i-1].ss, nm = esc(e.name);
      return `<div class="w-item ${linked?'linked':''}" data-i="${i}"><button type="button" class="w-grip" draggable="true" tabindex="-1" aria-hidden="true">⠿</button><div class="w-iname"><b>${nm}</b><small>${esc(e.muscle||'')}${it.ss?` · Superserie ${ssLetter(r.items,i)}`:''}</small></div>
        <label><span>Series</span><input class="field" type="number" min="1" max="20" inputmode="numeric" data-wf="sets" value="${n0(it.sets)||3}" aria-label="Series de ${nm}"></label>
        <label><span>Repes</span><input class="field" maxlength="20" data-wf="reps" value="${esc(it.reps||'')}" placeholder="8-12" aria-label="Repeticiones de ${nm}"></label>
        <label><span>Descanso</span><select class="field" data-wf="rest" aria-label="Descanso de ${nm}">${restOpts(n0(it.rest ?? 90))}</select></label>
        <label class="w-note"><span>Nota</span><input class="field" maxlength="200" data-wf="note" value="${esc(it.note||'')}" placeholder="Opcional" aria-label="Nota de ${nm}"></label>
        <div class="w-iacts">${[['up','Subir',i===0],['down','Bajar',i===r.items.length-1],['link',linked?'Separar de la superserie':'Unir en superserie con el anterior',i===0],['trash','Quitar',false]].map(([k,l,off]) => `<button type="button" class="icon ${k==='link'&&linked?'on':''}" data-w="item" data-k="${k}" data-i="${i}" aria-label="${l}: ${nm}" title="${l}" ${off?'disabled':''}>${uiIcon(k)}</button>`).join('')}</div></div>`; }).join('')}`;
  }
  function libHtml() {
    const q = norm(st.exFind.trim()), found = allEx().filter(e => (!st.muscle||e.muscle===st.muscle) && norm(e.name).includes(q));
    return found.slice(0,60).map(e => `<button type="button" class="w-row" data-w="addEx" data-k="${esc(e.id)}">${thumb(e)}<span><b>${esc(e.name)}</b><small>${esc(e.muscle||'')}</small></span>${uiIcon('add')}</button>`).join('') + (found.length>60?`<p class="muted">${found.length-60} más. Escribe para afinar.</p>`:found.length?'':'<p class="muted">Sin resultados.</p>');
  }
  const editorView = r => `<div class="w-bar">${btn('‹ Todas las rutinas','closeRoutine')}<span class="muted" role="status" id="wSaved">Se guarda sola</span><div class="w-acts end">${btn('Eliminar','delRoutine',r.id,'ghost danger')}${btn('Enviar a cliente','sendRoutine',r.id,'main')}</div></div>
    <div class="w-editor"><section class="w-card"><input class="field w-title" id="wName" maxlength="80" value="${esc(r.name)}" aria-label="Nombre de la rutina" placeholder="Nombre de la rutina"><div id="wItems">${itemsHtml(r)}</div></section>
    <section class="w-card w-lib"><h2>Añadir ejercicios</h2><input type="search" class="field" data-find="ex" placeholder="Buscar ejercicio" aria-label="Buscar ejercicio" value="${esc(st.exFind)}"><div class="w-chips">${['',...MUSCLES].map(m => `<button type="button" class="chip ${st.muscle===m?'on':''}" aria-pressed="${st.muscle===m}" data-w="muscle" data-k="${m}">${m||'Todos'}</button>`).join('')}</div><div class="w-liblist" id="wLib">${libHtml()}</div></section></div>`;
  function touch(r, redraw=true) { r.u = Date.now(); save(); if (redraw) $('#wItems').innerHTML = itemsHtml(r); const s = $('#wSaved'); if (s) s.textContent = 'Guardado'; }
  // Una superserie necesita dos ejercicios seguidos: limpia los enlaces sueltos.
  function tidy(items) { items.forEach((it,i) => { if (it.ss && items[i-1]?.ss!==it.ss && items[i+1]?.ss!==it.ss) delete it.ss; }); }
  const payload = r => ({ kind:'routine', name:r.name.trim()||'Rutina', items:r.items.map(i => { const e = ex(i.exId); return { exId:i.exId, name:e.name, muscle:e.muscle||'', sets:Math.min(20,Math.max(1,Math.round(n0(i.sets))||1)), ...(i.ss?{ ss:String(i.ss) }:{}), ...(i.reps?{ reps:String(i.reps).slice(0,20) }:{}), ...(n0(i.rest)>0?{ rest:Math.min(900,Math.round(n0(i.rest))) }:{}), ...(i.note?{ note:String(i.note).slice(0,200) }:{}) }; }) });
  async function sendRoutine(r, c) {
    if (!r.items.length) return toast('Añade algún ejercicio antes de enviarla');
    if (r.items.length>40) return toast('Máximo 40 ejercicios por rutina');
    c ||= await pickClient(`Enviar «${r.name}»`); if (!c) return;
    const p = payload(r); await post('send',{ id:c.id, body:p.name, key:crypto.randomUUID(), attach:p }); toast(`Rutina enviada a ${nameOf(c)}`);
  }
  function chooseRoutine(c) {
    const list = routines().filter(r => r.items.length);
    openDialog(`Rutina para ${nameOf(c)}`, `${list.map(r => `<button type="button" class="w-row" data-d="send" data-k="${esc(r.id)}"><span><b>${esc(r.name)}</b><small>${plural(r.items.length,'ejercicio','ejercicios')}</small></span><em>Enviar</em></button>`).join('')||'<p class="muted">Todavía no tienes rutinas.</p>'}<button type="button" class="btn ghost wide" data-d="new">Crear una nueva</button>`, null, async (a,k,b,box) => {
      if (a==='new') { box.close(); return newRoutine(`Rutina de ${nameOf(c)}`.slice(0,80)); } await sendRoutine(routine(k), c); box.close(); });
  }
  function newRoutine(name='Nueva rutina') { const r = { id:uid(), name, items:[], u:Date.now() }; S.routines.push(r); save(); st.edit = r.id; if (V.p==='rutinas') draw(); else trainerGo('rutinas'); }

  // ---------- Dietas ----------
  const dishes = m => (m.meals||[]).reduce((n,x) => n+(x.items?.length||0), 0);
  function dietsView() {
    const tpl = S.menus||[];
    return `<section class="w-card w-hero"><div><h2>Crea una dieta en un par de minutos</h2><p class="muted">Pon las calorías y Harder Flame te sugiere el menú con recetas y macros. Cambia lo que quieras y envíalo.</p></div>${btn('Nueva dieta','newDiet','','main')}</section>
      ${d.clients.length?`<section class="w-card"><div class="w-head"><h2>Para un cliente</h2></div><div class="w-people">${d.clients.slice(0,24).map(c => `<button type="button" class="w-row" data-w="dietFor" data-k="${esc(c.id)}">${face(c)}<span><b>${esc(nameOf(c))}</b></span>${uiIcon('chevron')}</button>`).join('')}</div></section>`:''}
      <section class="w-card"><div class="w-head"><h2>Tus plantillas</h2></div>${tpl.length?tpl.map(m => `<button type="button" class="w-line" data-w="dietTpl" data-k="${esc(m.id)}"><span><b>${esc(m.name)}</b><small>${plural((m.meals||[]).length,'comida','comidas')}${dishes(m)?` · ${plural(dishes(m),'plato','platos')}`:''}</small></span><em>Usar</em></button>`).join(''):'<p class="muted">Guarda un menú como plantilla desde el editor para reutilizarlo.</p>'}</section>`;
  }
  function diet(c, tpl) {
    const key = c?.id || 'plantilla';
    if (tpl) menuDrafts.set(key, { name:tpl.name, notes:'', meals:structuredClone(tpl.meals||[]), cfg:{ kcal:2000,p:'',c:'',f:'',count:Math.max(1,(tpl.meals||[]).length)||4,diet:'omni',exclude:[],dislikes:'' } });
    menuBuilder({ id:key, client:c?nameOf(c):'tu cliente', send:async (p, k) => {
      const to = c || await pickClient('¿A quién se la envías?'); if (!to) throw Error('Elige un cliente para enviarla.');
      await post('send',{ id:to.id, body:'Plan nutricional: '+p.name, key:k, attach:{ kind:'nutrition', ...p } });
      toast(`Dieta enviada a ${nameOf(to)}`); } });
  }

  // ---------- montaje ----------
  const PAGES = { dashboard:dashboardView, clientes:clientsView, recibos:receiptsView, rutinas:routinesView, dietas:dietsView, agenda:() => Citas.trainerView(), citas:() => Citas.clientView() };
  let drawn = '';
  function draw(ifNew) { if (!alive()) return; const html = `<div id="ws" class="ws ws-${V.p}">${PAGES[V.p]()}</div>`;
    if (ifNew===true && html===drawn && body.querySelector('#ws')) return; // mismos datos: no corta la animación de entrada
    body.innerHTML = drawn = html; const ws = $('#ws'); if (Motion.pending) Motion.enter(ws); Motion.paint(ws, 'panel-'+V.p); }
  const client = id => d?.clients.find(c => c.id===id);
  const actions = {
    go:k => trainerGo(k), ad:() => trainerAds(), thread:k => go('thread',{ id:k }),
    chart:k => { st.chart = k; draw(); }, group:k => { st.group = k; draw(); }, pay:k => payDialog(k), csv:exportCsv,
    ficha:k => ficha(k),
    receipt:k => receiptDialog(d.payments.find(p => p.id===k)),
    newRoutine:() => newRoutine(), editRoutine:k => { st.edit = k; draw(); $('#view').scrollTop = 0; }, closeRoutine:() => { st.edit = null; draw(); },
    copyRoutine:k => { const r = routine(k); S.routines.push({ ...structuredClone(r), id:uid(), name:(r.name+' (copia)').slice(0,80), u:Date.now() }); save(); draw(); toast('Rutina duplicada'); },
    delRoutine:(k,b) => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '¿Eliminar?'; return; } gone('r:'+k); S.routines = routines().filter(r => r.id!==k); save(); st.edit = null; draw(); toast('Rutina eliminada'); },
    sendRoutine:k => sendRoutine(routine(k)), sendRoutineTo:k => chooseRoutine(client(k)),
    muscle:k => { st.muscle = k; body.querySelectorAll('[data-w="muscle"]').forEach(b => { const on = b.dataset.k===k; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on); }); $('#wLib').innerHTML = libHtml(); },
    addEx:k => { const r = routine(st.edit); if (r.items.length>=40) return toast('Máximo 40 ejercicios'); r.items.push({ exId:k, sets:3, reps:'8-12', rest:90 }); touch(r); toast(`${ex(k).name} añadido`); },
    item:(k,b) => { const r = routine(st.edit), a = r.items, i = +b.dataset.i;
      if (k==='up') a.splice(i-1,0,a.splice(i,1)[0]); if (k==='down') a.splice(i+1,0,a.splice(i,1)[0]); if (k==='trash') a.splice(i,1);
      if (k==='link') { if (a[i].ss && a[i].ss===a[i-1].ss) { const old = a[i].ss, id = uid(); for (let j=i;j<a.length&&a[j].ss===old;j++) a[j].ss = id; } else a[i].ss = a[i-1].ss ||= uid(); }
      tidy(a); touch(r); },
    newDiet:() => diet(null), dietFor:k => diet(client(k)), dietTpl:k => diet(null, S.menus.find(m => m.id===k)),
    book:k => Citas.form({ thread:k }),
  };
  function wire() {
    body.onclick = async e => { const b = e.target.closest('[data-w]'); if (!b || b.disabled) return; const fn = actions[b.dataset.w] || Citas.actions[b.dataset.w]; if (!fn || b.dataset.busy) return;
      b.dataset.busy = 1; try { await fn(b.dataset.k, b, e); } catch (err) { if (alive()) toast(err.message||'No se pudo completar'); } finally { delete b.dataset.busy; } };
    body.oninput = e => { const t = e.target;
      if (t.dataset.find==='clients') { st.find = t.value; $('#wClients').innerHTML = clientList(); }
      if (t.dataset.find==='ex') { st.exFind = t.value; $('#wLib').innerHTML = libHtml(); }
      if (t.id==='wName') { const r = routine(st.edit); r.name = t.value.trim()||'Rutina'; touch(r,false); }
      if (t.dataset.wf) { const r = routine(st.edit), it = r.items[+t.closest('.w-item').dataset.i], f = t.dataset.wf; it[f] = f==='sets' ? Math.min(20,Math.max(1,Math.round(n0(t.value))||1)) : f==='rest' ? +t.value : t.value; touch(r,false); } };
    const at = (el,x) => { const b = el.getBoundingClientRect(), p = plots.get(el.dataset.plot); return Math.round((x-b.left)/b.width*(p.rows.length-1)); };
    body.onpointermove = body.onpointerdown = e => { const el = e.target.closest('[data-plot]'); if (el) hover(el, at(el,e.clientX)); };
    body.onpointerout = e => { const el = e.target.closest('[data-plot]'); if (el && !el.contains(e.relatedTarget)) hover(el,null); };
    body.onfocusout = e => { if (e.target.dataset?.plot) hover(e.target,null); };
    body.onkeydown = e => { const el = e.target; if (!el.dataset?.plot || !['ArrowLeft','ArrowRight'].includes(e.key)) return; e.preventDefault(); const cur = el.dataset.at==='' || el.dataset.at==null ? plots.get(el.dataset.plot).rows.length-1 : +el.dataset.at+(e.key==='ArrowLeft'?-1:1); hover(el,cur); };
    let from = null; // arrastrar para reordenar (ratón); en móvil, los botones subir y bajar
    body.ondragstart = e => { const g = e.target.closest?.('.w-grip'); if (!g) return; const row = g.closest('.w-item'); from = +row.dataset.i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain',''); e.dataTransfer.setDragImage(row,20,20); };
    body.ondragover = e => { const row = e.target.closest('.w-item'); if (from==null || !row) return; e.preventDefault(); body.querySelectorAll('.w-item.over').forEach(x => x.classList.remove('over')); row.classList.add('over'); };
    body.ondrop = e => { const row = e.target.closest('.w-item'); if (from==null || !row) return; e.preventDefault(); const r = routine(st.edit), to = +row.dataset.i; r.items.splice(to,0,r.items.splice(from,1)[0]); from = null; tidy(r.items); touch(r); };
    body.ondragend = () => { from = null; body.querySelectorAll('.w-item.over').forEach(x => x.classList.remove('over')); };
  }
  async function mount(el, call) {
    body = el; api = call; wire();
    if (owner && owner!==acct?.token) { d = null; Citas.reset(); st.edit = null; }
    if (V.p==='citas') { await Citas.load(); return draw(); }
    if (d) draw(); // muestra lo último y actualiza por detrás
    const jobs = [loadData()];
    if (V.p==='dashboard' || V.p==='agenda') jobs.push(Citas.load().catch(() => {}));
    try { await Promise.all(jobs); } catch (e) { if (!d || !alive()) throw e; toast('Sin conexión: datos de hace un rato'); return; }
    if (!alive() || body.contains(document.activeElement) && document.activeElement.matches('input,select')) return;
    draw(true);
  }

  // Barra superior del escritorio: buscador de clientes y avisos.
  function tools() {
    const box = $('#deskTools'); if (!box || box.childElementCount) return;
    box.innerHTML = `<input type="search" class="field" placeholder="Buscar cliente…" aria-label="Buscar cliente"><button type="button" class="icon" data-bell aria-label="Avisos">${uiIcon('bell')}</button><div class="w-pop" hidden></div>`;
    const input = box.querySelector('input'), pop = box.querySelector('.w-pop');
    const fill = async (test, none) => { if (owner!==acct?.token) d = null; if (!d) { try { const r = await accountFetch('/entrenadores',{ method:'POST', headers:{ Authorization:'Bearer '+acct.token,'Content-Type':'application/json' }, body:JSON.stringify({ action:'dashboard' }) }); if (!r.ok) throw 0; d = await r.json(); owner = acct.token; } catch { return; } }
      const rows = d.clients.filter(test).slice(0,8); pop.innerHTML = rows.map(c => `<button type="button" class="w-row" data-k="${esc(c.id)}">${face(c)}<span><b>${esc(nameOf(c))}</b>${c.pending?`<small>${plural(c.pending,'solicitud pendiente','solicitudes pendientes')}</small>`:''}</span></button>`).join('') || `<p class="muted">${none}</p>`; pop.hidden = false; };
    input.oninput = () => { const q = norm(input.value.trim()); if (!q) { pop.hidden = true; return; } fill(c => norm(nameOf(c)).includes(q),'Sin resultados.'); };
    box.onclick = e => { if (e.target.closest('[data-bell]')) { if (!pop.hidden) pop.hidden = true; else fill(c => c.pending>0,'Todo al día. No hay solicitudes pendientes.'); return; } const b = e.target.closest('[data-k]'); if (b) { pop.hidden = true; input.value = ''; go('thread',{ id:b.dataset.k }); } };
    box.onkeydown = e => { if (e.key==='Escape') pop.hidden = true; };
    document.addEventListener('click', e => { if (!box.contains(e.target)) pop.hidden = true; });
  }
  return { VIEWS, mount, draw, tools, post, openDialog, clientSelect, wireOther, btn, face, empty, isoDay, pad2, download, plural, client, get data() { return d; }, get alive() { return alive(); } };
})();
