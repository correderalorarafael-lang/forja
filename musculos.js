/* Músculos trabajados pintados sobre el muñeco (frente y espalda).
   Las zonas están dibujadas para medio cuerpo, en las medidas del original, y se reflejan. */
const Musculos = (() => {
  const EJE = { f: 302, b: 1633 };
  const Z = {
    'trapecio': { f: '262,150 240,172 206,183 262,186', b: '1633,112 1606,116 1598,150 1560,175 1534,184 1576,200 1604,240 1633,312' },
    'hombros (parte delantera)': { f: '196,183 224,192 206,215 200,248 176,262 150,262 146,235 158,205 176,188' },
    'hombros (lateral)': { f: '190,184 204,192 188,215 180,250 150,262 146,235 158,205 176,188', b: '1505,186 1526,184 1512,212 1504,244 1480,242 1482,212' },
    'hombros (parte trasera)': { b: '1535,180 1566,201 1560,225 1530,240 1500,245 1481,240 1486,210 1506,188' },
    'pecho': { f: '300,190 262,185 224,193 207,216 204,248 222,268 255,277 285,272 300,258' },
    'pecho (parte alta)': { f: '300,190 262,185 224,193 207,216 206,234 255,238 300,232' },
    'pecho (parte baja)': { f: '300,226 255,230 205,232 204,248 222,268 255,277 285,272 300,258' },
    'bíceps': { f: '150,268 176,264 199,252 198,300 180,335 160,350 137,335 135,300' },
    'tríceps': { b: '1482,250 1530,246 1532,280 1524,310 1500,345 1472,340 1462,300' },
    'antebrazos': { f: '128,337 160,353 150,385 120,430 92,480 64,480 72,430 96,370', b: '1455,332 1497,350 1480,390 1450,430 1425,480 1394,480 1406,420 1431,365' },
    'abdomen': { f: '300,285 262,290 254,320 258,372 272,414 300,414' },
    'abdomen (oblicuos)': { f: '216,300 252,302 254,370 268,414 226,412 222,370 212,330' },
    'espalda (dorsales)': { b: '1534,252 1566,285 1600,312 1626,336 1612,375 1582,388 1558,368 1541,320 1533,285' },
    'espalda (parte media)': { b: '1576,206 1604,240 1633,312 1633,332 1600,310 1570,284 1546,262 1560,228' },
    'zona lumbar': { b: '1633,332 1612,350 1598,382 1600,402 1633,402' },
    'glúteos': { b: '1562,436 1628,440 1630,520 1622,548 1580,558 1538,545 1538,490' },
    'glúteos (lateral)': { b: '1552,422 1592,424 1570,466 1536,496 1540,450' },
    'flexores de la cadera': { f: '232,434 288,434 284,492 238,494' },
    'cuádriceps': { f: '212,500 284,520 288,600 279,640 268,690 248,700 224,694 202,698 190,650 190,600' },
    'isquiotibiales (parte trasera del muslo)': { b: '1532,562 1620,566 1614,620 1604,680 1590,716 1542,716 1523,660 1519,610' },
    'gemelos': { b: '1530,742 1590,742 1592,800 1580,838 1550,866 1521,848 1509,800' }
  };
  const corto = m => ({ 'isquiotibiales (parte trasera del muslo)': 'parte trasera del muslo', 'zona lumbar': 'parte baja de la espalda', 'glúteos (lateral)': 'glúteos' })[m] || m.replace(/ \(.*/, '');
  // [músculo, series]: el principal cuenta 1 por serie y el que ayuda, media.
  function worked(items) {
    const all = {};
    items.forEach(it => {
      const e = ex(it.exId), n = work(it.sets).length; if (!n) return;
      const add = (m, k) => { const x = all[m = m.toLowerCase()] ||= { n: 0, main: false }; x.n += n * k; x.main ||= k === 1; };
      (e.main?.length ? e.main : [e.muscle]).forEach(m => add(m, 1)); (e.sec || []).forEach(m => add(m, .5));
    });
    return Object.entries(all).sort((a, b) => b[1].main - a[1].main || b[1].n - a[1].n);
  }
  const names = items => [...new Set(worked(items).filter(([, x]) => x.main).map(([m]) => corto(m)))];
  const say = (l, max = 4) => new Intl.ListFormat('es').format(l.length > max ? [...l.slice(0, max), 'más'] : l);
  const sets = w => w.items.reduce((t, it) => t + it.sets.filter(s => s.done !== false).length, 0);
  const points = (side, pts) => { // de las medidas de la lámina a las del dibujo recortado: los dos lados
    const p = pts.split(' ').map(q => q.split(',').map(Number)), dx = side === 'f' ? 20 : 791, k = 1.06;
    return [1, -1].map(s => p.map(([x, y]) => [Math.round((EJE[side] + s * (x - EJE[side])) * k - dx), Math.round(y * k - 6)]));
  };
  const zone = (side, pts) => points(side, pts).map(p => `<polygon points="${p.map(q => q.join(',')).join(' ')}"/>`).join('');
  // Lo mismo en un canvas. El borde suave sale de ampliar una máscara pequeña (Safari no tiene filter en canvas).
  function paint(g, items, body, red, x, y, w, h) {
    const make = (cw, ch) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; return c; };
    const mask = make(155, 139), m = mask.getContext('2d'), list = worked(items).filter(([n]) => Z[n]); m.scale(155 / 1240, 139 / 1110);
    for (const main of [false, true]) { m.fillStyle = main ? '#000' : '#0006';
      list.filter(([, v]) => v.main === main).forEach(([n]) => Object.entries(Z[n]).forEach(([s, pts]) => points(s, pts).forEach(p => { m.beginPath(); p.forEach(q => m.lineTo(...q)); m.closePath(); m.fill(); }))); }
    const top = make(1240, 1110), t = top.getContext('2d'); t.imageSmoothingQuality = 'high'; t.drawImage(mask, 0, 0, 1240, 1110);
    t.globalCompositeOperation = 'source-in'; t.drawImage(red, 0, 0, 1240, 1110);
    g.drawImage(body, x, y, w, h); g.drawImage(top, x, y, w, h);
  }
  function figure(items) {
    const list = worked(items).filter(([m]) => Z[m]); if (!list.length) return '';
    const paint = main => list.filter(([, x]) => x.main === main).map(([m]) => Object.entries(Z[m]).map(([s, p]) => zone(s, p)).join('')).join('');
    const id = 'mu' + Math.random().toString(36).slice(2, 7), label = `Has trabajado ${say(names(items))}`;
    return `<svg class="mu" viewBox="0 0 1240 1110" role="img" aria-label="${esc(label)}"><defs><filter id="${id}f" x="0" y="0" width="1240" height="1110" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="5"/></filter>
      <mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="1240" height="1110"><g filter="url(#${id}f)" stroke-width="6" stroke-linejoin="round"><g fill="#6b6b6b" stroke="#6b6b6b">${paint(false)}</g><g fill="#fff" stroke="#fff">${paint(true)}</g></g></mask></defs>
      <image href="img/plan/cuerpo.webp" width="1240" height="1110"/><image class="mu-red" href="img/plan/cuerpo-rojo.webp" width="1240" height="1110" mask="url(#${id})"/></svg>`;
  }
  return { figure, paint, names, say, sets, Z };
})();
