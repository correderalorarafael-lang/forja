// Directorio y conversaciones. Los mensajes solo se mantienen en la vista activa.
const trainerViews = { trainers:'Entrenadores', professional:'Entrenador', messages:'Mensajes', thread:'Chat', editPro:'Mi perfil profesional' };
function trainerScreen() {
  if (!acct) return [trainerViews[V.p], '<section id="trainers">'+trainerChoices()+'<p class="muted">Inicia sesión para ver los perfiles, publicar servicios y enviar mensajes.</p><div id="gbtn"></div><p role="status" id="accountStatus">'+esc(accountMessage)+'</p></section>'];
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
const modeNames = {local:'Presencial',online:'Online',both:'Presencial y online'};
function trainerChoices() {
  const pin = '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>';
  const screen = '<rect x="3" y="4" width="18" height="13" rx="3"/><path d="M8 21h8m-4-4v4"/><circle cx="12" cy="9" r="2"/><path d="M8 15a4 4 0 0 1 8 0"/>';
  const choice=(mode,icon,copy)=>`<button class="coach-choice ${mode}" data-pro="choose" data-key="${mode}">
    <svg viewBox="0 0 24 24" class="ui-icon" aria-hidden="true">${icon}</svg>
    <span><b>Entrenador ${modeNames[mode].toLowerCase()}</b><small>${copy}</small></span>${uiIcon('chevron')}</button>`;
  return `<h2>¿Cómo quieres entrenar?</h2>${choice('local',pin,'Cerca de ti o en otra ciudad')}${choice('online',screen,'Desde cualquier lugar')}`;
}
function portrait(t) {
  return `<span class="pro-avatar">${t.photo ? `<img alt="" src="${esc(t.photo)}">` : esc(t.name[0].toUpperCase())}</span>`;
}
function ratingText(rating,total) {
  return total ? `<span class="pro-score">${uiIcon('star')} ${Number(rating).toFixed(1).replace('.',',')} · ${total} ${total===1?'reseña':'reseñas'}</span>` : '<small>Sin reseñas</small>';
}
function kmBetween(origin,t) {
  if (!origin || t.lat==null || t.lng==null) return Infinity;
  const rad=Math.PI/180;
  const a=Math.sin((origin.lat-t.lat)*rad/2)**2 +
    Math.cos(origin.lat*rad)*Math.cos(t.lat*rad)*Math.sin((origin.lng-t.lng)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,a)));
}
function getZone() {
  return new Promise((resolve,reject)=>{
    if (!navigator.geolocation) return reject();
    navigator.geolocation.getCurrentPosition(({coords})=>resolve({lat:coords.latitude,lng:coords.longitude}),reject,
      {timeout:10000,maximumAge:60000});
  });
}
function trainerList(data,inbox) {
  if (inbox) return data.chats.map(t=>`<button class="li" data-pro="thread" data-key="${esc(t.id)}">${portrait(t)}<span>${esc(t.name)}</span>${uiIcon('chevron')}</button>`).join('') || '<p class="muted">Aquí aparecerán tus conversaciones.</p>';
  const actions=`<div class="pro-actions">${proButton('Mensajes','messages')}${proButton(data.mine?'Mi perfil':'Soy entrenador',data.mine?'professional':'editPro',data.mine)}</div>`;
  if (!V.mode) return trainerChoices()+actions;
  const local=V.mode==='local';
  return `<div class="pro-switch">${['local','online'].map(key=>`<button data-pro="choose" data-key="${key}" aria-pressed="${V.mode===key}">${modeNames[key]}</button>`).join('')}</div>
    ${local?`<div class="row between"><button class="near-me" data-pro="${V.origin?'city':'locate'}">${V.origin?'Buscar por ciudad':'Usar mi ubicación'}</button>
    ${V.origin?'<select class="field" id="radius" aria-label="Radio de búsqueda">'+[5,10,25,50,100].map(n=>`<option value="${n}" ${V.radius===n?'selected':''}>Hasta ${n} km</option>`).join('')+'</select>':''}</div>
    <p class="muted" role="status">${esc(V.notice)}</p>`:''}
    <input class="search" id="findPro" value="${esc(V.filter)}" placeholder="${local && !V.origin?'Ciudad, nombre o especialidad':'Nombre o especialidad'}" aria-label="Buscar entrenador">
    <div class="row between"><small id="resultCount" aria-live="polite"></small><select class="field" id="priceOrder" aria-label="Ordenar entrenadores">
      <option value="">${V.origin?'Más cercanos':'Por nombre'}</option><option value="asc">Menor precio</option><option value="desc">Mayor precio</option><option value="rating">Mejor valoración</option>
    </select></div><div id="proResults"></div>${actions}`;
}
function editProForm(p={}) {
  const mode=p.mode || 'local';
  return proForm('publish',`
    <label class="photo-choice"><span id="avatarPreview">${portrait({name:p.name||'+',photo:p.photo})}</span>
      <span>${p.photo?'Cambiar foto':'Añadir foto'}</span><input type="file" id="proPhoto" accept="image/*"></label>
    ${p.photo?proButton('Quitar foto','clearPhoto'):''}
    ${proField('Nombre público','name',60,p.name)}${proField('Especialidad','specialty',80,p.specialty)}
    <label>Modalidad<select class="field" name="mode">${Object.entries(modeNames).map(([k,label])=>`<option value="${k}" ${mode===k?'selected':''}>${label}</option>`).join('')}</select></label>
    <div id="serviceArea" ${mode==='online'?'hidden':''}>
      <label>Ciudad o barrio<input class="field" name="location" maxlength="60" value="${esc(mode==='online'?'':p.location)}"></label>
      <p class="muted">Desde tu lugar de entrenamiento, añade la zona para aparecer en búsquedas cercanas. Se publicará redondeada a dos decimales.</p>
      ${proButton('Usar ubicación actual','zone')}${proButton('Quitar zona','clearZone')}
      <p role="status" id="zoneLabel">${p.lat!=null?'Zona guardada':'Solo búsqueda por ciudad'}</p>
    </div>
    ${proField('Cómo entrenas a tus clientes','bio',600,p.bio,true)}
    <p class="muted">Tu perfil y tu foto serán visibles para los usuarios de FORJA.</p>`,'Publicar perfil');
}
function reviewSection({reviews,canReview}) {
  const mine=reviews.find(r=>r.mine);
  const editor=canReview ? `<details><summary>${mine?'Editar mi reseña':'Escribir una reseña'}</summary>
    ${proForm('review',`<label>Puntuación<select class="field" name="rating" required><option value="">Elige una puntuación</option>
    ${[5,4,3,2,1].map(n=>`<option value="${n}" ${mine?.rating===n?'selected':''}>${n} de 5</option>`).join('')}</select></label>`+
    proField('Tu experiencia','body',600,mine?.body,true),'Publicar reseña')}</details>` : '';
  return `<h2>Reseñas (${reviews.length})</h2>${editor}${mine?proButton('Eliminar mi reseña','deleteReview'):''}
    ${reviews.map(r=>`<article class="card"><b>${r.rating} / 5</b> · ${r.mine?'Tu reseña':'Cliente'} · ${new Date(r.created).toLocaleDateString('es')}<p class="pro-copy">${esc(r.body)}</p></article>`).join('') || '<p class="muted">Aún no hay reseñas.</p>'}`;
}
function professionalPage(data) {
  const {profile:p,own,posts,reviews}=data;
  const services=data.services.filter(o=>own || !o.mode || p.mode==='both' || o.mode===p.mode);
  services.sort((a,b)=>Number(b.mode===V.serviceMode)-Number(a.mode===V.serviceMode) || a.cents-b.cents);
  const mean=reviews.reduce((sum,r)=>sum+r.rating,0)/reviews.length;
  return `<div class="pro-head">${portrait(p)}<div><h2>${esc(p.name)}</h2>
    <small>${esc(p.specialty)} · ${esc(p.location)}</small>
    ${p.mode==='online'?'':'<small>'+modeNames[p.mode]+'</small>'}${ratingText(mean,reviews.length)}</div></div>
    <p class="pro-copy">${esc(p.bio)}</p>
    <p class="muted">Perfil publicado por el entrenador. Credenciales sin verificar.</p>
    ${own ? proButton('Editar','editPro',p.id) + (p.visible ? proButton('Ocultar perfil','hide') : '<p>Perfil oculto. Edita y publica para volver a aparecer.</p>') : proButton('Hablar con '+p.name,'contact','',true)}
    <h2>Servicios</h2>
    ${own ? '<details><summary>Añadir servicio</summary>'+proForm('offer',(p.mode==='both'?'<label>Modalidad<select class="field" name="mode"><option value="local">Presencial</option><option value="online">Online</option></select></label>':'')+proField('Servicio','title',80)+proField('Qué incluye y duración','details',400,'',true)+
    '<label>Precio total en euros<input class="field" type="number" name="price" min="0.01" max="10000" step="0.01" required></label>','Publicar servicio')+'</details>':''}
    ${services.map(o=>`<article class="card"><small>${modeNames[o.mode||p.mode]}</small><br><b>${esc(o.title)} · ${priceText(o.cents)}</b><p class="pro-copy">${esc(o.details)}</p>
      ${own?proButton('Retirar','removeOffer',o.id):proButton('Solicitar servicio','request',o.id)}</article>`).join('') || '<p class="muted">Sin servicios publicados.</p>'}
    ${reviewSection(data)}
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
  if (!root) return;
  if (!acct) {
    root.onclick=async e=>{
      const choice=e.target.closest('[data-pro="choose"]');
      if (!choice) return;
      const current=V;
      V.mode=choice.dataset.key;
      V.origin=null;
      V.radius=25;
      root.querySelectorAll('.coach-choice').forEach(b=>b.setAttribute('aria-pressed',b===choice));
      $('#gbtn').scrollIntoView({block:'center'});
      $('#accountStatus').textContent='Continúa con Google para ver entrenadores '+(V.mode==='local'?'cerca de ti.':'online.');
      if (V.mode==='local' && await confirmForja('¿Buscar cerca de ti?','Calcularemos distancias en tu móvil. También puedes buscar por ciudad.',{accept:'Usar ubicación',cancel:'Por ciudad'})) {
        try {
          const coords=await getZone();
          if (current.mode==='local') {
            current.origin=coords;
            current.notice='Distancias aproximadas en línea recta.';
          }
        } catch {
          current.notice='Ubicación no disponible. Busca por ciudad.';
          if (root.isConnected) $('#accountStatus').textContent=current.notice+' Inicia sesión para continuar.';
        }
      }
    };
    return;
  }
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
    if (active()) {
      root.querySelector('[role=alert]').textContent = err.message;
      toast(err.message);
    }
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
  let observer, zone, photo, photoJob;
  function showResults() {
    const target=root.querySelector('#proResults');
    if (!target) return;
    const search=norm((view.filter||'').trim());
    const list=data.list.filter(t=>(t.mode===view.mode || t.mode==='both') &&
      norm([t.name,t.specialty,t.location].join(' ')).includes(search))
      .map(t=>({...t,price:t[view.mode+'Price'],distance:kmBetween(view.origin,t)}))
      .filter(t=>!view.origin || t.distance<=view.radius);
    list.sort((a,b)=>{
      if (view.order==='rating') return b.rating-a.rating;
      if (view.order==='asc' || view.order==='desc') {
        if (a.price==null || b.price==null) return Number(a.price==null)-Number(b.price==null);
        return (a.price-b.price)*(view.order==='asc'?1:-1);
      }
      return view.origin ? a.distance-b.distance : a.name.localeCompare(b.name,'es');
    });
    $('#resultCount').textContent=list.length===1?'1 entrenador':list.length+' entrenadores';
    target.innerHTML=list.map(t=>`<button class="trainer-card" data-pro="professional" data-key="${esc(t.id)}">
      ${portrait(t)}<span class="pro-text"><b>${esc(t.name)}</b><span>${esc(t.specialty)}</span>
      <small>${view.mode==='online'?'Online':esc(t.location)}${view.origin?' · ≈ '+fmt(t.distance)+' km':''}</small>
      ${ratingText(t.rating,t.total)}</span>${uiIcon('chevron')}
      <span class="pro-price">${t.price==null?'Consultar precio':'Desde '+priceText(t.price)}</span></button>`).join('') ||
      `<div class="pro-empty">${uiIcon('user')}<b>${view.origin?'Sin resultados en esta zona':'Sin entrenadores disponibles'}</b>
      <p>${view.origin?'Amplía el radio o busca en otra ciudad.':search?'Prueba otra búsqueda.':'Los perfiles aparecerán aquí cuando se publiquen.'}</p></div>`;

    observer?.disconnect();
    observer=new IntersectionObserver(entries=>{
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el=entry.target;
        observer.unobserve(el);
        api('photo',{id:el.dataset.key}).then(({photo})=>{
          if (!photo || !el.isConnected) return;
          const img=new Image();
          img.src=photo; img.alt='';
          el.querySelector('.pro-avatar').replaceChildren(img);
        }).catch(()=>{});
      }
    });
    const photos=new Set(list.filter(t=>t.hasPhoto).map(t=>t.id));
    for (const el of target.querySelectorAll('.trainer-card')) if (photos.has(el.dataset.key)) observer.observe(el);
  }
  function displayDirectory() {
    $('#proBody').innerHTML=trainerList(data,false);
    if ($('#priceOrder')) $('#priceOrder').value=view.order||'';
    showResults();
  }
  async function locate() {
    const allowed=await confirmForja('¿Buscar cerca de ti?','Activa la ubicación para calcular distancias en tu móvil. También puedes buscar por ciudad.',{accept:'Usar ubicación',cancel:'Por ciudad'});
    if (!active()) return;
    view.origin=null;
    view.notice='Escribe una ciudad para buscar por zona.';
    displayDirectory();
    if (!allowed) return;
    const ticket=++revision;
    view.notice='Buscando tu ubicación…';
    displayDirectory();
    try {
      const coords=await getZone();
      if (ticket!==revision || !active()) return;
      view.origin=coords;
      view.notice='Distancias aproximadas en línea recta.';
    } catch {
      if (ticket!==revision || !active()) return;
      view.notice='Ubicación no disponible. Busca por ciudad o activa el permiso en tu navegador.';
    }
    displayDirectory();
  }
  root.onchange = e => {
    const el=e.target;
    if (el.id==='priceOrder') { view.order=el.value; showResults(); }
    if (el.id==='radius') { view.radius=Number(el.value); showResults(); }
    if (el.name==='mode' && $('#serviceArea')) $('#serviceArea').hidden=el.value==='online';
    if (el.id==='proPhoto' && el.files.length) {
      const file=el.files[0];
      photoJob=squarePhoto(file).then(src=>{
        if (!el.isConnected || file!==el.files[0]) return;
        photo=src;
        $('#avatarPreview').innerHTML=portrait({photo});
      }).catch(()=>showError(Error('Elige otra imagen.')));
    }
  };
  async function load() {
    clearTimeout(chatTimer);
    root.innerHTML = '<div role="alert"></div><div id="proBody">Cargando…</div>';
    const body = root.querySelector('#proBody');
    if (view.p==='thread') {
      body.innerHTML = '<div id="bubbles" role="log"></div>'+proForm('send','<input class="field" name="body" maxlength="1200" aria-label="Mensaje" placeholder="Mensaje" required>','Enviar')+
        '<div class="row between">'+reportLink(id)+proButton('Bloquear','block')+'</div>';
      await refresh(true);
      $('#title').textContent = data.name;
      if (!data.pro && data.messages.some(m=>m.status==='accepted')) {
        body.insertAdjacentHTML('beforeend',proButton('Ver perfil y dejar una reseña','professional',data.trainer,true));
      }
      chatTimer=setTimeout(poll,7000);
    } else if (view.p==='trainers' || view.p==='messages') {
      data = await api('directory');
      if (view.p==='messages') body.innerHTML=trainerList(data,true);
      else {
        displayDirectory();

      }
      $('#view').scrollTop = view.scroll || 0;
    } else {
      data = id ? await api('profile') : {};
      zone=data.profile?.lat!=null ? {lat:data.profile.lat,lng:data.profile.lng} : null;
      photo=data.profile?.photo || '';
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
    showResults();
  };
  root.onsubmit = e => {
    e.preventDefault();
    const form=e.target, action=form.dataset.task;
    run(async()=>{
      const values=Object.fromEntries(new FormData(form));
      if (action==='publish') {
        await photoJob;
        if (values.mode==='online') values.location='Online';
        if (!values.location.trim()) throw Error('Indica la ciudad o el barrio.');
        values.photo=photo;
        if (zone) Object.assign(values,zone);
      }
      if (action==='review') values.rating=Number(values.rating);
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
    if (action==='choose' || action==='locate') {
      if (action==='choose' && view.mode===key) return;
      revision++;
      view.mode=key || 'local';
      view.origin=null;
      view.radius=25;
      view.filter='';
      view.order='';
      view.notice='';
      displayDirectory();
      if (view.mode==='local') locate();
      return;
    }
    if (action==='city') {
      revision++;
      view.origin=null; view.filter=''; view.notice='';
      displayDirectory();
      $('#findPro').focus();
      return;
    }
    run(async()=>{
      if (action==='clearPhoto') {
        photo='';
        $('#proPhoto').value='';
        $('#avatarPreview').innerHTML=portrait({name:'+'});
        return;
      }
      if (action==='clearZone') {
        zone=null;
        $('#zoneLabel').textContent='Solo búsqueda por ciudad';
        return;
      }
      if (action==='zone') {
        $('#zoneLabel').textContent='Buscando zona…';
        try {
          zone=await getZone();
          if (active()) $('#zoneLabel').textContent='Zona aproximada lista para publicar';
        } catch {
          if (active()) $('#zoneLabel').textContent='Ubicación no disponible. Revisa los permisos del navegador.';
        }
        return;
      }
      if (Object.hasOwn(trainerViews,action)) return go(action,{id:key,serviceMode:view.mode});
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
