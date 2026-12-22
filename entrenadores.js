// Directorio y conversaciones. Los mensajes solo se mantienen en la vista activa.
const trainerViews = { trainers:'Entrenadores', professional:'Entrenador', messages:'Mensajes', thread:'Chat', editPro:'Anuncio de entrenador', alta:'Hazte entrenador', dashboard:'Mi panel' };
function trainerScreen() {
  if (!acct) return [trainerViews[V.p], '<section id="trainers"><div class="pro-land"><h2>Un entrenador que sigue tu progreso de verdad</h2><p>Compara precios, lee reseñas y habla con quien te va a entrenar. Todo desde la app donde ya registras tus entrenos.</p>'+
    '<div id="gbtn"></div><p role="status" id="accountStatus">'+esc(accountMessage)+'</p><small>Inicia sesión con Google para ver los perfiles y escribir.</small></div>'+trainerChoices()+
    '<h2>Cómo funciona</h2><ol class="pro-steps"><li><b>Compara</b><span>Precio, especialidad y reseñas en cada perfil.</span></li><li><b>Habla</b><span>Pregunta lo que necesites por el chat antes de decidir.</span></li><li><b>Entrena</b><span>Solicita el servicio y sigue la rutina en FORJA.</span></li></ol>'+altaCard()+'</section>'];
  return [trainerViews[V.p], '<section id="trainers"><p role="status">Cargando…</p></section>'];
}
const priceText = cents => (cents/100).toLocaleString('es-ES',{style:'currency',currency:'EUR'});
function proButton(label,action,id='',main=false) {
  return `<button type="button" class="btn ${main?'wide':'ghost sm'}" data-pro="${action}" data-key="${esc(id)}">${esc(label)}</button>`;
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
  const choice=(mode,icon,title,copy)=>`<button class="coach-choice" data-pro="choose" data-key="${mode}">
    <svg viewBox="0 0 24 24" class="ui-icon" aria-hidden="true">${icon}</svg>
    <span><b>${title}</b><small>${copy}</small></span></button>`;
  return `<h2>¿Cómo quieres entrenar?</h2><div class="coach-modes">${choice('local',pin,'Presencial','Cerca de ti o en otra ciudad')}${choice('online',screen,'Online','Desde cualquier lugar')}</div>`;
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
  if (inbox) return data.chats.map(t=>`<button class="trainer-card chat-row" data-pro="thread" data-key="${esc(t.id)}">${portrait(t)}<span class="pro-text"><b>${esc(t.name)}</b><small>Abrir conversación</small></span>${uiIcon('chevron')}</button>`).join('') ||
    `<div class="pro-empty">${uiIcon('user')}<b>Aún no tienes conversaciones</b><p>Entra en el perfil de un entrenador y pulsa «Hablar con…» para empezar.</p></div>`;
  const actions=`<div class="pro-actions">${proButton('Mensajes','messages')}${data.mine?proButton('Mi anuncio','professional',data.mine)+proButton('Mi panel','dashboard'):''}</div>`;
  if (!V.mode) return actions+trainerChoices()+(data.mine?'':altaCard());
  const local=V.mode==='local';
  return actions+`<div class="pro-switch">${['local','online'].map(key=>`<button data-pro="choose" data-key="${key}" aria-pressed="${V.mode===key}">${modeNames[key]}</button>`).join('')}</div>
    ${local?`<div class="row between"><button class="near-me" data-pro="${V.origin?'city':'locate'}">${V.origin?'Buscar por ciudad':'Usar mi ubicación'}</button>
    ${V.origin?'<select class="field" id="radius" aria-label="Radio de búsqueda">'+[5,10,25,50,100].map(n=>`<option value="${n}" ${V.radius===n?'selected':''}>Hasta ${n} km</option>`).join('')+'</select>':''}</div>
    <p class="muted" role="status">${esc(V.notice)}</p>`:''}
    <input class="search" id="findPro" value="${esc(V.filter)}" placeholder="${local && !V.origin?'Ciudad, nombre o especialidad':'Nombre o especialidad'}" aria-label="Buscar entrenador">
    <div class="row between"><small id="resultCount" aria-live="polite"></small><select class="field" id="priceOrder" aria-label="Ordenar entrenadores">
      <option value="">${V.origin?'Más cercanos':'Por nombre'}</option><option value="asc">Menor precio</option><option value="desc">Mayor precio</option><option value="rating">Mejor valoración</option>
    </select></div><div id="proResults"></div>`;
}
async function adPhoto(file) {
  const img=await createImageBitmap(file);
  try {
    const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
    for (const limit of [1280,960,720,512]) {
      const scale=Math.min(1,limit/Math.max(img.width,img.height));
      canvas.width=Math.max(1,Math.round(img.width*scale));
      canvas.height=Math.max(1,Math.round(img.height*scale));
      ctx.fillStyle='#fff';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const src=canvas.toDataURL('image/jpeg',.81);
      if (src.length<=230000) return src;
    }
    throw Error();
  } finally { img.close(); }
}
function adPreview(gallery) {
  return gallery.map((src,i)=>`<div><img src="${esc(src)}" alt="Foto ${i+1}">
    <button type="button" data-pro="dropImage" data-key="${i}" aria-label="Quitar foto ${i+1}">Quitar</button></div>`).join('');
}
const proWho = p => `
    <label class="photo-choice"><span id="avatarPreview">${portrait({name:p.name||'+',photo:p.photo})}</span>
      <span>${p.photo?'Cambiar foto':'Añadir foto'}</span><input type="file" id="proPhoto" accept="image/*"></label>
    <span id="clearAvatar" ${p.photo?'':'hidden'}>${proButton('Quitar foto','clearPhoto')}</span>
    ${proField('Nombre público','name',60,p.name)}${proField('Especialidad','specialty',80,p.specialty)}`;
const proArea = (p,mode) => `
    <div id="serviceArea" ${mode==='online'?'hidden':''}>
      <label>Ciudad o barrio<input class="field" name="location" maxlength="60" value="${esc(mode==='online'?'':p.location)}"></label>
      <p class="muted">Desde tu lugar de entrenamiento, añade la zona para aparecer en búsquedas cercanas. Se publicará redondeada a dos decimales.</p>
      ${proButton('Usar ubicación actual','zone')}${proButton('Quitar zona','clearZone')}
      <p role="status" id="zoneLabel">${p.lat!=null?'Zona guardada':'Solo búsqueda por ciudad'}</p>
    </div>`;
