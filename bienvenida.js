// Pantalla de entrada: Google, Apple o correo. Sin cuenta no se entra.
// Usa funciones de index.html (accountFetch, finishLogin, mountGoogle...) en tiempo de ejecución.
const APPLE_CLIENT_ID = ''; // Service ID de Apple; vacío = todavía no disponible
const WB_FLAG = 'forja-bienvenida';
let wb = null, wbMode = '', wbBusy = false, wbPend = null; // wbPend: lo escrito, a la espera del código del correo

document.head.insertAdjacentHTML('beforeend', `<style>
#welcome{position:fixed;inset:0;z-index:12;background:var(--bg);color:var(--txt);overflow-y:auto;display:flex;padding:calc(24px + env(safe-area-inset-top)) 22px calc(22px + env(safe-area-inset-bottom))}
#welcome .wb{width:100%;max-width:380px;margin:auto;text-align:center}
#welcome .wb-logo{width:76px;height:76px;border-radius:20px}
#welcome h1{font-size:30px;line-height:1.15;letter-spacing:-.035em;margin:18px 0 8px}
#welcome .wb-sub{color:var(--mut);margin:0 0 30px;line-height:1.5}
#welcome .wb-btn{width:100%;height:50px;display:flex;align-items:center;justify-content:center;gap:9px;border-radius:99px;border:1px solid var(--line);background:var(--card);color:var(--txt);font-weight:700;margin-top:10px;cursor:pointer}
#welcome .wb-btn.apple{background:#000;color:#fff;border-color:#3a3d42}
#welcome .wb-btn.main{background:var(--acc);color:var(--on-acc);border:0}
#welcome .wb-btn:disabled{opacity:.6}
#wbGoogle{min-height:44px;display:flex;justify-content:center;align-items:center;flex-direction:column}
#welcome form{text-align:left;margin-top:4px}
#welcome label{display:block;font-size:13px;color:var(--mut);margin-top:12px}
#welcome input{width:100%;height:50px;margin-top:5px;padding:0 15px;background:var(--card);border:1px solid var(--line);border-radius:14px;font-size:16px}
#welcome input:focus{outline:none;border-color:var(--acc)}
#welcome .wb-link{background:none;border:0;color:var(--txt);text-decoration:underline;padding:12px;cursor:pointer}
#welcome .wb-btn{border-radius:14px;min-height:56px;font-size:17px}
#welcome.hola{background:#0c1122;color:#fff;padding:0}
#welcome.hola .wb-foto{position:absolute;inset:0;width:100%;height:68%;object-fit:cover;object-position:42% 30%}
#welcome.hola::before{content:'';position:absolute;inset:0;z-index:1;background:linear-gradient(#0c112280,#0c112200 18%,#0c112200 34%,#0c1122 66%)}
#welcome.hola .wb{position:relative;z-index:2;max-width:480px;margin:0 auto;min-height:100%;text-align:left;display:flex;flex-direction:column;padding:calc(18px + env(safe-area-inset-top)) 24px calc(18px + env(safe-area-inset-bottom))}
#welcome.hola .wb-marca{display:flex;align-items:center;gap:8px;margin:0 0 auto;font-size:20px;font-weight:900;font-style:italic;letter-spacing:-.05em}
#welcome.hola .wb-marca img{width:28px;height:28px}
#welcome.hola h1{font-size:clamp(38px,11.5vw,50px);line-height:.98;letter-spacing:-.05em;font-weight:900;font-style:italic;margin:48vh 0 12px;text-wrap:balance}
#welcome.hola .wb-sub{color:#d5dbea;font-size:18px;line-height:1.4;margin:0 0 20px}
#welcome.hola .wb-btn.main{background:var(--cta);color:#fff;margin:0}
#welcome.hola .wb-link{color:#fff;text-decoration:none;font-size:16px;font-weight:600;min-height:48px}
#welcome.hola small{text-align:center;color:#b9c1d6}#welcome.hola small a{color:inherit}
@media(max-width:759px) and (max-height:640px){#welcome.hola h1{margin-top:26vh;font-size:34px}#welcome.hola .wb-sub{font-size:16px;margin-bottom:14px}}
@media(min-width:760px){#welcome.hola .wb-foto{left:auto;right:0;width:62%;height:100%;object-position:50% 25%}#welcome.hola::before{background:linear-gradient(90deg,#0c1122 38%,#0c112200 66%)}#welcome.hola .wb{margin-left:7vw}#welcome.hola h1{margin-top:auto;font-size:64px}#welcome.hola .wb-marca{margin-bottom:0}#welcome.hola small{margin-bottom:auto;text-align:left}#welcome.hola .wb-link{text-align:left;padding-left:0}}
#welcome #wbStatus{margin:14px 0 0;line-height:1.45}
#welcome #wbStatus:empty{display:none}
#welcome small{display:block;color:var(--mut);margin-top:14px;line-height:1.5;text-transform:none;letter-spacing:0}
#welcome small a{color:inherit}
</style>`);

