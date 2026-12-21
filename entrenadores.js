// Directorio y conversaciones. Los mensajes solo se mantienen en la vista activa.
const trainerViews = { trainers:'Entrenadores', professional:'Entrenador', messages:'Mensajes', thread:'Chat', editPro:'Mi perfil profesional' };
function trainerScreen() {
  if (!acct) return [trainerViews[V.p], '<p>Inicia sesión para buscar entrenadores, ver sus servicios y enviar mensajes.</p><div id="gbtn"></div><p role="status" id="accountStatus">'+esc(accountMessage)+'</p>'];
  return [trainerViews[V.p], '<section id="trainers"><p role="status">Cargando…</p></section>'];
}
const priceText = cents => (cents/100).toLocaleString('es-ES',{style:'currency',currency:'EUR'});
function proButton(label,action,id='',main=false) {
  return `<button class="btn ${main?'wide':'ghost sm'}" data-pro="${action}" data-key="${esc(id)}">${esc(label)}</button>`;
}
function proField(label,name,max,value='',multi=false) {
  const attrs = `class="field" name="${name}" maxlength="${max}" required`;
  return `<label>${label}${multi ? `<textarea rows="4" ${attrs}>${esc(value)}</textarea>` : `<input ${attrs} value="${esc(value)}">`}</label>`;
}
function proForm(action,fields,label) {
  return `<form data-task="${action}">${fields}<button type="submit" class="btn wide">${label}</button></form>`;
}
function trainerList(data,inbox) {
  const items = inbox ? data.chats : data.list;
  const heading = inbox ? '' : `<div class="row between">${proButton('Mensajes','messages')}${proButton(data.mine?'Mi perfil':'Soy entrenador',data.mine?'professional':'editPro',data.mine)}</div>
    <input class="search" id="findPro" placeholder="Nombre, especialidad o ciudad" aria-label="Buscar entrenador">`;
  const empty = inbox ? 'Aquí aparecerán tus conversaciones.' : 'Todavía no hay perfiles publicados.';
  return heading + items.map(t => `<button class="li" data-pro="${inbox?'thread':'professional'}" data-key="${esc(t.id)}">
    <b class="pro-avatar">${esc(t.name.charAt(0).toUpperCase())}</b><span>${esc(t.name)}
    ${inbox?'':`<small>${esc(t.specialty)} · ${esc(t.location)}</small>`}</span>${uiIcon('chevron')}</button>`).join('') +
    `<p class="muted" id="noTrainers" ${items.length?'hidden':''}>${items.length?'Prueba otra ciudad o especialidad.':empty}</p>`;
}
function editProForm(p={}) {
  return '<p class="muted">Solo estos datos se mostrarán a los usuarios de FORJA. Tu correo y tus entrenamientos quedan fuera del perfil.</p>'+
    proForm('publish',proField('Nombre público','name',60,p.name)+proField('Especialidad','specialty',80,p.specialty)+
    proField('Ciudad o modalidad online','location',60,p.location)+proField('Cómo entrenas a tus clientes','bio',600,p.bio,true),'Publicar perfil');
}
function professionalPage({profile:p,own,services,posts}) {
  return `<div class="pro-head"><b class="pro-avatar">${esc(p.name[0].toUpperCase())}</b><div><h2>${esc(p.name)}</h2>
    <small>${esc(p.specialty)} · ${esc(p.location)}</small></div></div>
    <p class="pro-copy">${esc(p.bio)}</p>
    <p class="muted">Perfil publicado por el entrenador. Credenciales sin verificar.</p>
    ${own ? proButton('Editar','editPro',p.id) + (p.visible ? proButton('Ocultar perfil','hide') : '<p>Perfil oculto. Edita y publica para volver a aparecer.</p>') : proButton('Hablar con '+p.name,'contact','',true)}
    <h2>Servicios</h2>
    ${own ? '<details><summary>Añadir servicio</summary>'+proForm('offer',proField('Servicio','title',80)+proField('Qué incluye y duración','details',400,'',true)+
    '<label>Precio total en euros<input class="field" type="number" name="price" min="0.01" max="10000" step="0.01" required></label>','Publicar servicio')+'</details>':''}
    ${services.map(o=>`<article class="card"><b>${esc(o.title)} · ${priceText(o.cents)}</b><p class="pro-copy">${esc(o.details)}</p>
      ${own?proButton('Retirar','removeOffer',o.id):proButton('Solicitar servicio','request',o.id)}</article>`).join('') || '<p class="muted">Sin servicios publicados.</p>'}
    <h2>Publicaciones</h2>
    ${own ? '<details><summary>Escribir publicación</summary>'+proForm('post',proField('Texto','body',1200,'',true),'Publicar')+'</details>':''}
    ${posts.map(post=>`<article class="card"><small>${new Date(post.created).toLocaleDateString('es')}</small><p class="pro-copy">${esc(post.body)}</p>
    ${own?proButton('Eliminar','removePost',post.id):''}</article>`).join('') || '<p class="muted">Sin publicaciones.</p>'}
    ${own?'':reportLink(p.id)}`;
}
function reportLink(id) {
  return `<a href="mailto:forja.entrena.soporte@gmail.com?subject=Revisar%20${encodeURIComponent(id)}">Informar de un problema</a>`;
}
function bubbles(data) {
  const states = {pending:'Pendiente',accepted:'Aceptada',declined:'Rechazada',cancelled:'Cancelada'};
  return data.messages.map(m => {
    const buttons = m.status!=='pending' ? '' : data.pro ?
      proButton('Aceptar','accepted',m.id)+proButton('Rechazar','declined',m.id) : proButton('Cancelar solicitud','cancelled',m.id);
    return `<article class="bubble ${!!m.professional===data.pro?'mine':''}">
      ${m.status ? `<b>${esc(m.title)} · ${priceText(m.cents)}</b><p>${esc(m.details)}</p><b>Solicitud · ${states[m.status]}</b>
      <p>Pago directo con el entrenador. FORJA no realiza cargos.</p>${buttons}` : esc(m.body)}
      <small>${new Date(m.created).toLocaleString('es',{dateStyle:'short',timeStyle:'short'})}</small></article>`;
  }).join('') || '<p class="muted">Escribe tu primer mensaje.</p>';
}
let chatTimer;
async function mountTrainers() {
  clearTimeout(chatTimer);
  const root = $('#trainers');
  if (!root || !acct) return;
  const session = acct, view = V, id = view.id;
  const active = () => session === acct && view === V && root.isConnected;
  let data, busy = false, revision = 0;
  async function api(action,fields={}) {
    if (!active()) throw Error('Vista cerrada');
    const response = await accountFetch('/entrenadores',{method:'POST',headers:{Authorization:'Bearer '+session.token,'Content-Type':'application/json'},
      body:JSON.stringify({id,action,...fields})});
    if (!active()) throw Error('Se ha cerrado la vista.');
    const result = await response.json();
    if (!response.ok) throw Error(result.error || 'Vuelve a intentarlo.');
    return result;
  }
  function showError(err) {
    if (active()) root.querySelector('[role=alert]').textContent = err.message;
  }
  async function refresh(scroll=false) {
    const seq = ++revision;
    const updated = await api('thread');
    if (!active() || seq!==revision) return;
    const box = root.querySelector('#bubbles');
    const bottom = box.scrollHeight-box.scrollTop-box.clientHeight<60;
    if (JSON.stringify(data?.messages)!==JSON.stringify(updated.messages)) box.innerHTML = bubbles(updated);
    data = updated;
    if (scroll || bottom) box.scrollTop = box.scrollHeight;
  }
  async function poll() {
    if (!active()) return;
    if (!document.hidden && !busy) {
      try { await refresh(); } catch(err) { showError(err); }
    }
    if (active()) chatTimer=setTimeout(poll,7000);
  }
  async function load() {
    clearTimeout(chatTimer);
    root.innerHTML = '<div role="alert"></div><div id="proBody">Cargando…</div>';
    const body = root.querySelector('#proBody');
    if (view.p==='thread') {
      body.innerHTML = '<div id="bubbles" role="log"></div>'+proForm('send','<input class="field" name="body" maxlength="1200" aria-label="Mensaje" placeholder="Mensaje" required>','Enviar')+
        '<div class="row between">'+reportLink(id)+proButton('Bloquear','block')+'</div>';
      await refresh(true);
      $('#title').textContent = data.name;
      chatTimer=setTimeout(poll,7000);
    } else if (view.p==='trainers' || view.p==='messages') {
      data = await api('directory');
      body.innerHTML = trainerList(data,view.p==='messages');
      const search = root.querySelector('#findPro');
      if (search && view.filter) {
        search.value = view.filter;
        search.dispatchEvent(new Event('input',{bubbles:true}));
      }
      $('#view').scrollTop = view.scroll || 0;
    } else {
      data = id ? await api('profile') : {};
      body.innerHTML = view.p==='editPro' ? editProForm(data.profile) : professionalPage(data);
    }
  }
  async function run(fn) {
    if (busy || !active()) return;
    busy=true;
    root.querySelector('[role=alert]').textContent='';
    try { await fn(); } catch(err) { showError(err); } finally { busy=false; }
  }
  root.oninput = e => {
    if (e.target.id!=='findPro') return;
    view.filter = e.target.value;
    const search = norm(view.filter.trim());
    const rows = [...root.querySelectorAll('.li')];
    for (const row of rows) row.hidden = !norm(row.textContent).includes(search);
    $('#noTrainers').hidden = rows.some(row=>!row.hidden);
  };
  root.onsubmit = e => {
    e.preventDefault();
    const form=e.target, action=form.dataset.task;
    run(async()=>{
      const values=Object.fromEntries(new FormData(form));
      if (action==='offer') values.cents=Math.round(Number(values.price)*100);
      if (action==='send') {
        if (form.lastBody!==values.body) form.key=crypto.randomUUID();
        form.lastBody=values.body;
        values.key=form.key;
      }
      const result=await api(action,values);
      if (action==='send') {
        if (form.elements.body.value===values.body) form.reset();
        form.lastBody=null;
        await refresh(true);
      } else if (action==='publish') {
        if (id) history.back();
        else go('professional',{id:result.id});
      } else await load();
    });
  };
  root.onclick = e => {
    const button = e.target.closest('[data-pro]');
    if (!button) return;
    const action=button.dataset.pro, key=button.dataset.key;
    run(async()=>{
      if (Object.hasOwn(trainerViews,action)) return go(action,{id:key});
      if (action==='contact' || action==='request') {
        const offer=data.services.find(s=>s.id===key);
        if (offer && !await confirmForja('Solicitar '+offer.title,
          priceText(offer.cents)+' · '+offer.details+'. El entrenador debe aceptar. Acordaréis el pago directamente en el chat.',{accept:'Solicitar'})) return;
        const alias=await textForja('Cómo te verá el entrenador','Usa tu nombre o un alias. Solo se compartirá en esta conversación.',{value:S.profile.name,accept:'Continuar'});
        if (!alias || !active()) return;
        const chat=await api('contact',{alias});
        if (offer) await api('request',{id:chat.id,offer:key});
        go('thread',{id:chat.id});
      } else if (['accepted','declined','cancelled'].includes(action)) {
        if (!await confirmForja(button.textContent,'Se actualizará la solicitud para ambos. El pago se gestiona fuera de FORJA.')) return;
        await api('resolve',{status:action,message:key});
        await refresh();
      } else if (action==='retry') await load();
      else {
        const message=action==='block'?'Se cerrará esta conversación y no podréis volver a escribiros.':'Se retirará de la vista de otros usuarios.';
        if (!await confirmForja(button.textContent,message,{danger:true})) return;
        await api(action,{id:key||id});
        if (action==='block') go('trainers');
        else await load();
      }
    });
  };
  try { await load(); }
  catch(err) {
    if (!active()) return;
    showError(err);
    $('#proBody').innerHTML=proButton('Reintentar','retry');
  }
}
