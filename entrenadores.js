// Directorio y conversaciones. Los mensajes solo se mantienen en la vista activa.
const trainerViews = { trainers:'Entrenadores', professional:'Entrenador', messages:'Mensajes', thread:'Chat', editPro:'Anuncio de entrenador', adminCobros:'Cobros', alta:'Hazte entrenador', ...Panel.VIEWS };
function trainerScreen() {
  if (!acct) return [trainerViews[V.p], '<section id="trainers"><div class="pro-land"><h2>Encuentra entrenador</h2><p>Elige entre presencial y online, compara precios y habla con los entrenadores.</p>'+
    '<div class="pro-land-cta"><button type="button" class="btn wide" data-pro="find">Buscar entrenador</button><button type="button" class="btn ghost wide" data-pro="alta">Soy entrenador</button></div>'+
    '<p role="status" id="accountStatus">'+esc(accountMessage)+'</p></div></section>'];
  return [trainerViews[V.p], '<section id="trainers"><div class="skel" role="status" aria-label="Cargando"><i></i><i></i><i></i></div></section>'];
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
// Alta y edición de un servicio: a la vista lo imprescindible; el resto, en «Más opciones».
function serviceForm(p,o) {
  const opt=(v,t,sel)=>`<option value="${v}" ${sel?'selected':''}>${t}</option>`;
  const extra=(label,name,max,value,multi)=>proField(label,name,max,value||'',multi).replace(' required','');
  return proForm('offer',(o?`<input type="hidden" name="id" value="${esc(o.id)}">`:'')
    +proField('Servicio','title',80,o?.title||'')
    +'<label>Precio en euros<input class="field" type="number" inputmode="decimal" name="price" min="0.01" max="10000" step="0.01" required value="'+(o?o.cents/100:'')+'"></label>'
    +'<label>Por<select class="field" name="unit">'+['Sesión','Bono','Mes'].map(u=>opt(u,u,o?.unidad===u)).join('')+'</select></label>'
    +(p.mode==='both'?'<label>Modalidad<select class="field" name="mode">'+opt('local','Presencial',o?.mode==='local')+opt('online','Online',o?.mode==='online')+'</select></label>':'')
    +proField('Descripción','details',400,o?.details||'',true)
    +'<details><summary>Más opciones</summary>'+extra('Qué incluye','includes',400,o?.incluye,true)+extra('Condiciones y cancelación','conditions',600,o?.condiciones,true)
    +extra('Duración','duration',60,o?.duracion)+extra('Disponibilidad','availability',120,o?.disponibilidad)
    +'<label>Plazas (vacío: sin límite)<input class="field" type="number" inputmode="numeric" name="places" min="1" max="500" step="1" value="'+(o?.plazas||'')+'"></label></details>',
    o?'Guardar cambios':'Publicar servicio');
}
const modeNames = {local:'Presencial',online:'Online',both:'Presencial y online'};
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
function inboxList(data) {
  return data.chats.map(t=>`<button class="trainer-card chat-row" data-pro="thread" data-key="${esc(t.id)}">${portrait(t)}<span class="pro-text"><b>${esc(t.name)}</b><small>Abrir conversación</small></span>${uiIcon('chevron')}</button>`).join('') ||
    `<div class="pro-empty">${uiIcon('user')}<b>Aún no tienes conversaciones</b><p>Entra en el perfil de un entrenador y pulsa «Escribir a…» para empezar.</p></div>`;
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
const proAd = (p,offer,videos='') => `
    <label>Descripción<textarea class="field" rows="4" name="bio" maxlength="600" required placeholder="A quién ayudas, cómo trabajas y qué incluye el precio…">${esc(p.bio)}</textarea></label>
    <div class="ad-rate"><label>Precio (€)<input class="field" name="price" type="number" inputmode="decimal" step=".01" min=".01" max="10000" placeholder="35" value="${offer?offer.cents/100:''}" required></label>
      <label>Por<select class="field" name="unit">${['Sesión','Semana','Mes','Bono'].map(u=>`<option ${offer?.title===u?'selected':''}>${u}</option>`).join('')}</select></label></div>
    <h2>Fotos de tu trabajo</h2><p class="muted">Añade hasta 4 fotos de tus sesiones o del progreso de tus clientes.</p>
    <div id="adPreview">${adPreview(p.gallery||[])}</div>
    <label class="photo-choice ad-upload" ${p.gallery?.length===4?'hidden':''}>+ Añadir fotos<input type="file" id="adFiles" multiple accept="image/*"></label>
    <small id="adStatus" role="status"></small>${videos}
    <label id="adRights" ${p.gallery?.length||p.info?.videos?.length?'':'hidden'}><input type="checkbox" name="rights" ${p.gallery?.length||p.info?.videos?.length?'required':''}> Tengo permiso para publicar estas fotos y vídeos, y el consentimiento de las personas que aparecen.</label>
    <p class="muted">Visible para usuarios de Harder Flame con sesión iniciada. Puedes editar u ocultar el anuncio cuando quieras.</p>`;
const proCert = (c={},required=true) => {
  const st = c?.status;
  const note = st==='verified' ? 'Tu titulación está verificada.' : st==='pending' ? 'Tu certificado está en revisión. Sube otro solo si quieres cambiarlo.' : st==='rejected' ? 'No pudimos validar tu certificado anterior. Sube uno nuevo.' : '';
  return `<p class="muted">Para trabajar como entrenador en Harder Flame necesitamos acreditar tu titulación. La imagen es privada: solo se usa para verificar tu perfil y no se muestra a clientes.</p>
    ${note?`<p class="cert-status s-${esc(st)}" role="status">${esc(note)}</p>`:''}
    <label>Titulación o certificación<input class="field" name="certTitle" maxlength="80" list="certOptions" placeholder="Ej. CAFYD, TSAF, NSCA-CPT…" value="${esc(c?.title||'')}" ${required?'required':''}></label>
    <datalist id="certOptions"><option value="CAFYD / Grado en Ciencias del Deporte"><option value="TSAF / TAFAD"><option value="NSCA-CPT"><option value="ACSM-CPT"><option value="Entrenador Personal Certificado"></datalist>
    <label>Entidad emisora o nº de colegiado <small class="muted">(opcional)</small><input class="field" name="certIssuer" maxlength="60" placeholder="Ej. INEF, NSCA, nº de registro" value="${esc(c?.issuer||'')}"></label>
    <div id="certPreview"></div>
    <label class="photo-choice ad-upload" id="certPick">${c?.hasDocument?'Cambiar certificado':'+ Subir certificado (JPG o PNG)'}<input type="file" id="certFile" accept="image/*"></label>
    <small id="certStatus" role="status"></small>
    <label class="cert-check"><input type="checkbox" name="certDeclared" ${c?.hasDocument?'checked':''} ${required?'required':''}> Declaro que esta titulación es real, vigente y me habilita para ejercer.</label>`;
};
function editProForm(p={},services=[],cred=null) {
  const offer=services.find(o=>o.id===p.offer);
  const mode=p.mode || 'local';
  return proForm('publish',`<h2>Tus datos</h2>${proWho(p)}
    <label>Modalidad<select class="field" name="mode">${Object.entries(modeNames).map(([k,label])=>`<option value="${k}" ${mode===k?'selected':''}>${label}</option>`).join('')}</select></label>${proArea(p,mode)}
    <h2>A quién ayudas</h2><p class="muted">Con esto te encontrarán los clientes que buscan a alguien como tú.</p>${Mercado.fields(p.info||{})}
    <h2>Certificación</h2>${proCert(cred,!cred?.hasDocument)}
    <h2>Tu anuncio</h2>${proAd(p,offer,Mercado.videoFields(p.info?.videos))}`,p.visible?'Guardar cambios':'Publicar anuncio');
}
/* Alta de entrenador: cuatro pasos sobre el mismo formulario de publicar */
const ALTA_KEY = 'forja-alta', ALTA_STEPS = ['Quién eres','Cómo trabajas','A quién ayudas','Certificación','Tu anuncio'];
const altaModes = { local:'En persona, en tu zona', online:'A distancia, sin límite de ciudad', both:'En persona y a distancia' };
const altaCard = () => `<section class="alta-card"><div><h2>¿Eres entrenador?</h2>
  <p>Publica tu perfil acreditado y gestiona clientes, visitas, ingresos, rutinas, dietas y calendario desde tu panel.</p></div>
  <button type="button" class="btn ghost" data-pro="alta">Quiero ser entrenador ${uiIcon('chevron')}</button></section>`;
function altaDraft() { try { return JSON.parse(localStorage.getItem(ALTA_KEY)) || {}; } catch { return {}; } }
function altaForm(d) {
  const mode=altaModes[d.mode] ? d.mode : 'local';
  const offer={cents:Number(d.price)>0?Math.round(d.price*100):0,title:d.unit};
  return `<form data-task="publish" class="alta" novalidate>
    <div class="alta-top"><p id="altaStep" role="status"></p><div class="alta-bar" aria-hidden="true">${ALTA_STEPS.map(()=>'<i></i>').join('')}</div></div>
    <fieldset><legend>Quién eres</legend><p class="muted">Es lo primero que verán tus clientes. Una foto en la que se te vea bien da confianza.</p>${proWho(d)}</fieldset>
    <fieldset hidden><legend>Cómo trabajas</legend><div class="alta-modes" role="radiogroup" aria-label="Modalidad">
      ${Object.entries(altaModes).map(([k,t])=>`<label><input type="radio" name="mode" value="${k}" ${mode===k?'checked':''}><span><b>${modeNames[k]}</b><small>${t}</small></span></label>`).join('')}</div>${proArea({location:d.location},mode)}</fieldset>
    <fieldset hidden><legend>A quién ayudas</legend><p class="muted">Con esto te encontrarán los clientes que buscan a alguien como tú.</p>${Mercado.fields(d.info)}</fieldset>
    <fieldset hidden><legend>Certificación</legend>${proCert({title:d.certTitle,issuer:d.certIssuer},true)}</fieldset>
    <fieldset hidden><legend>Tu anuncio</legend>${proAd({bio:d.bio},offer.cents?offer:{title:d.unit,cents:0})}</fieldset>
    <div class="alta-nav"><button type="button" class="btn ghost" data-pro="altaBack" hidden>Atrás</button><button type="submit" class="btn">Siguiente</button></div></form>`;
}
const altaSteps = form => [...form.children].filter(el=>el.matches('fieldset')); // los de dentro son preguntas, no pasos
function altaShow(form,step) {
  form.dataset.step=step;
  altaSteps(form).forEach((el,i)=>el.hidden=i!==step);
  form.querySelectorAll('.alta-bar i').forEach((el,i)=>el.classList.toggle('on',i<=step));
  form.querySelector('#altaStep').textContent=`Paso ${step+1} de ${ALTA_STEPS.length}`;
  form.querySelector('[data-pro=altaBack]').hidden=!step;
  form.querySelector('[type=submit]').textContent=step===ALTA_STEPS.length-1?'Publicar anuncio':'Siguiente';
  $('#view').scrollTop=0;
}
function altaSave(form) {
  const v=Object.fromEntries(new FormData(form)), keep={};
  for (const k of ['name','specialty','mode','location','certTitle','certIssuer','bio','price','unit']) keep[k]=v[k];
  const f=new FormData(form);
  keep.info={...Object.fromEntries(['goals','specs','avail','langs'].map(k=>[k,f.getAll(k)])),years:v.years,method:v.method,clients:v.clients};
  try { localStorage.setItem(ALTA_KEY,JSON.stringify(keep)); } catch {}
}
/* true cuando ya se puede publicar; si no, avisa o pasa al siguiente paso */
function altaNext(form) {
  const step=+form.dataset.step, f=form.elements;
  for (const el of altaSteps(form)[step].querySelectorAll('input,textarea,select')) {
    if (el.matches('[type=file],[type=radio]')) continue;
    if (el.name==='location') el.required=f.mode.value!=='online';
    if (el.matches('[type=text],textarea,input:not([type])')) el.setCustomValidity(el.required&&!el.value.trim()?'Completa este campo.':'');
    if (!el.reportValidity()) return false;
  }
  if (step===2) { try { Mercado.read(form); } catch(err) { toast(err.message); return false; } }
  if (step===ALTA_STEPS.length-1) return true;
  altaShow(form,step+1);
  altaSteps(form)[step+1].querySelector('legend').scrollIntoView({block:'nearest'});
  return false;
}
function reviewSection({reviews,canReview,own,profile}) {
  const mine=reviews.find(r=>r.mine);
  const editor=canReview ? `<details><summary>${mine?'Editar mi reseña':'Escribir una reseña'}</summary>
    ${proForm('review',`<label>Puntuación<select class="field" name="rating" required><option value="">Elige una puntuación</option>
    ${[5,4,3,2,1].map(n=>`<option value="${n}" ${mine?.rating===n?'selected':''}>${n} de 5</option>`).join('')}</select></label>`+
    proField('Tu experiencia','body',600,mine?.body,true),'Publicar reseña')}</details>` : '';
  if (!reviews.length && !canReview) return '';
  const first=esc(profile.name.trim().split(/\s+/)[0]);
  const rows=list=>list.length?`<div class="pro-rows">${list.map(r=>`<article><div class="pro-line">${stars(r.rating)}<small>${r.mine?'Tu reseña':'Cliente'} · ${new Date(r.created).toLocaleDateString('es')}</small></div><p class="pro-copy">${esc(r.body)}</p>
    ${r.answer?`<div class="mk-answer"><b>${own?'Tu respuesta':'Respuesta de '+first}</b><p class="pro-copy">${esc(r.answer)}</p></div>`:''}
    ${own?`<span class="mk-acts">${proButton(r.answer?'Editar respuesta':'Responder','reply',String(r.id))}<a href="mailto:soporte@harderflame.com?subject=Revisar%20rese%C3%B1a%20${Number(r.id)}%20de%20${encodeURIComponent(profile.id)}">Pedir revisión</a></span>`:''}</article>`).join('')}</div>`:'';
  const stars=n=>`<span class="pro-stars" role="img" aria-label="${n} de 5"><i style="width:${n*20}%"></i></span>`;
  const mean=reviews.length?reviews.reduce((sum,r)=>sum+r.rating,0)/reviews.length:0;
  return `<h2>Reseñas</h2>${reviews.length?`<div class="pro-mean"><b>${mean.toFixed(1).replace('.',',')}</b><span>${stars(mean.toFixed(1))}<small>${reviews.length} ${reviews.length===1?'reseña':'reseñas'}</small></span></div>`:'<p class="muted">Aún no hay reseñas.</p>'}
    ${editor}${mine?proButton('Eliminar mi reseña','deleteReview'):''}
    ${rows(reviews.slice(0,5))}${reviews.length>5?`<details><summary>Ver las ${reviews.length} reseñas</summary>${rows(reviews.slice(5))}</details>`:''}`;
}
function professionalPage(data) {
  const {profile:p,own,posts,reviews}=data;
  const ad=data.services.find(o=>o.id===p.offer);
  const services=data.services.filter(o=>o!==ad && (own || !o.mode || p.mode==='both' || o.mode===p.mode));
  services.sort((a,b)=>Number(b.mode===V.serviceMode)-Number(a.mode===V.serviceMode) || a.cents-b.cents);
  const mean=reviews.length?reviews.reduce((sum,r)=>sum+r.rating,0)/reviews.length:0;
  const ownNotice = !own ? '' : !p.visible ? '<p>Perfil oculto. Edita y publica para volver a aparecer.</p>'
    : p.certStatus==='pending' ? '<p class="cert-status s-pending">Tu anuncio aún no es visible. Saldrá en cuanto verifiquemos tu certificado.</p>'
    : p.certStatus==='rejected' ? '<p class="cert-status s-rejected">Tu anuncio está oculto. Sube un certificado nuevo en Editar anuncio.</p>'
    : p.certStatus!=='verified' ? '<p class="cert-status s-pending">Sube tu certificado en Editar anuncio para aparecer en el directorio.</p>' : '';
  const buy=own ? `${proButton('Mi panel','dashboard','',true)}<div class="pro-own">${proButton('Editar anuncio','editPro',p.id)}${p.visible?proButton('Ocultar anuncio','hide'):''}</div>${ownNotice}${Mercado.missing(p)}`
    : (ad?proButton('Solicitar '+ad.title.toLowerCase(),'request',ad.id,true):'')+`<button type="button" class="talk" data-pro="contact" data-key=""><svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12Z"/></svg>Escribir a ${esc(p.name.trim().split(/\s+/)[0])}</button>`;
  const legal = p.certStatus==='verified'
    ? `<span class="cert-badge ok">Titulación verificada${p.certTitle?' · '+esc(p.certTitle):''}</span>`
    : p.certStatus==='pending' ? '<span class="cert-badge">Titulación en revisión</span>'
    : p.certStatus==='rejected' ? (own?'<span class="cert-badge bad">Revisa tu certificado en Editar anuncio</span>':'Credenciales sin verificar.')
    : 'Credenciales sin verificar.';
  return `<div class="pro-profile"><div class="pro-id">
    <div class="pro-head">${portrait(p)}<div><h2>${esc(p.name)}</h2><p>${esc(p.specialty)}</p>
    <ul class="pro-facts"><li>${modeNames[p.mode]}</li>${p.mode==='online'?'':`<li>${esc(p.location)}</li>`}${reviews.length?`<li>${ratingText(mean,reviews.length)}</li>`:''}</ul></div>${own?'':`<button type="button" class="mk-fav" data-pro="fav" aria-pressed="${!!p.fav}" aria-label="${p.fav?'Quitar de favoritos':'Guardar en favoritos'}">${Mercado.heart}</button>`}</div></div>
    <aside class="pro-buy">${ad?`<strong class="ad-price">${priceText(ad.cents)} <small>por ${esc(ad.title.toLowerCase())}</small></strong>`:''}
    ${buy}<small class="pro-legal">Perfil publicado por el entrenador. ${legal}</small></aside>
    <div class="pro-body">
    ${p.gallery?.length?`<div class="ad-gallery" tabindex="0" role="region" aria-label="Fotos del anuncio">${p.gallery.map((src,i)=>`<figure><button type="button" data-pro="photo" data-key="${i}" aria-label="Ver en grande la foto ${i+1}"><img src="${esc(src)}" alt="Trabajo de ${esc(p.name)}, foto ${i+1}"></button><figcaption>${i+1} / ${p.gallery.length}</figcaption></figure>`).join('')}</div>`:''}
    <h2>Sobre ${own?'ti':esc(p.name)}</h2><p class="pro-copy">${esc(p.bio)}</p>
    ${Mercado.facts(p.info)}
    ${Mercado.titles(p,data.titles,own)}
    ${Mercado.videos(p.info?.videos)}
    ${own||services.length||!ad?'<h2>'+(ad?'Otros servicios':'Servicios')+'</h2>':''}
    ${own ? '<details><summary>Añadir servicio</summary>'+serviceForm(p)+'</details>':''}
    ${services.length?`<div class="pro-rows">${services.map(o=>`<article><div class="pro-line"><b>${esc(o.title)}</b><strong>${priceText(o.cents)}${o.unidad?' <small>por '+esc(o.unidad.toLowerCase())+'</small>':''}</strong></div>
      <small>${[modeNames[o.mode||p.mode],o.duracion,o.disponibilidad,o.libres==null?'':o.libres===0?'Sin plazas':o.libres===1?'Queda 1 plaza':'Quedan '+o.libres+' plazas'].filter(Boolean).map(esc).join(' · ')}${o.pausado?' · <b>En pausa: nadie lo ve</b>':''}</small>
      <p class="pro-copy">${esc(o.details)}</p>${o.incluye?`<p class="pro-copy"><b>Incluye:</b> ${esc(o.incluye)}</p>`:''}${o.condiciones?`<p class="pro-copy"><b>Condiciones:</b> ${esc(o.condiciones)}</p>`:''}
      ${own?`<details><summary>Editar</summary>${serviceForm(p,o)}</details>${proButton(o.pausado?'Activar':'Pausar',o.pausado?'resumeOffer':'pauseOffer',o.id)}${proButton('Retirar','removeOffer',o.id)}`
        :o.libres===0?'':proButton('Solicitar servicio','request',o.id)}</article>`).join('')}</div>`:(ad?'':'<p class="muted">Sin servicios publicados.</p>')}
    ${reviewSection(data)}
    ${own||posts.length?'<h2>Publicaciones</h2>':''}
    ${own ? '<details><summary>Escribir publicación</summary>'+proForm('post',proField('Texto','body',1200,'',true),'Publicar')+'</details>':''}
    ${posts.length?`<div class="pro-rows">${posts.map(post=>`<article><small>${new Date(post.created).toLocaleDateString('es')}</small><p class="pro-copy">${esc(post.body)}</p>
    ${own?proButton('Eliminar','removePost',post.id):''}</article>`).join('')}</div>`:(own?'<p class="muted">Sin publicaciones.</p>':'')}
    ${own?'':reportLink(p.id)}</div></div>`;
}
function reportLink(id) {
  return `<a href="mailto:soporte@harderflame.com?subject=Revisar%20${encodeURIComponent(id)}">Informar de un problema</a>`;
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
    <ul>${r.items.map((i,k)=>`<li><span>${esc(i.name)}</span><small>${num(i.sets)} series${i.reps?' × '+esc(i.reps):''}${i.rest?' · '+restTxt(num(i.rest)):''}${i.ss?' · Superserie '+ssLetter(r.items,k):''}</small>${i.note?`<em>${esc(i.note)}</em>`:''}</li>`).join('')}</ul>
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
    const finish = data.pro && m.status==='accepted' && !m.done ? proButton('Marcar como finalizado','finish',m.id) : '';
    const content = m.status ? `<b>${esc(m.title)} · ${priceText(m.cents)}</b><p>${esc(m.details)}</p>${m.incluye?`<p>Incluye: ${esc(m.incluye)}</p>`:''}${m.condiciones?`<p>Condiciones: ${esc(m.condiciones)}</p>`:''}<b>Solicitud · ${m.done?'Finalizada':states[m.status]}</b>
      <p>${m.online?'Pagado con tarjeta. Las devoluciones se piden en Mensajes, en «Mis pagos».':'Pago directo con el entrenador. Harder Flame no realiza cargos.'}</p>${buttons}${finish}` : m.kind==='routine' ? routineCard(m,data) : m.kind==='nutrition' ? nutritionCard(m,data) : esc(m.body);
    const time=new Date(m.created).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'});
    return `${sep}<article class="bubble ${mine?'mine':''}">${content}<small>${time}${mine?' ✓':''}</small></article>`;
  }).join('') || '<p class="muted">Escribe tu primer mensaje.</p>';
}
function chatBar(pro) {
  return `<form data-task="send" class="chat-bar">${pro?`<button type="button" class="chat-plus" data-pro="plus" aria-label="Adjuntar" aria-expanded="false">${uiIcon('add')}</button>`:''}
    <input class="field" name="body" maxlength="1200" aria-label="Mensaje" placeholder="Mensaje" autocomplete="off" required>
    <button type="submit" class="chat-send" aria-label="Enviar">${uiIcon('send')}</button></form>`;
}
function plusMenu() {
  const routines=(S.routines||[]).filter(r=>r.items?.length);
  return `<div class="chat-menu" id="chatMenu" hidden>
    <b>Adjuntar</b>
    <div class="chat-menu-list"><details><summary>Rutina</summary>${routines.map(r=>`<button type="button" class="btn ghost sm" data-pro="sendRoutine" data-key="${esc(r.id)}">${esc(r.name)}</button>`).join('')||'<p class="muted">Aún no tienes rutinas. Créalas en la pestaña Entreno.</p>'}</details>
    <button type="button" class="btn ghost sm" data-pro="menuBuilder">Menú con recetas</button>
    <button type="button" class="btn ghost sm" data-pro="nutrition">Plan escrito</button></div></div>${nutritionForm()}`;
}
// ---- Cobro online con Stripe Connect. Con los pagos apagados el servidor responde activo:false y no se ve nada. ----
async function stripeApi(action,fields={}) {
  const r=await accountFetch('/stripe',{method:'POST',headers:{Authorization:'Bearer '+acct.token,'Content-Type':'application/json'},body:JSON.stringify({action,...fields})});
  const d=await r.json().catch(()=>({}));
  if (!r.ok) throw Error(d.error || 'Vuelve a intentarlo.');
  return d;
}
const loadConnect=()=>new Promise((ok,ko)=>{
  if (window.StripeConnect?.init) return ok();
  window.StripeConnect={onLoad:ok};
  const el=document.createElement('script');
  el.src='https://connect-js.stripe.com/v1.0/connect.js';
  el.onerror=()=>{ delete window.StripeConnect; el.remove(); ko(Error('No se ha podido cargar Stripe. Revisa la conexión.')); };
  document.head.append(el);
});
const cuentaTexto={iniciada:'Sin terminar',verificando:'En revisión',falta_informacion:'Stripe necesita más datos',habilitada:'Lista para cobrar',restringida:'Restringida',deshabilitada:'Desactivada'};
const cobroTexto={pagado:'Pagado',activo:'Activo',cancelacion_solicitada:'Devolución pedida',reembolso_parcial:'Devuelto en parte',reembolsado:'Devuelto',disputa:'En disputa',finalizado:'Finalizado'};
const fechaCobro=c=>new Date(c.creado).toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'});
const adminBoton='<button type="button" class="btn ghost" data-pro="adminCobros">Administrar cobros</button>';
// Lo que ha pagado el cliente, con la petición de devolución.
async function comprasBox(body) {
  let d;
  try { d=await stripeApi('estado'); } catch { return; }
  if (!d.activo || !body.isConnected || (!d.compras.length && !d.admin)) return;
  const box=document.createElement('section');
  box.className='w-card'; box.style.margin='16px 0';
  box.innerHTML='<h2>Mis pagos</h2>'+(d.compras.map(c=>{
    const puede=!c.disputada && ['pagado','activo','reembolso_parcial','finalizado'].includes(c.estado);
    return `<div class="w-line"><span><b>${esc(c.concepto)}</b><small>${esc(c.entrenador||'Entrenador')} · ${fechaCobro(c)} · ${priceText(c.precio)}</small>${c.rechazo?`<small>Devolución rechazada: ${esc(c.rechazo)}. Si no estás de acuerdo, escribe a <a href="mailto:soporte@harderflame.com">soporte@harderflame.com</a>.</small>`:''}</span><em>${esc(cobroTexto[c.estado]||c.estado)}</em></div>
      ${puede && !c.rechazo?`<div class="w-acts"><button type="button" class="btn ghost sm" data-devolver="${esc(c.id)}">Pedir devolución</button></div>`:''}`;
  }).join('') || '<p class="muted">Aún no has pagado nada.</p>')+(d.admin?adminBoton:'');
  body.append(box);
  box.onclick=async e=>{
    const b=e.target.closest('button[data-devolver]');
    if (!b) return;
    e.stopPropagation();
    const motivo=await textForja('Pedir devolución','El entrenador verá tu petición. El motivo es opcional.',{accept:'Pedir devolución',label:'Motivo',optional:true,max:300});
    if (motivo===null) return;
    b.disabled=true;
    try { await stripeApi('pedir_devolucion',{contratacion:b.dataset.devolver,motivo}); toast('Petición enviada'); box.remove(); comprasBox(body); }
    catch(err) { toast(err.message); b.disabled=false; }
  };
}
// Administración: solo responde a las cuentas autorizadas en el servidor.
const accionTexto={pago_fallido:'Pago rechazado',ingreso_fallido:'Ingreso al banco fallido',ingreso_ok:'Ingreso recuperado',importe_distinto:'Importe distinto',disputa_sin_pago:'Disputa sin pago',reembolso:'Devolución hecha',disputa_repasada:'Disputa repasada',movimiento_rechazado:'Stripe rechazó un movimiento',devolucion_pedida:'Devolución pedida',devolucion_rechazada:'Devolución rechazada'};
const disputaTexto={needs_response:'Responder en Stripe',under_review:'En revisión',won:'Ganada',lost:'Perdida',warning_needs_response:'Consulta: responder',warning_under_review:'Consulta en revisión',warning_closed:'Consulta cerrada'};
async function adminPanel(body) {
  const d=await stripeApi('admin'), hora=t=>new Date(t).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'});
  const lista=(titulo,filas,vacio)=>`<section class="w-card"><h2>${titulo}</h2>${filas.join('') || `<p class="muted">${vacio}</p>`}</section>`;
  const linea=(titulo,detalle,estado,botones='')=>`<div class="w-line"><span><b>${esc(titulo)}</b><small>${esc(detalle)}</small></span><em>${esc(estado)}</em></div>${botones?`<div class="w-acts">${botones}</div>`:''}`;
  body.innerHTML=`<section class="w-card"><h2>Resumen</h2>${linea('Cobrado',d.totales.pagos+' pagos',priceText(d.totales.cobrado))}${linea('Devuelto','',priceText(d.totales.devuelto))}${linea('Comisiones','Antes de costes de Stripe, sin contar lo devuelto',priceText(d.totales.comisiones))}</section>`
    +lista('Disputas',d.disputas.map(x=>linea(priceText(x.importe),hora(x.creado)+(x.falta?' · falta reponer su parte al entrenador':''),disputaTexto[x.estado]||x.estado,`<button type="button" class="btn ghost sm" data-admin="repasar" data-id="${esc(x.proveedor_id)}">Actualizar</button>`)),'Ninguna.')
    +lista('Pagos',d.contrataciones.map(c=>linea(c.concepto,`${c.entrenador||'Entrenador borrado'} · ${hora(c.creado)} · ${priceText(c.precio)} · comisión ${priceText(c.comision)}${c.devuelto?' · devuelto '+priceText(c.devuelto):''}${c.motivo?' · motivo: '+c.motivo:''}${c.rechazo?' · rechazada: '+c.rechazo:''}`,cobroTexto[c.estado]||c.estado,
      !c.disputada && c.devuelto<c.precio?`<button type="button" class="btn ghost sm" data-admin="reembolsar" data-id="${esc(c.id)}" data-max="${c.precio-c.devuelto}">Devolver dinero</button>`:'')),'Todavía no hay pagos.')
    +lista('Cuentas sin terminar',d.cuentas.map(k=>linea(k.entrenador,hora(k.actualizado),cuentaTexto[k.estado]||k.estado)),'Ninguna.')
    +(d.atascados.length?lista('Avisos de Stripe sin procesar',d.atascados.map(x=>linea(x.tipo,x.evento,hora(x.recibido))),''):'')
    +lista('Registro',d.registro.map(x=>linea(accionTexto[x.accion]||x.accion,(x.detalle?x.detalle+' · ':'')+x.objeto,hora(x.creado))),'Vacío.');
  body.onclick=async e=>{
    const b=e.target.closest('button[data-admin]');
    if (!b) return;
    e.stopPropagation();
    const op=b.dataset.admin, max=+b.dataset.max;
    let extra={disputa:b.dataset.id};
    if (op==='reembolsar') {
      const v=await textForja('Devolver dinero','Euros que se devuelven al cliente. Se recupera la parte del entrenador y no se puede deshacer.',{value:(max/100).toFixed(2).replace('.',','),accept:'Devolver',label:'Importe en euros',error:'Escribe el importe.'});
      if (v===null) return;
      const importe=Math.round(Number(v.replace(',','.'))*100);
      if (!(importe>0 && importe<=max)) return toast('Escribe un importe hasta '+priceText(max)+'.');
      extra={contratacion:b.dataset.id,importe};
    }
    b.disabled=true;
    try { await stripeApi('admin',{op,...extra}); toast('Hecho'); await adminPanel(body); }
    catch(err) { toast(err.message); b.disabled=false; }
  };
}
async function cobrosBox(body) {
  let d;
  try { d=await stripeApi('estado'); } catch { return; }
  if (!d.activo || !d.entrenador || !body.isConnected) return;
  const box=document.createElement('section');
  box.className='w-card'; box.style.margin='16px 0';
  box.innerHTML=`<h2>Cobrar online</h2><p class="muted" role="status">${esc(cuentaTexto[d.cuenta] || 'Sin activar')}</p>`
    +(d.ingresoFallido?'<p class="muted" role="alert"><b>Tu banco ha rechazado un ingreso.</b> Revisa tu cuenta bancaria en Stripe.</p>':'')
    +(d.debe?`<p class="muted">Pendiente por costes de disputas: ${priceText(d.debe)}. Se descuenta de tus próximos cobros.</p>`:'')
    +(d.cuenta==='habilitada'?'':'<button type="button" class="btn" data-cobro="alta">'+(d.cuenta?'Completar mis datos':'Activar cobros')+'</button>')
    +'<div data-cobro="stripe"></div>'
    +d.cobros.map(c=>{
      const pide=c.estado==='cancelacion_solicitada';
      return `<div class="w-line"><span><b>${esc(c.concepto)}</b><small>${fechaCobro(c)} · ${priceText(c.precio)}${['disputa','reembolsado','reembolso_parcial'].includes(c.estado)?'':` · recibes ${priceText(c.precio-c.comision-c.descuento)}${c.descuento?' (menos '+priceText(c.descuento)+' de disputas)':''}`}</small>
        ${pide?`<small>${c.motivo?'Motivo: '+esc(c.motivo):'Sin motivo'}${Date.now()-c.creado<14*864e5?'. Está en sus 14 días de desistimiento: solo puedes negarte por lo ya prestado.':''}</small>`:''}</span><em>${esc(cobroTexto[c.estado]||c.estado)}</em></div>
        ${!c.disputada && (pide || ['pagado','activo','reembolso_parcial'].includes(c.estado))?`<div class="w-acts"><button type="button" class="btn ghost sm" data-cobro="reembolsar" data-id="${esc(c.id)}">Devolver el dinero</button>${pide?`<button type="button" class="btn ghost sm" data-cobro="rechazar" data-id="${esc(c.id)}">Rechazar</button>`:''}</div>`:''}`;
    }).join('')
    +(d.admin?adminBoton:'');
  body.prepend(box);
  box.onclick=async e=>{
    const b=e.target.closest('button[data-cobro]');
    if (!b) return;
    e.stopPropagation();
    b.disabled=true;
    try {
      if (b.dataset.cobro==='reembolsar') {
        if (await confirmForja('Devolver el dinero','Se devuelve al cliente todo lo que queda por devolver y se descuenta de tu saldo.',{accept:'Devolver',danger:true})) {
          await stripeApi('reembolsar',{contratacion:b.dataset.id}); toast('Devolución solicitada');
        } else b.disabled=false;
        return;
      }
      if (b.dataset.cobro==='rechazar') {
        const motivo=await textForja('Rechazar la devolución','Explica el motivo. Lo verá el cliente, que podrá reclamar a soporte.',{accept:'Rechazar',label:'Motivo',error:'Escribe el motivo.',max:300});
        if (motivo) { await stripeApi('rechazar_devolucion',{contratacion:b.dataset.id,motivo}); toast('Respuesta enviada'); box.remove(); cobrosBox(body); }
        else b.disabled=false;
        return;
      }
      await loadConnect();
      const css=getComputedStyle(document.documentElement), v=n=>css.getPropertyValue(n).trim();
      let primera=await stripeApi('alta');
      const connect=window.StripeConnect.init({publishableKey:primera.clave,locale:'es-ES',
        fetchClientSecret:async()=>{ const x=primera || await stripeApi('alta'); primera=null; return x.secreto; },
        appearance:{variables:{colorPrimary:v('--acc'),colorBackground:v('--card'),colorText:v('--txt'),colorSecondaryText:v('--mut'),colorBorder:v('--line'),colorDanger:v('--bad'),borderRadius:'12px',fontFamily:getComputedStyle(document.body).fontFamily}}});
      const alta=connect.create('account-onboarding');
      alta.setOnExit(async()=>{ try { await stripeApi('actualizar'); box.remove(); cobrosBox(body); } catch(err) { toast(err.message); } });
      box.querySelector('[data-cobro="stripe"]').replaceChildren(connect.create('notification-banner'),alta);
      b.hidden=true;
    } catch(err) { toast(err.message); b.disabled=false; }
  };
}
if (/[?&]pago=(ok|cancelado)/.test(location.search)) {
  const ok=location.search.includes('pago=ok');
  history.replaceState(null,'',location.pathname);
  addEventListener('load',()=>toast(ok?'Pago enviado. Aparecerá en el chat en cuanto Stripe lo confirme.':'Pago cancelado.'));
}
let chatTimer;
async function mountTrainers() {
  clearTimeout(chatTimer);
  const root = $('#trainers');
  if (!root) return;
  if (!acct) {
    root.onclick=e=>{
      const button=e.target.closest('[data-pro="find"],[data-pro="alta"]');
      if (!button) return;
      const alta=button.dataset.pro==='alta';
      try { sessionStorage[alta?'setItem':'removeItem']('forja-quiero-alta','1'); } catch {}
      openWelcome(alta?'Inicia sesión y seguimos con tu alta de entrenador.':'Inicia sesión para ver los perfiles.');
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
    if (JSON.stringify(data?.messages)!==JSON.stringify(updated.messages)) { box.innerHTML = bubbles(updated); if (data?.messages.length && updated.messages.at(-1)?.id!==data.messages.at(-1)?.id) Motion.bubble(box.lastElementChild); }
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
  let zone, photo, photoJob;
  let gallery=[], certDoc='';
  function renderCert() {
    const box=$('#certPreview');
    if (!box) return;
    box.innerHTML=certDoc?`<div class="cert-preview"><img src="${esc(certDoc)}" alt="Vista previa del certificado"><button type="button" class="btn ghost sm" data-pro="dropCert">Quitar</button></div>`:'';
    if ($('#certPick')) $('#certPick').hidden=!!certDoc;
  }
  function renderGallery() {
    $('#adPreview').innerHTML=adPreview(gallery);
    $('#adFiles').parentElement.hidden=gallery.length>=4;
    askRights();
    $('#adRights input').checked=false;
  }
  function askRights() {
    const need=!!gallery.length || [...root.querySelectorAll('[name=vurl]')].some(el=>el.value.trim());
    $('#adRights').hidden=!need;
    $('#adRights input').required=need;
  }
  root.onchange = async e => {
    if (e.target.id==='certFile') {
      const input=e.target, file=input.files[0];
      input.value='';
      if (!file) return;
      const status=$('#certStatus'), submit=input.form.querySelector('[type=submit]');
      input.disabled=submit.disabled=true;
      status.textContent='Preparando documento…';
      try {
        const src=await adPhoto(file);
        if (!active()) return;
        certDoc=src;
        renderCert();
        status.textContent='';
      } catch {
        status.textContent='No se pudo leer la imagen. Prueba con JPG o PNG.';
      } finally { input.disabled=submit.disabled=false; }
      return;
    }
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
    root.innerHTML = '<div role="alert"></div><div id="proBody"><div class="skel" role="status" aria-label="Cargando"><i></i><i></i><i></i></div></div>';
    const body = root.querySelector('#proBody');
    if (view.p==='thread') {
      body.innerHTML = '<div class="chat-wrap"><div id="citaStrip" class="w-strip" hidden></div><div id="bubbles" role="log"></div><div id="chatDock"></div></div>';
      await refresh(true);
      root.querySelector('#chatDock').innerHTML=(data.pro?plusMenu():'')+chatBar(data.pro);
      $('#title').textContent = data.name;
      Citas.thread();
      if (!data.pro && data.shared) shareActivity(true).catch(()=>{});
      const moreBtn = $('#chatMoreBtn');
      if (moreBtn) moreBtn.onclick = () => {
        const canReview = !data.pro && data.messages.some(m=>m.status==='accepted');
        const opts = `<div class="chat-opts">
          ${canReview?`<button type="button" class="chat-opt" data-d="review">${uiIcon('star')}Ver perfil y dejar una reseña</button>`:''}
          ${!data.pro?`<label class="card share-act"><input type="checkbox" id="shareAct"${data.shared?' checked':''}>
            <span><b>Compartir mi actividad</b><small class="muted">Tu entrenador verá solo qué días has entrenado, no tus ejercicios ni pesos. Puedes dejar de compartir cuando quieras.</small></span></label>`:''}
          <a class="chat-opt" href="mailto:soporte@harderflame.com?subject=Revisar%20${encodeURIComponent(id)}">${uiIcon('info')}Informar de un problema</a>
          <button type="button" class="chat-opt bad" data-d="block">${uiIcon('ban')}Bloquear</button>
        </div>`;
        const el = Panel.openDialog('Opciones del chat', opts, null, async (d, _k, _b, dlg) => {
          if (d==='review') { dlg.close(); go('professional',{id:data.trainer}); }
          if (d==='block') {
            dlg.close();
            if (!await confirmForja('Bloquear','Se cerrará esta conversación y no podréis volver a escribiros.',{danger:true})) return;
            try { await api('block',{id}); go('trainers'); } catch(err) { showError(err); }
          }
        });
        const cb = el.querySelector('#shareAct');
        if (cb) cb.onchange = async () => {
          cb.disabled=true;
          try { await shareActivity(cb.checked); data.shared=cb.checked; }
          catch(err) { cb.checked=!cb.checked; showError(err); }
          cb.disabled=false;
        };
      };
      chatTimer=setTimeout(poll,7000);
    } else if (view.p==='trainers' || view.p==='messages') {
      data = await api('directory');
      if (view.p==='messages') { body.innerHTML=Citas.homeCard()+inboxList(data); comprasBox(body); }
      else await Mercado.mount(body,{api,view,alive:active},data);
      $('#view').scrollTop = view.scroll || 0;
    } else if (view.p==='adminCobros') {
      await adminPanel(body);
    } else if (Object.hasOwn(Panel.VIEWS,view.p)) {
      try { await Panel.mount(body, api); } catch (e) { if (body.querySelector('.skel')) body.innerHTML = ''; throw e; }
    } else if (view.p==='alta') {
      const {mine}=await api('directory'); // con anuncio ya creado no se empieza de cero
      if (mine) { V={p:'professional',tab:view.tab,root:view.root,id:mine}; return render(); }
      zone=null; gallery=[]; certDoc=''; photo='';
      body.innerHTML=altaForm(altaDraft());
      altaShow(body.querySelector('form'),0);
    } else {
      data = id ? await api('profile') : {};
      zone=data.profile?.lat!=null ? {lat:data.profile.lat,lng:data.profile.lng} : null;
      gallery=data.profile?.gallery||[];
      certDoc='';
      photo=data.profile?.photo || '';
      body.innerHTML = view.p==='editPro' ? editProForm(data.profile,data.services,data.credential) : professionalPage(data);
      if (view.p==='professional' && data.own) cobrosBox(body);
      if (view.welcome) {
        body.insertAdjacentHTML('afterbegin',`<section class="alta-ok" role="status"><h2>Certificado en revisión</h2><p>Tu anuncio no saldrá en el directorio hasta que verifiquemos tu titulación. Mientras tanto puedes preparar rutinas, dietas y calendario desde tu panel. Para volver a tus entrenamientos, cambia a modo atleta desde Perfil.</p><button type="button" class="btn wide" data-pro="dashboard">Abrir mi panel</button></section>`);
        view.welcome=false;
      }
    }
    if (Motion.pending && active()) Motion.enter(body);
  }
  async function run(fn) {
    if (busy || !active()) return;
    busy=true;
    root.querySelector('[role=alert]').textContent='';
    try { await fn(); } catch(err) { showError(err); } finally { busy=false; }
  }
  root.oninput = e => {
    if (e.target.name==='vurl') askRights();
    const alta=e.target.closest('form.alta');
    if (alta) { e.target.setCustomValidity?.(''); altaSave(alta); }
  };
  root.onsubmit = e => {
    e.preventDefault();
    const form=e.target, action=form.dataset.task;
    if (form.matches('.alta')) {
      if (+form.dataset.step===3 && !certDoc) {
        const status=$('#certStatus');
        if (status) status.textContent='Sube una imagen de tu certificado o titulación para continuar.';
        return;
      }
      if (!altaNext(form)) return;
    }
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
        const cTitle=(values.certTitle||'').trim(), cIssuer=(values.certIssuer||'').trim();
        if (cTitle || certDoc || !data?.credential?.hasDocument) {
          values.credential={title:cTitle,issuer:cIssuer,document:certDoc||undefined,declared:!!form.elements.certDeclared?.checked};
        }
        delete values.certTitle; delete values.certIssuer; delete values.certDeclared;
        values.info=Mercado.read(form);
        for (const k of ['goals','specs','avail','langs','years','method','clients','vurl','vtitle']) delete values[k];
        values.photo=photo;
        if (zone) Object.assign(values,zone);
      }
      if (action==='review') values.rating=Number(values.rating);
      if (action==='offer') { values.cents=Math.round(Number(values.price)*100); values.places=values.places?Number(values.places):null; }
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
    run(async()=>{
      if (action==='fav') {
        const on=!data.profile.fav;
        await api('fav',{on});
        data.profile.fav=on;
        button.setAttribute('aria-pressed',String(on));
        button.setAttribute('aria-label',on?'Quitar de favoritos':'Guardar en favoritos');
        toast(on?'Guardado en favoritos':'Quitado de favoritos');
        return;
      }
      if (action==='photo') return Mercado.viewer(data.profile.gallery,Number(key),data.profile.name);
      const saved=async(task,fields,text)=>{ await api(task,fields); toast(text); const top=$('#view').scrollTop; load().then(()=>{ $('#view').scrollTop=top; }).catch(showError); };
      if (action==='title') return Mercado.titleDialog(data.titles.find(t=>t.id===key),v=>saved('title',v,v.document?'Enviada para comprobar':'Titulación guardada'));
      if (action==='reply') { const r=data.reviews.find(x=>String(x.id)===key); return r && Mercado.replyDialog(r,body=>saved('replyReview',{review:r.id,body},body?'Respuesta publicada':'Respuesta quitada')); }
      if (action==='dropCert') {
        certDoc='';
        renderCert();
        $('#certStatus').textContent='';
        return;
      }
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
        const items=r.items.map(i=>{const e=ex(i.exId); return {exId:i.exId,name:e.name,muscle:e.muscle||'',sets:Number(i.sets)||1,...(i.ss?{ss:String(i.ss)}:{}),...(i.reps?{reps:String(i.reps).slice(0,20)}:{}),...(num(i.rest)>0?{rest:Math.min(900,Math.round(num(i.rest)))}:{}),...(i.note?{note:String(i.note).slice(0,200)}:{})};});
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
          if (i.note && !S.notes[id]) S.notes[id]=String(i.note);
          return {exId:id,sets:i.sets,...(i.reps?{reps:String(i.reps)}:{}),...(num(i.rest)?{rest:Math.min(600,num(i.rest))}:{}),...(i.ss?{ss:i.ss}:{})};
        });
        S.routines.push({id:uid(),name:r.name,items,u:Date.now()});
        save(); toast('Rutina añadida a Entreno');
        return;
      }
      if (Object.hasOwn(trainerViews,action)) return go(action,{id:key});
      if (action==='contact' || action==='request') {
        const offer=data.services.find(s=>s.id===key);
        const cobro=offer ? await stripeApi('estado',{trainer:data.profile.id}).catch(()=>null) : null;
        const pagar=!!(cobro?.activo && cobro.cobra && offer.cents>=3000);
        if (offer && !await confirmForja((pagar?'Contratar ':'Solicitar ')+offer.title,
          priceText(offer.cents)+' · '+offer.details+(offer.condiciones?' Condiciones: '+offer.condiciones:'')+(pagar?'. Pagas ahora con tarjeta en la página de Stripe.':'. El entrenador debe aceptar. Acordaréis el pago directamente en el chat.'),{accept:pagar?'Ir a pagar':'Solicitar'})) return;
        const alias=await textForja('Cómo te verá el entrenador','Usa tu nombre o un alias. Solo se compartirá en esta conversación.',{value:S.profile.name,accept:'Continuar'});
        if (!alias || !active()) return;
        const chat=await api('contact',{alias});
        if (pagar) { const {url}=await stripeApi('contratar',{id:chat.id,offer:key}); location.assign(url); return; }
        if (offer) await api('request',{id:chat.id,offer:key});
        go('thread',{id:chat.id});
      } else if (['accepted','declined','cancelled'].includes(action)) {
        if (!await confirmForja(button.textContent,'Se actualizará la solicitud para ambos. El pago se gestiona fuera de Harder Flame.')) return;
        await api('resolve',{status:action,message:key});
        await refresh();
      } else if (action==='retry') await load();
      else if (action==='pauseOffer' || action==='resumeOffer') { await api('pauseOffer',{id:key,paused:action==='pauseOffer'}); await load(); }
      else if (action==='finish') {
        if (!await confirmForja('Marcar como finalizado','Quedará como terminado para los dos y la plaza volverá a estar libre.',{accept:'Finalizar'})) return;
        await api('finish',{message:key}); await refresh();
      }
      else {
        const message=action==='block'?'Se cerrará esta conversación y no podréis volver a escribiros.':action==='removeTitle'?'Se borrará de tu perfil, con su documento.':'Se retirará de la vista de otros usuarios.';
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
  Citas.check();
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
  document.body.classList.toggle('desk', on);
  if (on) Panel.tools();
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