function wbStatus(text) { const el = document.getElementById('wbStatus'); if (el) el.textContent = text; }

function openWelcome(message = '') {
  if (!wb) {
    wb = document.createElement('div');
    wb.id = 'welcome';
    wb.setAttribute('role', 'dialog');
    wb.setAttribute('aria-modal', 'true');
    wb.setAttribute('aria-label', 'Entrar en Harder Flame');
    wb.addEventListener('click', wbClick);
    wb.addEventListener('submit', wbSubmit);
    document.body.append(wb);
  }
  wbMode = message ? '' : 'hola'; // con mensaje se viene a iniciar sesión
  wbRender();
  wbStatus(message);
}

function closeWelcome() {
  try { localStorage.setItem(WB_FLAG, '1'); sessionStorage.removeItem('forja-ir'); } catch {}
  wb?.remove();
  wb = null;
}

// wbMode: 'hola' = portada de la app · '' = opciones · 'in' = entrar con correo · 'up' = crear cuenta · 'reset' = contraseña olvidada · 'code' = código del correo
function wbRender() {
  const up = wbMode === 'up', reset = wbMode === 'reset', code = wbMode === 'code';
  wb.classList.toggle('hola', wbMode === 'hola');
  if (wbMode === 'hola') {
    wb.innerHTML = `<img class="wb-foto" src="img/plan/inicio.webp" alt=""><div class="wb">
      <p class="wb-marca"><img src="brasa-dark.svg" alt="">Harder Flame</p>
      <h1>Entrena sabiendo qué hacer</h1>
      <p class="wb-sub">${V.p === 'trainers' ? 'Mira los entrenadores y elige el tuyo.' : 'Cinco preguntas y tienes tu primer entreno.'}</p>
      <button type="button" class="wb-btn main" data-wb="start">Empezar</button>
      <button type="button" class="wb-link" data-wb="have">Ya tengo cuenta</button>
      <small>Cuentas a partir de 14 años. Al continuar aceptas las <a href="condiciones.html">condiciones</a> y la <a href="privacidad.html">privacidad</a>.</small></div>`;
    return;
  }
  const options = `<div id="wbGoogle"></div>
    <button type="button" class="wb-btn apple" data-wb="apple"><svg width="17" height="20" viewBox="0 0 17 20" fill="currentColor" aria-hidden="true"><path d="M14 10.6c0-2.5 2-3.6 2.100-3.700-1.100-1.700-2.900-1.900-3.500-1.900-1.500-.2-2.900.9-3.600.9s-1.900-.9-3.100-.8c-1.600 0-3.100.9-3.900 2.400-1.700 2.900-.4 7.200 1.200 9.500.8 1.200 1.700 2.400 3 2.4 1.2 0 1.6-.8 3.1-.8s1.8.8 3.100.8 2.100-1.2 2.900-2.300c.9-1.3 1.300-2.600 1.300-2.700-.1 0-2.6-1-2.600-3.8zM11.6 3.3c.7-.8 1.100-1.900 1-3.100-1 0-2.100.7-2.800 1.500-.6.7-1.200 1.800-1 3 1.100 0 2.100-.6 2.800-1.400z"/></svg>Continuar con Apple</button>
    <button type="button" class="wb-btn" data-wb="in">Continuar con correo</button>`;
  const form = `<form novalidate>
    ${up ? '<label>Nombre<input name="nombre" autocomplete="name" maxlength="60"></label>' : ''}
    <label>Correo<input name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="none" required></label>
    <label>${reset ? 'Contraseña nueva' : 'Contraseña'}<input name="password" type="password" autocomplete="${up || reset ? 'new-password' : 'current-password'}" minlength="8" required></label>
    <button class="wb-btn main">${up ? 'Crear cuenta' : reset ? 'Enviar código' : 'Entrar'}</button>
  </form>
  ${wbMode === 'in' ? '<button type="button" class="wb-link" data-wb="reset">He olvidado mi contraseña</button><br>' : ''}
  <button type="button" class="wb-link" data-wb="${up || reset ? 'in' : 'up'}">${up || reset ? 'Ya tengo cuenta' : 'Crear una cuenta nueva'}</button><br>
  <button type="button" class="wb-link" data-wb="back">Volver</button>
`;
  const codeForm = `<form novalidate>
    <label>Código de 6 cifras<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></label>
    <button class="wb-btn main">Confirmar</button>
  </form>
  <button type="button" class="wb-link" data-wb="again">Enviar otro código</button><br>
  <button type="button" class="wb-link" data-wb="back">Volver</button>`;
  wb.innerHTML = `<div class="wb">
    <img class="wb-logo" src="icon-192.png" alt="">
    <h1>${wbMode ? (code ? 'Mira tu correo' : reset ? 'Cambia tu contraseña' : up ? 'Crea tu cuenta' : 'Entra con tu correo') : 'Bienvenido a<br><span style="white-space:nowrap">Harder <span style="color:var(--acc)">Flame</span></span>'}</h1>
    <p class="wb-sub">${code ? 'Si el correo es correcto, te llega un código en un minuto. Mira también en spam.' : reset ? 'Te mandamos un código a tu correo para confirmar que eres tú.' : wbMode ? 'Tu historial, guardado y en todos tus dispositivos.' : 'Tus entrenamientos y tu nutrición, en un solo sitio.'}</p>
    ${code ? codeForm : wbMode ? form : options}
    <p id="wbStatus" role="status"></p>
    ${wbMode ? '' : '<small>Cuentas a partir de 14 años. Al continuar aceptas las <a href="condiciones.html">condiciones</a> y la <a href="privacidad.html">privacidad</a>.</small>'}
  </div>`;
  if (!wbMode) mountGoogle();
}