const proAd = (p,offer) => `
    <label>Descripción<textarea class="field" rows="4" name="bio" maxlength="600" required placeholder="A quién ayudas, cómo trabajas y qué incluye el precio…">${esc(p.bio)}</textarea></label>
    <div class="ad-rate"><label>Precio (€)<input class="field" name="price" type="number" inputmode="decimal" step=".01" min=".01" max="10000" placeholder="35" value="${offer?offer.cents/100:''}" required></label>
      <label>Por<select class="field" name="unit">${['Sesión','Semana','Mes','Bono'].map(u=>`<option ${offer?.title===u?'selected':''}>${u}</option>`).join('')}</select></label></div>
    <h2>Fotos de tu trabajo</h2><p class="muted">Añade hasta 4 fotos de tus sesiones o del progreso de tus clientes.</p>
    <div id="adPreview">${adPreview(p.gallery||[])}</div>
    <label class="photo-choice ad-upload" ${p.gallery?.length===4?'hidden':''}>+ Añadir fotos<input type="file" id="adFiles" multiple accept="image/*"></label>
    <small id="adStatus" role="status"></small>
    <label id="adRights" ${p.gallery?.length?'':'hidden'}><input type="checkbox" name="rights" ${p.gallery?.length?'required':''}> Tengo permiso para publicar estas fotos y el consentimiento de las personas que aparecen.</label>
    <p class="muted">Visible para usuarios de FORJA con sesión iniciada. Puedes editar u ocultar el anuncio cuando quieras.</p>`;
function editProForm(p={},services=[]) {
  const offer=services.find(o=>o.id===p.offer);
  const mode=p.mode || 'local';
  return proForm('publish',`<h2>Tus datos</h2>${proWho(p)}
    <label>Modalidad<select class="field" name="mode">${Object.entries(modeNames).map(([k,label])=>`<option value="${k}" ${mode===k?'selected':''}>${label}</option>`).join('')}</select></label>${proArea(p,mode)}
    <h2>Tu anuncio</h2>${proAd(p,offer)}`,p.visible?'Guardar cambios':'Publicar anuncio');
}
/* Alta de entrenador: tres pasos sobre el mismo formulario de publicar */
const ALTA_KEY = 'forja-alta', ALTA_STEPS = ['Quién eres','Cómo trabajas','Tu anuncio'];
const altaModes = { local:'En persona, en tu zona', online:'A distancia, sin límite de ciudad', both:'En persona y a distancia' };
const altaCard = () => `<section class="alta-card"><div><h2>¿Eres entrenador?</h2>
  <p>Publica tu anuncio con tu precio, recibe solicitudes y lleva a tus clientes desde un panel propio.</p></div>
  <button type="button" class="btn ghost" data-pro="alta">Quiero ser entrenador</button></section>`;
