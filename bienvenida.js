// Pantalla de entrada: Google, Apple, correo o seguir sin cuenta.
// Usa funciones de index.html (accountFetch, finishLogin, mountGoogle...) en tiempo de ejecución.
const APPLE_CLIENT_ID = ''; // Service ID de Apple; vacío = todavía no disponible
const WB_FLAG = 'forja-bienvenida';
let wb = null, wbMode = '', wbBusy = false;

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
    wb.setAttribute('aria-label', 'Entrar en FORJA');
    wb.addEventListener('click', wbClick);
    wb.addEventListener('submit', wbSubmit);
    document.body.append(wb);
  }
  wbMode = '';
  wbRender();
  wbStatus(message);
}

function closeWelcome() {
  try { localStorage.setItem(WB_FLAG, '1'); } catch {}
  wb?.remove();
  wb = null;
}

// wbMode: '' = opciones · 'in' = entrar con correo · 'up' = crear cuenta
function wbRender() {
  const up = wbMode === 'up';
  const options = `<div id="wbGoogle"></div>
    <button type="button" class="wb-btn apple" data-wb="apple"><svg width="17" height="20" viewBox="0 0 17 20" fill="currentColor" aria-hidden="true"><path d="M14 10.6c0-2.5 2-3.6 2.100-3.700-1.100-1.700-2.900-1.900-3.500-1.900-1.500-.2-2.900.9-3.600.9s-1.900-.9-3.100-.8c-1.600 0-3.100.9-3.900 2.400-1.700 2.900-.4 7.200 1.200 9.500.8 1.200 1.700 2.400 3 2.4 1.2 0 1.6-.8 3.1-.8s1.8.8 3.100.8 2.100-1.2 2.900-2.300c.9-1.3 1.300-2.600 1.300-2.700-.1 0-2.6-1-2.600-3.8zM11.6 3.3c.7-.8 1.100-1.900 1-3.100-1 0-2.100.7-2.800 1.500-.6.7-1.200 1.800-1 3 1.100 0 2.100-.6 2.800-1.400z"/></svg>Continuar con Apple</button>
    <button type="button" class="wb-btn" data-wb="in">Continuar con correo</button>
    <button type="button" class="wb-link" data-wb="skip">Seguir sin cuenta</button>`;
  const form = `<form novalidate>
    ${up ? '<label>Nombre<input name="nombre" autocomplete="name" maxlength="60"></label>' : ''}
    <label>Correo<input name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="none" required></label>
    <label>Contraseña<input name="password" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="8" required></label>
    <button class="wb-btn main">${up ? 'Crear cuenta' : 'Entrar'}</button>
  </form>
  <button type="button" class="wb-link" data-wb="${up ? 'in' : 'up'}">${up ? 'Ya tengo cuenta' : 'Crear una cuenta nueva'}</button><br>
  <button type="button" class="wb-link" data-wb="back">Volver</button>
  ${up ? '<small>Guarda bien la contraseña: todavía no se puede recuperar.</small>' : ''}`;
  wb.innerHTML = `<div class="wb">
    <img class="wb-logo" src="icon-192.png" alt="">
    <h1>${wbMode ? (up ? 'Crea tu cuenta' : 'Entra con tu correo') : 'Bienvenido a FORJA'}</h1>
    <p class="wb-sub">${wbMode ? 'Tu historial, guardado y en todos tus dispositivos.' : 'Tus entrenamientos y tu nutrición, en un solo sitio.'}</p>
    ${wbMode ? form : options}
    <p id="wbStatus" role="status"></p>
    ${wbMode ? '' : '<small>Al continuar aceptas la <a href="privacidad.html">política de privacidad</a>.</small>'}
  </div>`;
  if (!wbMode) mountGoogle();
}

function wbClick(e) {
  const action = e.target.closest('[data-wb]')?.dataset.wb;
  if (!action || wbBusy) return;
  if (action === 'skip') { closeWelcome(); return; }
  if (action === 'apple') { appleLogin(); return; }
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

async function wbSubmit(e) {
  e.preventDefault();
  if (wbBusy) return;
  const f = e.target.elements, up = wbMode === 'up';
  const email = f.email.value.trim().toLowerCase(), password = f.password.value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { wbStatus('Escribe un correo válido.'); return; }
  if (password.length < 8) { wbStatus('La contraseña necesita al menos 8 caracteres.'); return; }
  const button = e.target.querySelector('.wb-btn');
  wbBusy = true; button.disabled = true; wbStatus(up ? 'Creando tu cuenta…' : 'Entrando…');
  try {
    const key = await passwordKey(email, password);
    await finishLogin(await wbPost(up ? '/registro' : '/entrar', up ? { email, key, name: f.nombre.value.trim() } : { email, key }));
  } catch (err) { wbStatus(err.message); }
  wbBusy = false; button.disabled = false;
}

async function appleLogin() {
  if (!APPLE_CLIENT_ID) { wbStatus('El acceso con Apple estará disponible cuando FORJA llegue a la App Store. De momento usa Google o tu correo.'); return; }
  wbBusy = true;
  try {
    if (!window.AppleID) await new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/es_ES/appleid.auth.js';
      s.onload = ok; s.onerror = () => { s.remove(); ko(new Error('No se pudo cargar el acceso de Apple.')); };
      document.head.append(s);
    });
    AppleID.auth.init({ clientId: APPLE_CLIENT_ID, scope: 'name email', redirectURI: location.origin + location.pathname, usePopup: true });
    const res = await AppleID.auth.signIn(), n = res.user?.name;
    await finishLogin(await wbPost('/login', { provider: 'apple', credential: res.authorization.id_token, name: n ? [n.firstName, n.lastName].filter(Boolean).join(' ') : '' }));
  } catch (err) { if (err?.error !== 'popup_closed_by_user') wbStatus(err?.message || 'No se pudo iniciar sesión con Apple.'); }
  wbBusy = false;
}

// Solo la primera vez: sin sesión y sin nada guardado en el dispositivo.
function maybeWelcome() {
  try { if (localStorage.getItem(WB_FLAG)) return; } catch { return; }
  if (!acct && !(S.workouts.length || S.routines.length || S.body.length || S.custom.length)) openWelcome();
}