function wbClick(e) {
  const action = e.target.closest('[data-wb]')?.dataset.wb;
  if (!action || wbBusy) return;
  if (action === 'have') { wbMode = ''; wbRender(); return; }
  if (action === 'start') {
    // Primero la cuenta; al entrar, finishLogin abre el plan con el objetivo elegido.
    try { sessionStorage.setItem('forja-empezar', V.p === 'trainers' ? '' : '1'); } catch {}
    wbMode = ''; wbRender(); return;
  }
  if (action === 'apple') { appleLogin(); return; }
  if (action === 'again') { wbAsk(); return; }
  if (action === 'back') wbPend = null;
  // Al cambiar entre entrar y crear cuenta se conserva lo ya escrito.
  const email = wb.querySelector('[name=email]')?.value || '';
  wbMode = action === 'back' ? '' : action;
  wbRender();
  if (wbMode && email) wb.querySelector('[name=email]').value = email;
}

// La contraseña no sale del dispositivo: se envía una clave derivada de ella.
async function passwordKey(email, password) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('forja:' + email), iterations: 600000 }, base, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

async function wbPost(path, body) {
  const r = await accountFetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'No se pudo iniciar sesión. Inténtalo de nuevo.');
  return d;
}

// Las primeras que se prueban al atacar una cuenta.
const weakPassword = (p, email) => new Set(p).size < 4 || /^(contrase[nñ]a|password|qwerty|harderflame|entrenamiento|gimnasio)?\d*!?$/i.test(p) || p.toLowerCase() === email || p.toLowerCase() === email.split('@')[0];

// Pide el código. false = el servidor no manda correos.
async function wbAsk() {
  if (wbBusy || !wbPend) return;
  wbBusy = true; wbStatus('Enviando el código…');
  try { await wbPost('/codigo', { email: wbPend.email, uso: wbPend.uso }); wbStatus('Código enviado. Solo vale el último que te llegue.'); }
  catch (err) { wbStatus(err.message); }
  wbBusy = false;
}