function altaDraft() { try { return JSON.parse(localStorage.getItem(ALTA_KEY)) || {}; } catch { return {}; } }
function altaForm(d) {
  const mode=altaModes[d.mode] ? d.mode : 'local';
  const offer={cents:Number(d.price)>0?Math.round(d.price*100):0,title:d.unit};
  return `<form data-task="publish" class="alta" novalidate>
    <div class="alta-top"><p id="altaStep" role="status"></p><div class="alta-bar" aria-hidden="true">${ALTA_STEPS.map(()=>'<i></i>').join('')}</div></div>
    <fieldset><legend>Quién eres</legend><p class="muted">Es lo primero que verán tus clientes. Una foto en la que se te vea bien da confianza.</p>${proWho(d)}</fieldset>
    <fieldset hidden><legend>Cómo trabajas</legend><div class="alta-modes" role="radiogroup" aria-label="Modalidad">
      ${Object.entries(altaModes).map(([k,t])=>`<label><input type="radio" name="mode" value="${k}" ${mode===k?'checked':''}><span><b>${modeNames[k]}</b><small>${t}</small></span></label>`).join('')}</div>${proArea({location:d.location},mode)}</fieldset>
    <fieldset hidden><legend>Tu anuncio</legend>${proAd({bio:d.bio},offer.cents?offer:{title:d.unit,cents:0})}</fieldset>
    <div class="alta-nav"><button type="button" class="btn ghost" data-pro="altaBack" hidden>Atrás</button><button type="submit" class="btn">Siguiente</button></div></form>`;
}
function altaShow(form,step) {
  form.dataset.step=step;
  form.querySelectorAll('fieldset').forEach((el,i)=>el.hidden=i!==step);
  form.querySelectorAll('.alta-bar i').forEach((el,i)=>el.classList.toggle('on',i<=step));
  form.querySelector('#altaStep').textContent=`Paso ${step+1} de ${ALTA_STEPS.length}`;
  form.querySelector('[data-pro=altaBack]').hidden=!step;
  form.querySelector('[type=submit]').textContent=step===ALTA_STEPS.length-1?'Publicar anuncio':'Siguiente';
  $('#view').scrollTop=0;
}
function altaSave(form) {
  const v=Object.fromEntries(new FormData(form)), keep={};
  for (const k of ['name','specialty','mode','location','bio','price','unit']) keep[k]=v[k];
  try { localStorage.setItem(ALTA_KEY,JSON.stringify(keep)); } catch {}
}
/* true cuando ya se puede publicar; si no, avisa o pasa al siguiente paso */
function altaNext(form) {
  const step=+form.dataset.step, f=form.elements;
  for (const el of form.querySelectorAll('fieldset')[step].querySelectorAll('input,textarea,select')) {
    if (el.matches('[type=file],[type=radio]')) continue;
    if (el.name==='location') el.required=f.mode.value!=='online';
    if (el.matches('[type=text],textarea,input:not([type])')) el.setCustomValidity(el.required&&!el.value.trim()?'Completa este campo.':'');
    if (!el.reportValidity()) return false;
  }
  if (step===ALTA_STEPS.length-1) return true;
  altaShow(form,step+1);
  form.querySelectorAll('fieldset')[step+1].querySelector('legend').scrollIntoView({block:'nearest'});
  return false;
}
function reviewSection({reviews,canReview}) {
  const mine=reviews.find(r=>r.mine);
  const editor=canReview ? `<details><summary>${mine?'Editar mi reseña':'Escribir una reseña'}</summary>
    ${proForm('review',`<label>Puntuación<select class="field" name="rating" required><option value="">Elige una puntuación</option>
    ${[5,4,3,2,1].map(n=>`<option value="${n}" ${mine?.rating===n?'selected':''}>${n} de 5</option>`).join('')}</select></label>`+
    proField('Tu experiencia','body',600,mine?.body,true),'Publicar reseña')}</details>` : '';
  if (!reviews.length && !canReview) return '';
  const stars=n=>`<span class="pro-stars" role="img" aria-label="${n} de 5"><i style="width:${n*20}%"></i></span>`;
  const mean=reviews.length?reviews.reduce((sum,r)=>sum+r.rating,0)/reviews.length:0;
  return `<h2>Reseñas</h2>${reviews.length?`<div class="pro-mean"><b>${mean.toFixed(1).replace('.',',')}</b><span>${stars(mean.toFixed(1))}<small>${reviews.length} ${reviews.length===1?'reseña':'reseñas'}</small></span></div>`:'<p class="muted">Aún no hay reseñas.</p>'}
    ${editor}${mine?proButton('Eliminar mi reseña','deleteReview'):''}
    ${reviews.length?`<div class="pro-rows">${reviews.map(r=>`<article><div class="pro-line">${stars(r.rating)}<small>${r.mine?'Tu reseña':'Cliente'} · ${new Date(r.created).toLocaleDateString('es')}</small></div><p class="pro-copy">${esc(r.body)}</p></article>`).join('')}</div>`:''}`;
}
function professionalPage(data) {
  const {profile:p,own,posts,reviews}=data;
  const ad=data.services.find(o=>o.id===p.offer);
  const services=data.services.filter(o=>o!==ad && (own || !o.mode || p.mode==='both' || o.mode===p.mode));
  services.sort((a,b)=>Number(b.mode===V.serviceMode)-Number(a.mode===V.serviceMode) || a.cents-b.cents);
  const mean=reviews.length?reviews.reduce((sum,r)=>sum+r.rating,0)/reviews.length:0;
  const buy=own ? `${proButton('Mi panel','dashboard','',true)}<div class="pro-own">${proButton('Editar anuncio','editPro',p.id)}${p.visible?proButton('Ocultar anuncio','hide'):''}</div>${p.visible?'':'<p>Perfil oculto. Edita y publica para volver a aparecer.</p>'}`
    : (ad?proButton('Solicitar '+ad.title.toLowerCase(),'request',ad.id,true):'')+proButton('Hablar con '+p.name,'contact','',!ad);
  return `<div class="pro-profile"><div class="pro-id">
    <div class="pro-head">${portrait(p)}<div><h2>${esc(p.name)}</h2><p>${esc(p.specialty)}</p>
    <ul class="pro-facts"><li>${modeNames[p.mode]}</li>${p.mode==='online'?'':`<li>${esc(p.location)}</li>`}${reviews.length?`<li>${ratingText(mean,reviews.length)}</li>`:''}</ul></div></div></div>
    <aside class="pro-buy">${ad?`<strong class="ad-price">${priceText(ad.cents)} <small>por ${esc(ad.title.toLowerCase())}</small></strong>`:''}
    ${buy}<small class="pro-legal">Perfil publicado por el entrenador. Credenciales sin verificar.</small></aside>
    <div class="pro-body">
    ${p.gallery?.length?`<div class="ad-gallery" tabindex="0" role="region" aria-label="Fotos del anuncio">${p.gallery.map((src,i)=>`<figure><img src="${esc(src)}" alt="Trabajo de ${esc(p.name)}, foto ${i+1}"><figcaption>${i+1} / ${p.gallery.length}</figcaption></figure>`).join('')}</div>`:''}
    <h2>Sobre ${own?'ti':esc(p.name)}</h2><p class="pro-copy">${esc(p.bio)}</p>
    ${own||services.length||!ad?'<h2>'+(ad?'Otros servicios':'Servicios')+'</h2>':''}
    ${own ? '<details><summary>Añadir servicio</summary>'+proForm('offer',(p.mode==='both'?'<label>Modalidad<select class="field" name="mode"><option value="local">Presencial</option><option value="online">Online</option></select></label>':'')+proField('Servicio','title',80)+proField('Qué incluye y duración','details',400,'',true)+
    '<label>Precio total en euros<input class="field" type="number" name="price" min="0.01" max="10000" step="0.01" required></label>','Publicar servicio')+'</details>':''}
    ${services.length?`<div class="pro-rows">${services.map(o=>`<article><div class="pro-line"><b>${esc(o.title)}</b><strong>${priceText(o.cents)}</strong></div><small>${modeNames[o.mode||p.mode]}</small><p class="pro-copy">${esc(o.details)}</p>
      ${own?proButton('Retirar','removeOffer',o.id):proButton('Solicitar servicio','request',o.id)}</article>`).join('')}</div>`:(ad?'':'<p class="muted">Sin servicios publicados.</p>')}
    ${reviewSection(data)}
    ${own||posts.length?'<h2>Publicaciones</h2>':''}
    ${own ? '<details><summary>Escribir publicación</summary>'+proForm('post',proField('Texto','body',1200,'',true),'Publicar')+'</details>':''}
    ${posts.length?`<div class="pro-rows">${posts.map(post=>`<article><small>${new Date(post.created).toLocaleDateString('es')}</small><p class="pro-copy">${esc(post.body)}</p>
    ${own?proButton('Eliminar','removePost',post.id):''}</article>`).join('')}</div>`:(own?'<p class="muted">Sin publicaciones.</p>':'')}
    ${own?'':reportLink(p.id)}</div></div>`;
}
function dashboardPage(d) {
  const num=n=>Number(n)||0, pct=(a,b)=>b?Math.round(a/b*100)+' %':'—';
  const views=num(d.views?.now), before=num(d.views?.before);
  const trend=before?Math.round((views-before)/before*100):null;
  const now=new Date(), key=k=>`${k.getFullYear()}-${String(k.getMonth()+1).padStart(2,'0')}`;
  const months=[...Array(6)].map((_,i)=>{const k=new Date(now.getFullYear(),now.getMonth()-5+i,1);const m=d.months.find(x=>x.month===key(k));
    return {label:k.toLocaleDateString('es-ES',{month:'short'}).replace('.',''),cents:num(m?.cents),n:num(m?.n)};});
  const month=months[5], top=Math.max(...months.map(m=>m.cents),1);
  const total=d.clients.reduce((s,c)=>s+num(c.cents),0);
  const tile=(v,l,extra='')=>`<div><b>${v}</b><small>${l}</small>${extra}</div>`;
  const byDay=new Map(d.series.map(s=>[s.day,num(s.n)])), days=[...Array(30)].map((_,i)=>byDay.get(d.today-29+i)||0), peak=Math.max(...days,1);
  const f=d.funnel||{}, steps=[['Visitas (30 días)',views],['Conversaciones',num(f.contacts)],['Solicitudes',num(f.requests)],['Clientes',num(f.hired)]];
  const services=[...d.services].sort((a,b)=>b.hires-a.hires||b.asked-a.asked);
  let price='';
  if (d.ad && d.zone) {
    const diff=Math.round((d.ad.cents-d.zone.cents)/d.zone.cents*100), place=d.location||'tu zona';
    const tip=diff>15?'Estás por encima de la media: destaca en tu anuncio qué incluye tu servicio y tus resultados.':diff<-15?'Estás por debajo de la media: tienes margen para subir el precio si tus reseñas son buenas.':'Tu precio está en línea con la competencia.';
    price=`<article class="card dash-price"><h3>Tu precio frente a la competencia</h3>
      <div class="dash-compare"><div><small>Tu anuncio</small><b>${priceText(d.ad.cents)}</b></div><div><small>Media en ${esc(place)} (${num(d.zone.n)})</small><b>${priceText(Math.round(d.zone.cents))}</b></div></div>
      <p class="dash-diff ${diff>15?'up':diff<-15?'down':''}">${diff>0?'+':''}${diff} % respecto a la media</p><p class="muted">${tip}</p></article>`;
  } else price=`<article class="card dash-price"><h3>Tu precio frente a la competencia</h3><p class="muted">${d.ad?'Aún no hay suficientes entrenadores en tu zona para comparar.':'Publica un precio en tu anuncio para compararlo con tu zona.'}</p></article>`;
  const empty=!views && !d.clients.length;
  const shared=new Map((d.activity||[]).map(a=>{let ds=[];try{ds=JSON.parse(a.days)||[]}catch{}return [a.thread,ds.map(Number)];}));
  const groups={well:[],worse:[],idle:[],none:[]};
  for (const c of d.clients) {
    const ds=shared.get(c.id);
    if (!ds) { groups.none.push({c}); continue; }
    const wk=ds.filter(x=>x>d.today-7&&x<=d.today).length, prev=ds.filter(x=>x>d.today-14&&x<=d.today-7).length;
    const last=ds.length?Math.max(...ds):null, since=last==null?null:d.today-last;
    const row={c,wk,prev,since};
    if (since==null||since>=7) groups.idle.push(row);
    else if (prev>wk) groups.worse.push(row); else groups.well.push(row);
  }
  const wrow=(r,note)=>`<button type="button" class="trainer-card dash-client" data-pro="thread" data-key="${esc(r.c.id)}"><span class="pro-text"><b>${esc(r.c.alias||'Cliente')}</b><small>${note}</small></span><span class="pro-chip">Escribir</span></button>`;
  const dd=n=>n+(n===1?' día':' días');
  const block=(title,list,note)=>list.length?`<h3>${title} · ${list.length}</h3>${list.map(r=>wrow(r,note(r))).join('')}`:'';
  const summary=d.clients.length?`<h2>Resumen semanal</h2><article class="card dash-week">
      ${groups.idle.length+groups.worse.length+groups.well.length?'':'<p class="muted">Ningún cliente comparte aún su actividad. Pídeles en el chat que activen «Compartir mi actividad».</p>'}
      ${block('Sin entrenar',groups.idle,r=>r.since==null?'Sin entrenos en 4 semanas':'Último entreno hace '+dd(r.since))}
      ${block('Entrenan menos',groups.worse,r=>`${dd(r.wk)} esta semana · ${dd(r.prev)} la anterior`)}
      ${block('Van bien',groups.well,r=>`${dd(r.wk)} esta semana · ${dd(r.prev)} la anterior`)}
      ${groups.none.length?`<p class="muted">Sin compartir actividad: ${groups.none.map(r=>esc(r.c.alias||'Cliente')).join(', ')}.</p>`:''}</article>`:'';
  return `<div class="pro-stats dash-tiles">
      ${tile(views,'Visitas · 30 días',trend==null?'':`<em class="${trend>=0?'up':'down'}">${trend>=0?'+':''}${trend} %</em>`)}
      ${tile(num(f.contacts),'Conversaciones')}${tile(num(f.hired),'Clientes')}${tile(priceText(month.cents),'Ingresos este mes')}</div>
    ${empty?`<div class="pro-empty">${uiIcon('user')}<b>Tu panel se llenará con tu actividad</b><p>Cuando los clientes vean tu anuncio, te escriban y acepten servicios, verás aquí tus visitas, clientes e ingresos.</p></div>`:''}
    <article class="card"><h3>Visitas a tu anuncio</h3><div class="dash-spark" role="img" aria-label="${views} visitas en los últimos 30 días">${days.map(n=>`<i style="height:${Math.max(4,n/peak*100)}%"></i>`).join('')}</div>
      <div class="row between"><small class="muted">Hace 30 días</small><small class="muted">Hoy</small></div></article>
    <article class="card"><h3>Embudo de contratación</h3><ol class="dash-funnel">${steps.map(([l,v],i)=>`<li><span>${l}</span><b>${v}</b>${i?`<small>${pct(v,steps[i-1][1])}</small>`:''}<i style="width:${steps[0][1]||v?Math.max(3,v/Math.max(...steps.map(s=>s[1]),1)*100):0}%"></i></li>`).join('')}</ol>
      <p class="muted">Conversión de conversación a cliente: <b>${pct(num(f.hired),num(f.contacts))}</b></p></article>
    <article class="card"><h3>Ingresos por mes</h3><div class="dash-bars">${months.map(m=>`<div><small>${m.cents?Math.round(m.cents/100)+' €':''}</small><i style="height:${m.cents?Math.max(4,m.cents/top*100):0}%"></i><span>${m.label}</span></div>`).join('')}</div>
      <p class="muted">Total con tus clientes: <b>${priceText(total)}</b></p></article>
    ${summary}
    <h2>Clientes</h2>
    ${d.clients.map(c=>`<button type="button" class="trainer-card dash-client" data-pro="thread" data-key="${esc(c.id)}"><span class="pro-text"><b>${esc(c.alias||'Cliente')}</b>
      <small>${num(c.hires)?num(c.hires)+(num(c.hires)===1?' servicio':' servicios')+' · '+priceText(num(c.cents)):'Sin contratar aún'}${c.last?' · '+new Date(c.last).toLocaleDateString('es-ES',{day:'numeric',month:'short'}):''}</small></span>
      ${num(c.pending)?`<span class="pro-chip dash-pending">${num(c.pending)} pendiente${num(c.pending)>1?'s':''}</span>`:''}${uiIcon('chevron')}</button>`).join('') || '<p class="muted">Aún no tienes clientes.</p>'}
    ${services.length?`<h2>Tus servicios</h2>${services.map(s=>`<article class="card dash-service"><div class="row between"><b>${esc(s.title)}</b><strong class="pro-price-tag">${priceText(s.cents)}</strong></div>
      <small class="muted">${num(s.asked)} solicitudes · ${num(s.hires)} contratados · ${pct(num(s.hires),num(s.asked))} · ${priceText(num(s.hires)*s.cents)}${s.active?'':' · retirado'}</small></article>`).join('')}`:''}
    ${price}
    <article class="card"><h3>Valoración</h3><p>${num(d.rating?.n)?`<b>${num(d.rating.avg).toFixed(1).replace('.',',')} / 5</b> en ${num(d.rating.n)} reseña${num(d.rating.n)>1?'s':''}`:'Aún sin reseñas. Pide a tus clientes que te valoren tras el servicio.'}</p></article>
    <p class="muted">Ingresos estimados a partir de solicitudes aceptadas; el pago aún se hace directamente con el cliente.</p>`;
}
function reportLink(id) {
  return `<a href="mailto:forja.entrena.soporte@gmail.com?subject=Revisar%20${encodeURIComponent(id)}">Informar de un problema</a>`;
}
function dayLabel(t) {
  const d=new Date(t), n=new Date(), start=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime();
  const diff=Math.round((start(n)-start(d))/864e5);
  return diff===0?'Hoy':diff===1?'Ayer':d.toLocaleDateString('es',{weekday:'long',day:'numeric',month:'long'});
}
function routineCard(m,data) {
  let r; try { r=JSON.parse(m.payload); } catch { return ''; }
  if (!r || !Array.isArray(r.items)) return '';
  return `<div class="chat-routine"><b>${uiIcon('star')} ${esc(r.name)}</b>
    <ul>${r.items.map(i=>`<li><span>${esc(i.name)}</span><small>${num(i.sets)} series${i.ss?' · '+esc(i.ss):''}</small></li>`).join('')}</ul>
    ${data.pro?'':proButton('Añadir a mis rutinas','addRoutine',m.id,true)}</div>`;
}
function nutritionCard(m,data) {
  let r; try { r=JSON.parse(m.payload); } catch { return ''; }
  if (!r || !Array.isArray(r.meals)) return '';
  const macro=(l,v)=>num(v)?`<span><b>${num(v)}</b> ${l}</span>`:'';
  return `<div class="chat-routine chat-nutri"><b>${uiIcon('star')} ${esc(r.name)}</b>
    <p class="chat-macros">${macro('kcal',r.kcal)}${macro('g prot.',r.p)}${macro('g carb.',r.c)}${macro('g grasa',r.f)}</p>
    <ul>${r.meals.map(x=>`<li><span>${esc(x.n)}</span>${menuMealHtml(x.t)}</li>`).join('')}</ul>
    ${r.notes?`<p class="muted chat-notes">${esc(r.notes)}</p>`:''}
    ${r.meals.some(x=>String(x.t).split('\n').some(l=>Recetas.parseLine(l)))?'<p class="muted">Pesos en crudo salvo que se indique. Valores aproximados. Si tienes alergias, revisa las etiquetas.</p>':''}
    ${data.pro?'':S.diet?.id===m.id?'<button class="btn sm ghost wide" data-nu="open">Ver mi diario</button>':proButton('Usar esta dieta','useDiet',m.id,true)}</div>`;
}
function nutritionForm() {
  return `<form class="chat-menu chat-nutri-form" id="nutriForm" data-task="nutrition" hidden>
    <b>Plan nutricional</b>
    <input class="field" name="name" maxlength="80" placeholder="Título (p. ej. Definición, semana 1)" required>
    <div class="chat-macro-row"><input class="field" name="kcal" type="number" min="0" max="9999" inputmode="numeric" placeholder="kcal">
      <input class="field" name="p" type="number" min="0" max="999" inputmode="numeric" placeholder="Prot. g">
      <input class="field" name="c" type="number" min="0" max="999" inputmode="numeric" placeholder="Carb. g">
      <input class="field" name="f" type="number" min="0" max="999" inputmode="numeric" placeholder="Grasa g"></div>
    <textarea class="field" name="meals" rows="6" maxlength="3000" placeholder="Una comida por línea:&#10;Desayuno: avena, huevos y fruta&#10;Comida: arroz, pollo y verduras" required></textarea>
    <textarea class="field" name="notes" rows="2" maxlength="600" placeholder="Notas (opcional)"></textarea>
    <button type="submit" class="btn wide">Enviar plan</button></form>`;
}
function bubbles(data) {
  const states = {pending:'Pendiente',accepted:'Aceptada',declined:'Rechazada',cancelled:'Cancelada'};
  let last='';
  return data.messages.map(m => {
    const label=dayLabel(m.created), sep=label!==last?`<div class="chat-day"><span>${esc(label)}</span></div>`:'';
    last=label;
    const mine=!!m.professional===data.pro;
    const buttons = m.status!=='pending' ? '' : data.pro ?
      proButton('Aceptar','accepted',m.id)+proButton('Rechazar','declined',m.id) : proButton('Cancelar solicitud','cancelled',m.id);
    const content = m.status ? `<b>${esc(m.title)} · ${priceText(m.cents)}</b><p>${esc(m.details)}</p><b>Solicitud · ${states[m.status]}</b>
      <p>Pago directo con el entrenador. FORJA no realiza cargos.</p>${buttons}` : m.kind==='routine' ? routineCard(m,data) : m.kind==='nutrition' ? nutritionCard(m,data) : esc(m.body);
    const time=new Date(m.created).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'});
    return `${sep}<article class="bubble ${mine?'mine':''}">${content}<small>${time}${mine?' ✓':''}</small></article>`;
  }).join('') || '<p class="muted">Escribe tu primer mensaje.</p>';
}
function chatBar(pro) {
  return `<form data-task="send" class="chat-bar">${pro?'<button type="button" class="chat-plus" data-pro="plus" aria-label="Adjuntar" aria-expanded="false">+</button>':''}
    <input class="field" name="body" maxlength="1200" aria-label="Mensaje" placeholder="Mensaje" autocomplete="off" required>
    <button type="submit" class="chat-send" aria-label="Enviar">➤</button></form>`;
}
function plusMenu() {
  const routines=(S.routines||[]).filter(r=>r.items?.length);
  return `<div class="chat-menu" id="chatMenu" hidden>
    <b>Adjuntar</b>
    <div class="chat-menu-list"><details><summary>Rutina</summary>${routines.map(r=>`<button type="button" class="btn ghost sm" data-pro="sendRoutine" data-key="${esc(r.id)}">${esc(r.name)}</button>`).join('')||'<p class="muted">Aún no tienes rutinas. Créalas en la pestaña Entreno.</p>'}</details>
    <button type="button" class="btn ghost sm" data-pro="menuBuilder">Menú con recetas</button>
    <button type="button" class="btn ghost sm" data-pro="nutrition">Plan escrito</button></div></div>${nutritionForm()}`;
}
let chatTimer;
async function mountTrainers() {
  clearTimeout(chatTimer);
  const root = $('#trainers');
  if (!root) return;
  if (!acct) {
    root.onclick=async e=>{
      if (e.target.closest('[data-pro="alta"]')) {
        try { sessionStorage.setItem('forja-quiero-alta','1'); } catch {}
        $('#gbtn').scrollIntoView({block:'center',behavior:'smooth'});
        $('#accountStatus').textContent='Inicia sesión con Google y seguimos con tu alta de entrenador.';
        return;
      }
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
    target.innerHTML=list.map(t=>`<button class="trainer-card pro-card" data-pro="professional" data-key="${esc(t.id)}">
      ${portrait(t)}<span class="pro-text"><b>${esc(t.name)}</b><span>${esc(t.specialty)}</span>
      <small>${view.mode==='online'?'Online':esc(t.location)}${view.origin&&isFinite(t.distance)?' · ≈ '+fmt(t.distance)+' km':''}</small>
      ${t.total?ratingText(t.rating,t.total):''}</span>
      <span class="pro-price">${t.price==null?'<small>Consultar precio</small>':t.adPrice===t.price && t.adUnit ? `<b>${priceText(t.price)}</b> <small>por ${esc(t.adUnit.toLowerCase())}</small>` : `<small>Desde</small> <b>${priceText(t.price)}</b>`}</span></button>`).join('') ||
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
  let gallery=[];
  function renderGallery() {
    $('#adPreview').innerHTML=adPreview(gallery);
    $('#adFiles').parentElement.hidden=gallery.length>=4;
    $('#adRights').hidden=!gallery.length;
    const rights=$('#adRights input');
    rights.required=!!gallery.length;
    rights.checked=false;
  }
  root.onchange = async e => {
    if (e.target.id==='adFiles') {
      const input=e.target, files=Array.from(input.files);
      input.value='';
      if (!files.length) return;
      const status=$('#adStatus');
      if (files.length+gallery.length>4) {
        status.textContent='Solo caben '+(4-gallery.length)+' fotos más.';
        return;
      }
      const submit=input.form.querySelector('[type=submit]');
      input.disabled=submit.disabled=true;
      status.textContent='Preparando fotos…';
      try {
        const added=[];
        for (const file of files) added.push(await adPhoto(file));
        if (!active()) return;
        gallery.push(...added);
        renderGallery();
        status.textContent='';
      } catch {
        status.textContent='No se pudieron añadir las fotos. Prueba con JPG o PNG.';
      } finally { input.disabled=submit.disabled=false; }
      return;
    }
    const el=e.target;
    if (el.id==='shareAct') {
      el.disabled=true;
      try { await shareActivity(el.checked); } catch(err) { el.checked=!el.checked; showError(err); }
      el.disabled=false;
      return;
    }
    if (el.id==='priceOrder') { view.order=el.value; showResults(); }
    if (el.id==='radius') { view.radius=Number(el.value); showResults(); }
    if (el.name==='mode' && $('#serviceArea')) $('#serviceArea').hidden=el.value==='online';
    if (el.id==='proPhoto' && el.files.length) {
      const file=el.files[0];
      photoJob=squarePhoto(file).then(src=>{
        if (!el.isConnected || file!==el.files[0]) return;
        photo=src;
        $('#clearAvatar').hidden=false;
        $('#avatarPreview').innerHTML=portrait({photo});
      }).catch(()=>showError(Error('Elige otra imagen.')));
    }
  };
  function shareActivity(on) {
    const days=on ? [...new Set((typeof S!=='undefined' && S.workouts || []).filter(w=>w.start).map(w=>Math.floor(w.start/864e5)))]
      .filter(d=>d>Date.now()/864e5-28).sort((a,b)=>b-a) : [];
    return api('activity',{share:!!on,days});
  }
  async function load() {
    clearTimeout(chatTimer);
    root.innerHTML = '<div role="alert"></div><div id="proBody">Cargando…</div>';
    const body = root.querySelector('#proBody');
    if (view.p==='thread') {
      body.innerHTML = '<div class="chat-wrap"><div id="bubbles" role="log"></div>'+'<div id="chatDock"></div></div>'+
        '<div class="row between">'+reportLink(id)+proButton('Bloquear','block')+'</div>';
      await refresh(true);
      root.querySelector('#chatDock').innerHTML=(data.pro?plusMenu():'')+chatBar(data.pro);
      $('#title').textContent = data.name;
      if (!data.pro && data.messages.some(m=>m.status==='accepted')) {
        body.insertAdjacentHTML('beforeend',proButton('Ver perfil y dejar una reseña','professional',data.trainer,true));
      }
      if (!data.pro) {
        body.insertAdjacentHTML('beforeend',`<label class="card share-act"><input type="checkbox" id="shareAct"${data.shared?' checked':''}>
          <span><b>Compartir mi actividad</b><small class="muted">Tu entrenador verá solo qué días has entrenado, no tus ejercicios ni pesos. Puedes dejar de compartir cuando quieras.</small></span></label>`);
        if (data.shared) shareActivity(true).catch(()=>{});
      }
      chatTimer=setTimeout(poll,7000);
    } else if (view.p==='trainers' || view.p==='messages') {
      data = await api('directory');
      if (view.p==='messages') body.innerHTML=trainerList(data,true);
      else {
        displayDirectory();

      }
      $('#view').scrollTop = view.scroll || 0;
    } else if (view.p==='dashboard') {
      body.innerHTML = dashboardPage(await api('dashboard'));
    } else if (view.p==='alta') {
      const {mine}=await api('directory'); // con anuncio ya creado no se empieza de cero
      if (mine) { V={p:'professional',tab:view.tab,root:view.root,id:mine}; return render(); }
      zone=null; gallery=[]; photo='';
      body.innerHTML=altaForm(altaDraft());
      altaShow(body.querySelector('form'),0);
    } else {
      data = id ? await api('profile') : {};
      zone=data.profile?.lat!=null ? {lat:data.profile.lat,lng:data.profile.lng} : null;
      gallery=data.profile?.gallery||[];
      photo=data.profile?.photo || '';
      body.innerHTML = view.p==='editPro' ? editProForm(data.profile,data.services) : professionalPage(data);
      if (view.welcome) {
        body.insertAdjacentHTML('afterbegin','<section class="alta-ok" role="status"><h2>Ya eres entrenador</h2><p>Tu anuncio está publicado. Abajo tienes tus menús de entrenador: chats, panel y anuncio. Para volver a tus entrenamientos, cambia a modo atleta desde Perfil.</p></section>');
        view.welcome=false;
      }
    }
  }
  async function run(fn) {
    if (busy || !active()) return;
    busy=true;
    root.querySelector('[role=alert]').textContent='';
    try { await fn(); } catch(err) { showError(err); } finally { busy=false; }
  }
  root.oninput = e => {
    const alta=e.target.closest('form.alta');
    if (alta) { e.target.setCustomValidity?.(''); return altaSave(alta); }
    if (e.target.id!=='findPro') return;
    view.filter = e.target.value;
    showResults();
  };
  root.onsubmit = e => {
    e.preventDefault();
    const form=e.target, action=form.dataset.task;
    if (form.matches('.alta') && !altaNext(form)) return;
    run(async()=>{
      const values=Object.fromEntries(new FormData(form));
      if (action==='publish') {
        if ($('#adFiles').disabled) return;
        await photoJob;
        values.gallery=gallery;
        values.authorized=form.elements.rights.checked;
        values.cents=Math.round(Number(values.price)*100);
        if (values.mode==='online') values.location='Online';
        if (!values.location.trim()) throw Error('Indica la ciudad o el barrio.');
        values.photo=photo;
        if (zone) Object.assign(values,zone);
      }
      if (action==='review') values.rating=Number(values.rating);
      if (action==='offer') values.cents=Math.round(Number(values.price)*100);
      if (action==='nutrition') {
        const meals=String(values.meals).split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{
          const i=l.indexOf(':'); return i>0 ? {n:l.slice(0,i).trim(),t:l.slice(i+1).trim()} : {n:'Comida',t:l};
        }).filter(x=>x.t);
        if (!meals.length) throw Error('Añade al menos una comida.');
        if (meals.length>12) throw Error('Máximo 12 comidas.');
        await api('send',{body:'Plan nutricional: '+values.name,key:form.key||(form.key=crypto.randomUUID()),
          attach:{kind:'nutrition',name:values.name,kcal:values.kcal,p:values.p,c:values.c,f:values.f,meals,notes:values.notes}});
        form.key=null; form.reset(); form.hidden=true;
        await refresh(true);
        return;
      }
      if (action==='send') {
        if (form.lastBody!==values.body) form.key=crypto.randomUUID();
        form.lastBody=values.body;
        values.key=form.key;
      }
      const submit=form.querySelector('[type=submit]');
      const label=submit.textContent;
      let result;
      try {
        if (action==='publish') {
          submit.disabled=true;
          submit.textContent='Publicando…';
          form.inert=true;
        }
        result=await api(action,values);
      } finally {
        form.inert=false;
        submit.disabled=false;
        submit.textContent=label;
      }
      if (action==='send') {
        if (form.elements.body.value===values.body) form.reset();
        form.lastBody=null;
        await refresh(true);
      } else if (action==='publish') {
        if (view.p==='alta') {
          try { localStorage.removeItem(ALTA_KEY); localStorage.removeItem('forja-modo'); localStorage.setItem('forja-isTrainer','1'); } catch {}
          trainerMine=result.id;
          trainerGo('professional',{id:result.id,welcome:true},'anuncio');
          return;
        }
        toast('Anuncio publicado');
        if (id) history.back();
        else {
          V={p:'professional',tab:view.tab,id:result.id};
          render();
          $('#view').scrollTop=0;
        }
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
      if (action==='dropImage') {
        gallery.splice(Number(key),1);
        renderGallery();
        $('#adStatus').textContent='';
        return;
      }
      if (action==='altaBack') {
        const form=button.closest('form');
        altaShow(form,form.dataset.step-1);
        return;
      }
      if (action==='clearPhoto') {
        $('#clearAvatar').hidden=true;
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
      if (action==='plus') {
        const m=$('#chatMenu'); m.hidden=!m.hidden; button.setAttribute('aria-expanded',String(!m.hidden)); return;
      }
      if (action==='menuBuilder') {
        $('#chatMenu').hidden=true;
        menuBuilder({id,client:data.name,send:async (p,sendKey)=>{
          await api('send',{body:'Plan nutricional: '+p.name,key:sendKey,attach:{kind:'nutrition',...p}});
          await refresh(true).catch(()=>{}); // ya está enviado: la lista se pondrá al día en la próxima carga
        }});
        return;
      }
      if (action==='nutrition') { $('#chatMenu').hidden=true; const f=$('#nutriForm'); f.hidden=false; f.elements.name.focus(); return; }
      if (action==='sendRoutine') {
        const r=S.routines.find(x=>x.id===key); if (!r) return;
        const items=r.items.map(i=>{const e=ex(i.exId); return {exId:i.exId,name:e.name,muscle:e.muscle||'',sets:Number(i.sets)||1,...(i.ss?{ss:String(i.ss)}:{})};});
        await api('send',{body:r.name,key:crypto.randomUUID(),attach:{kind:'routine',name:r.name,items}});
        $('#chatMenu').hidden=true;
        await refresh(true);
        return;
      }
      if (action==='useDiet') {
        const m=data.messages.find(x=>x.id===key); if (!m) return;
        useDiet(m.id,JSON.parse(m.payload)); toast('Dieta activada'); go('nutricion');
        return;
      }
      if (action==='addRoutine') {
        const m=data.messages.find(x=>x.id===key); if (!m) return;
        const r=JSON.parse(m.payload);
        const items=r.items.map(i=>{
          let id=i.exId;
          if (!allEx().some(e=>e.id===id)) {
            const same=allEx().find(e=>e.name.toLowerCase()===i.name.toLowerCase());
            if (same) id=same.id; else { id='c'+uid(); S.custom.push({id,name:i.name,muscle:i.muscle||'Core'}); }
          }
          return {exId:id,sets:i.sets,...(i.ss?{ss:i.ss}:{})};
        });
        S.routines.push({id:uid(),name:r.name,items,u:Date.now()});
        save(); toast('Rutina añadida a Entreno');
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

// ---- Modo entrenador (v84) ----
let trainerPending = 0;
const isTrainerAcct = () => !!acct && localStorage.getItem('forja-isTrainer') === '1';
const trainerMode = () => isTrainerAcct() && localStorage.getItem('forja-modo') !== 'atleta';
async function checkTrainer() {
  const session = acct;
  if (!session) { localStorage.removeItem('forja-isTrainer'); trainerPending = 0; return; }
  try {
    const r = await accountFetch('/entrenadores', {method:'POST', headers:{Authorization:'Bearer '+session.token,'Content-Type':'application/json'}, body:JSON.stringify({action:'dashboard'})});
    if (session !== acct) return;
    if (r.ok) {
      const d = await r.json();
      localStorage.setItem('forja-isTrainer', '1');
      trainerPending = (d.clients || []).reduce((n, c) => n + (c.pending || 0), 0);
    } else if (r.status === 403) { localStorage.removeItem('forja-isTrainer'); trainerPending = 0; }
    else return;
  } catch { return; }
  render();
}
function trainerNav() {
  const b = document.querySelector('nav [data-tab="trainers"]');
  if (!b) return;
  const on = trainerMode();
  b.lastChild.textContent = 'Entrenadores';
  document.querySelectorAll('nav [data-t]').forEach(x => x.hidden = !on);
  ['inicio','entreno','nutricion','trainers'].forEach(t => { document.querySelector(`nav [data-tab="${t}"]`).hidden = on; });
  document.querySelector('nav [data-t="dashboard"]')?.classList.toggle('dot', on && trainerPending > 0);
}
let trainerMine;
function trainerGo(p, extra = {}, t = p) {
  if (V.p === p && V.root && !extra.id) return;
  V.scroll = $('#view').scrollTop;
  backStack.length = 0;
  V = { p, tab: t, root: true, ...extra };
  navigate('fade', () => { render(); $('#view').scrollTop = 0; });
}
async function trainerAds() {
  if (!acct) return;
  try {
    if (trainerMine === undefined) {
      const r = await accountFetch('/entrenadores', { method: 'POST', headers: { Authorization: 'Bearer ' + acct.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'directory' }) });
      const d = await r.json();
      if (!r.ok) throw Error();
      trainerMine = d.mine || null;
    }
    trainerGo(trainerMine ? 'professional' : 'alta', trainerMine ? { id: trainerMine } : {}, 'anuncio');
  } catch { toast('No se pudo abrir tu anuncio. Revisa la conexión.'); }
}
function trainerSwitch() {
  if (!isTrainerAcct()) return '';
  const t = trainerMode();
  return `<button class="tcard quiet" data-a="trainerMode" data-m="${t ? 'atleta' : 'entrenador'}">${uiIcon('user')}<span>${t ? 'Cambiar a modo atleta' : 'Volver al modo entrenador'}</span>${uiIcon('chevron')}</button>`;
}
function trainerCard() {
  if (!isTrainerAcct()) return '';
  if (!trainerMode()) return `<button class="tcard quiet" data-a="trainerMode" data-m="entrenador">${uiIcon('user')}<span>Volver al modo entrenador</span>${uiIcon('chevron')}</button>`;
  const n = trainerPending;
  return `<section class="tcard"><button data-a="trainerPanel"><b>${n ? n+' solicitud'+(n===1?'':'es')+' pendiente'+(n===1?'':'s') : 'Todo al día'}</b>
    <small>${n ? 'Un cliente espera tu respuesta' : 'Sin solicitudes pendientes'}</small></button>
    <button class="link" data-a="trainerMode" data-m="atleta">Modo atleta</button></section>`;
}
