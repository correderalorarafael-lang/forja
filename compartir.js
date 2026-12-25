/* Imagen del entreno para historias, estados y publicaciones (1080×1920).
   Todo se dibuja en el teléfono: la foto elegida no sale de él hasta que se comparte. */
const Compartir = (() => {
  const W = 1080, H = 1920, X = 84, FONT = 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
  const NIGHT = '#0c1122', BLUE = '#1f2de6';
  let photo = null, file = null, turn = 0;
  const images = {};
  const image = src => images[src] ||= new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { delete images[src]; no(); }; i.src = src; });
  // Un entreno o un periodo entero («week», «month», «year») con la misma forma.
  function session(id) {
    if (!['week', 'month', 'year'].includes(id)) return S.workouts.find(x => x.id === id);
    const r = periodReport(id); if (!r.sessions.length) return;
    const now = new Date(), of = { week: () => 'Semana del ' + new Date(monday(now)).toLocaleDateString('es', { day: 'numeric', month: 'long' }), month: () => cap(now.toLocaleDateString('es', { month: 'long', year: 'numeric' })), year: () => String(now.getFullYear()) }[id]();
    return { id, name: { week: 'Mi semana', month: 'Mi mes', year: 'Mi año' }[id], of, days: r.sessions.length, start: 0, end: r.time, items: r.sessions.flatMap(w => w.items) };
  }
  const big = n => Math.round(n).toLocaleString('es', { useGrouping: 'always' });
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const designs = w => [['musculos', 'Músculos', Musculos.names(w.items).length], ['ejercicios', 'Ejercicios', !w.of && w.items.length], ['peso', 'Kilos', vol(w) > 0], ['foto', 'Tu foto', true]].filter(d => d[2]);
  const current = w => { const l = designs(w); return (l.find(d => d[0] === V.look) || l[0])[0]; };

  // --- piezas del dibujo ---
  const font = (g, weight, size) => { g.font = `${weight} ${size}px ${FONT}`; };
  function cut(g, text, max) { if (g.measureText(text).width <= max) return text; while (text.length > 2 && g.measureText(text + '…').width > max) text = text.slice(0, -1); return text.trimEnd() + '…'; }
  function lines(g, text, max, limit) {
    const out = ['']; text.split(' ').forEach(word => { const next = (out.at(-1) + ' ' + word).trim(); if (out.at(-1) && g.measureText(next).width > max) out.push(word); else out[out.length - 1] = next; });
    return out.length > limit ? [...out.slice(0, limit - 1), cut(g, out.slice(limit - 1).join(' '), max)] : out.map(l => cut(g, l, max));
  }
  // Título en una o dos líneas, lo más grande que quepa. Devuelve dónde acaba.
  function title(g, text, y, color) {
    let size = 104, l; do { font(g, 850, size); l = lines(g, text, W - X * 2, 3); size -= 8; } while ((l.length > 2 || l.some(x => x.endsWith('…'))) && size > 60);
    size += 8; g.fillStyle = color; l.forEach((x, i) => g.fillText(x, X, y + size * .8 + i * size * 1.04)); return y + l.length * size * 1.04;
  }
  async function brand(g, y, dark) {
    try { g.drawImage(await image(dark ? 'brasa-dark.svg' : 'brasa.svg'), X - 10, y - 58, 76, 76); } catch { /* El nombre basta. */ }
    font(g, 'italic 900', 44); g.fillStyle = dark ? '#fff' : NIGHT; g.fillText('Harder Flame', X + 72, y);
  }
  function numbers(g, w, y, color, soft) {
    const min = Math.max(1, Math.round((w.end - w.start) / 60000)), n = Musculos.sets(w), kg = vol(w);
    const list = [[fmt(min), min === 1 ? 'minuto' : 'minutos'], [fmt(w.items.length), w.items.length === 1 ? 'ejercicio' : 'ejercicios'], kg > 0 && current(w) !== 'peso' ? [big(kg), 'kilos'] : [fmt(n), n === 1 ? 'serie' : 'series']];
    if (w.of) list.splice(0, 2, [fmt(w.days), w.days === 1 ? 'entreno' : 'entrenos'], min < 60 ? [fmt(min), 'minutos'] : [fmt(min / 60), min === 60 ? 'hora' : 'horas']);
    const col = (W - X * 2) / 3;
    list.forEach(([v, l], i) => { font(g, 850, 92); g.fillStyle = color; g.fillText(v, X + i * col, y, col - 24); font(g, 550, 36); g.fillStyle = soft; g.fillText(l, X + i * col, y + 54); });
  }
  const when = w => cap(new Date(w.start).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }));
  const label = w => w.of || `${routineTitle(w)} · ${when(w)}`;
  function small(g, text, y, color) { font(g, 550, 38); g.fillStyle = color; g.fillText(cut(g, text, W - X * 2), X, y); }

  // --- diseños ---
  const draw = {
    async musculos(g, w) {
      const names = Musculos.names(w.items);
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      await brand(g, 250, false);
      const y = title(g, cap(Musculos.say(names, 3)), 316, NIGHT);
      small(g, label(w), y + 46, '#5b6277');
      const top = y + 80, h = Math.min(1400 - top, 931), wd = h * 1240 / 1110;
      const [a, b] = await Promise.all(['img/plan/cuerpo.webp', 'img/plan/cuerpo-rojo.webp'].map(image));
      Musculos.paint(g, w.items, a, b, (W - wd) / 2, top + (1400 - top - h) / 2, wd, h);
      g.fillStyle = BLUE; g.fillRect(0, 1420, W, H - 1420); numbers(g, w, 1560, '#fff', '#dfe3ff');
    },
    async ejercicios(g, w) {
      g.fillStyle = NIGHT; g.fillRect(0, 0, W, H);
      await brand(g, 250, true);
      const { rows } = summary(w), end = title(g, routineTitle(w), 316, '#fff');
      small(g, when(w), end + 46, '#aab3d0');
      const top = end + 110, step = 104, fits = Math.floor((1390 - top) / step), show = rows.length > fits ? rows.slice(0, fits - 1) : rows;
      show.forEach((r, i) => {
        const y = top + i * step, right = X + (W - X * 2);
        const best = r.top && +r.top.kg > 0 ? `${fmt(r.top.kg)} kg × ${r.top.reps}` : `${work(r.it.sets).length} ${work(r.it.sets).length === 1 ? 'serie' : 'series'}`;
        g.fillStyle = '#ffffff1f'; g.fillRect(X, y + 74, W - X * 2, 2);
        g.textAlign = 'right'; font(g, 750, 42); g.fillStyle = '#fff'; g.fillText(best, right, y + 46); const bw = g.measureText(best).width; g.textAlign = 'left';
        let room = W - X * 2 - bw - 40;
        if (r.pr) { font(g, 750, 28); const t = 'Récord', tw = g.measureText(t).width + 32; room -= tw + 20; font(g, 500, 42); const nm = cut(g, ex(r.it.exId).name, room), x = X + g.measureText(nm).width + 20;
          g.fillStyle = '#ffd7a8'; g.beginPath(); g.roundRect?.(x, y + 10, tw, 46, 23); g.fill(); font(g, 750, 28); g.fillStyle = NIGHT; g.fillText(t, x + 16, y + 43); }
        font(g, 500, 42); g.fillStyle = '#e8ebf8'; g.fillText(cut(g, ex(r.it.exId).name, room), X, y + 46);
      });
      if (show.length < rows.length) small(g, `y ${rows.length - show.length} más`, top + show.length * step + 46, '#aab3d0');
      g.fillStyle = BLUE; g.fillRect(0, 1420, W, H - 1420); numbers(g, w, 1560, '#fff', '#dfe3ff');
    },
    async peso(g, w) {
      const kg = vol(w), c = compare(kg);
      g.fillStyle = NIGHT; g.fillRect(0, 0, W, H);
      await brand(g, 250, true);
      small(g, 'He levantado en total', 370, '#aab3d0');
      let size = 190; const t = `${big(kg)} kg`; do font(g, 850, size -= 10); while (g.measureText(t).width > W - X * 2);
      g.fillStyle = '#fff'; g.fillText(t, X - 6, 390 + size * .82);
      const art = await image(c.image), s = art.naturalWidth / 4, halo = g.createRadialGradient(540, 860, 0, 540, 860, 420);
      halo.addColorStop(0, '#2f49d8'); halo.addColorStop(1, '#0c112200'); g.fillStyle = halo; g.fillRect(0, 430 + size * .82, W, 1420 - 430 - size * .82);
      g.drawImage(art, c.cell % 4 * s, Math.floor(c.cell / 4) * s, s, s, 250, 580, 580, 580);
      small(g, c.lead, 1240, '#aab3d0'); let n = 92; do font(g, 850, n -= 4); while (g.measureText(c.text).width > W - X * 2 && n > 44);
      g.fillStyle = '#fff'; g.fillText(c.text, X, 1340);
      g.fillStyle = BLUE; g.fillRect(0, 1420, W, H - 1420); numbers(g, w, 1560, '#fff', '#dfe3ff');
    },
    async foto(g, w) {
      g.fillStyle = NIGHT; g.fillRect(0, 0, W, H);
      if (photo) {
        const k = Math.max(W / photo.width, H / photo.height), pw = photo.width * k, ph = photo.height * k; g.drawImage(photo, (W - pw) / 2, (H - ph) * .4, pw, ph);
        for (const [y, h, a, b] of [[0, 420, '#0c1122b0', '#0c112200'], [900, 1020, '#0c112200', '#0c1122f2']]) { const s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, a); s.addColorStop(1, b); g.fillStyle = s; g.fillRect(0, y, W, h); }
      }
      await brand(g, 250, true);
      const names = Musculos.names(w.items), text = names.length ? cap(Musculos.say(names, 3)) : routineTitle(w);
      const m = document.createElement('canvas').getContext('2d'), h = title(m, text, 0, '#fff');
      title(g, text, 1330 - h, '#fff'); small(g, label(w), 1386, '#dfe3f5'); numbers(g, w, 1560, '#fff', '#dfe3f5');
    }
  };

  // La imagen se prepara al abrir: el iPhone solo deja compartir justo al tocar el botón.
  async function paint() {
    const w = session(V.id), look = w && current(w), mine = ++turn; file = null;
    const button = $('#shGo'); if (!w || !button) return;
    const waiting = look === 'foto' && !photo; button.disabled = true;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    try { await draw[look](c.getContext('2d'), w); } catch { if (mine === turn) { toast('No se ha podido crear la imagen. Prueba con otro diseño.'); } return; }
    if (mine !== turn || !$('#shCanvas')) return;
    const shown = $('#shCanvas'); shown.getContext('2d').drawImage(c, 0, 0); if (waiting) return;
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .93)); if (mine !== turn || !blob || !$('#shGo')) return;
    file = new File([blob], 'harder-flame-entreno.jpg', { type: 'image/jpeg' }); $('#shGo').disabled = false;
  }
  const canShare = () => { try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.jpg', { type: 'image/jpeg' })] }); } catch { return false; } };
  function save() { if (!file) return; const a = document.createElement('a'), url = URL.createObjectURL(file); a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 6e4); toast('Imagen guardada'); }

  function page() {
    const w = session(V.id); if (!w) { V = { p: 'inicio', tab: 'inicio' }; return pInicio(); }
    const look = current(w), direct = canShare(), empty = look === 'foto' && !photo;
    queueMicrotask(paint);
    return ['Compartir', `<div class="shr">
      <div class="shr-looks" role="group" aria-label="Diseño">${designs(w).map(([k, l]) => `<button class="chip ${k === look ? 'on' : ''}" data-a="shLook" data-k="${k}" aria-pressed="${k === look}">${l}</button>`).join('')}</div>
      <div class="shr-view"><canvas id="shCanvas" width="${W}" height="${H}" role="img" aria-label="Vista previa de tu entreno"></canvas>
        ${empty ? '<button class="btn shr-pick" data-a="shPhoto">Elegir una foto</button>' : ''}</div>
      ${look === 'foto' ? `<input type="file" id="shFile" accept="image/*" hidden>${empty ? '' : '<button class="gx-text" data-a="shPhoto">Cambiar foto</button>'}` : ''}
      <div class="gx-dock"><p>${direct ? 'A Instagram, TikTok, WhatsApp…' : 'Guárdala y súbela a Instagram, TikTok o WhatsApp.'}</p>
        <div class="shr-go">${direct ? '<button class="btn ghost" data-a="shSave">Guardar</button>' : ''}<button class="btn" id="shGo" data-a="shGo" disabled>${uiIcon('share')} ${direct ? 'Compartir' : 'Guardar imagen'}</button></div></div></div>`];
  }
  document.addEventListener('change', async e => {
    if (e.target.id !== 'shFile' || !e.target.files[0]) return;
    try { const next = await createImageBitmap(e.target.files[0]); photo?.close?.(); photo = next; render(); } catch { toast('No se ha podido abrir esa foto. Prueba con otra.'); }
  });
  const actions = {
    shareResumen: d => { file = null; go('compartir', { id: d.id, look: d.k === 'cmp' ? 'peso' : undefined }); },
    shLook: d => { V.look = d.k; render(); },
    shPhoto: () => $('#shFile').click(),
    shSave: save,
    shGo: async () => {
      if (!file) return; if (!canShare()) return save();
      try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') save(); }
    }
  };
  return { page, actions };
})();