async function wbSubmit(e) {
  e.preventDefault();
  if (wbBusy) return;
  const f = e.target.elements, up = wbMode === 'up', reset = wbMode === 'reset';
  if (wbMode === 'code') {
    const code = f.code.value.replace(/\D/g, ''), button = e.target.querySelector('.wb-btn');
    if (code.length !== 6) { wbStatus('El código tiene 6 cifras.'); return; }
    wbBusy = true; button.disabled = true; wbStatus('Comprobando…');
    try {
      const { uso, ...data } = wbPend;
      await finishLogin(await wbPost(uso === 'alta' ? '/registro' : '/clave', { ...data, code }));
      wbPend = null;
    } catch (err) { wbStatus(err.message); }
    wbBusy = false; button.disabled = false;
    return;
  }
  const email = f.email.value.trim().toLowerCase(), password = f.password.value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { wbStatus('Escribe un correo válido.'); return; }
  if (password.length < 8) { wbStatus('La contraseña necesita al menos 8 caracteres.'); return; }
  if ((up || reset) && weakPassword(password, email)) { wbStatus('Esa contraseña es muy fácil de adivinar. Prueba con varias palabras juntas.'); return; }
  const button = e.target.querySelector('.wb-btn');
  wbBusy = true; button.disabled = true; wbStatus(reset ? 'Enviando el código…' : up ? 'Creando tu cuenta…' : 'Entrando…');
  try {
    const key = await passwordKey(email, password);
    if (up || reset) {
      const uso = up ? 'alta' : 'clave';
      if ((await wbPost('/codigo', { email, uso })).activo) {
        wbPend = { email, key, uso, ...(up ? { name: f.nombre.value.trim() } : {}) };
        wbBusy = false; wbMode = 'code'; wbRender(); wb.querySelector('[name=code]').focus();
        return;
      }
      if (reset) throw new Error('El cambio por correo todavía no está disponible. Escribe a soporte@harderflame.com.');
    }
    await finishLogin(await wbPost(up ? '/registro' : '/entrar', up ? { email, key, name: f.nombre.value.trim() } : { email, key }));
  } catch (err) { wbStatus(err.message); }
  wbBusy = false; button.disabled = false;
}

async function appleLogin() {
  if (!APPLE_CLIENT_ID) { wbStatus('El acceso con Apple estará disponible cuando Harder Flame llegue a la App Store. De momento usa Google o tu correo.'); return; }
  wbBusy = true;
  try {
    if (!window.AppleID) await new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/es_ES/appleid.auth.js';
      s.onload = ok; s.onerror = () => { s.remove(); ko(new Error('No se pudo cargar el acceso de Apple.')); };
      document.head.append(s);
    });
    AppleID.auth.init({ clientId: APPLE_CLIENT_ID, scope: 'name email', redirectURI: location.origin + '/', usePopup: true });
    const res = await AppleID.auth.signIn(), n = res.user?.name;
    await finishLogin(await wbPost('/login', { provider: 'apple', credential: res.authorization.id_token, name: n ? [n.firstName, n.lastName].filter(Boolean).join(' ') : '' }));
  } catch (err) { if (err?.error !== 'popup_closed_by_user') wbStatus(err?.message || 'No se pudo iniciar sesión con Apple.'); }
  wbBusy = false;
}

// Sin sesión siempre sale la entrada; lo guardado en el dispositivo se vincula al entrar.
// La portada enlaza con ?ir=alta (quiere ser entrenador) o ?ir=entrenadores (busca uno).
// Se guarda en la sesión hasta cerrar la bienvenida: la app puede recargarse sola la primera vez.
function maybeWelcome() {
  let to = '';
  try {
    const asked = new URLSearchParams(location.search).get('ir');
    if (asked) { sessionStorage.setItem('forja-ir', asked); history.replaceState(null, '', location.pathname); }
    to = sessionStorage.getItem('forja-ir') || '';
    if (acct || (to !== 'alta' && localStorage.getItem(WB_FLAG))) sessionStorage.removeItem('forja-ir');
  } catch {}
  if (to === 'alta' && acct) { go('alta'); return; }
  if (to === 'alta') {
    go('trainers');
    try { sessionStorage.setItem('forja-quiero-alta', '1'); } catch {}
    openWelcome('Inicia sesión y seguimos con tu alta de entrenador.');
    return;
  }
  if (to === 'entrenadores') go('trainers');
  if (!acct) openWelcome();
}
