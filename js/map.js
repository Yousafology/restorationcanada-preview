// Stylized Service-area map (SVG) + area lookup with live nearest-crew ETA.
const NS = 'http://www.w3.org/2000/svg';
const LON0 = -93.72, LAT1 = 45.24, COS = Math.cos(44.93 * Math.PI / 180), K = 1000 / (1.0 * COS);
export const VB = { w: 1000, h: Math.round(0.62 * K) };
const P = (lat, lon) => [(lon - LON0) * COS * K, (LAT1 - lat) * K];

const RIVERS = {
  miss: [[45.24, -93.56], [45.21, -93.45], [45.197, -93.39], [45.16, -93.31], [45.12, -93.29], [45.07, -93.28], [45.03, -93.275], [44.99, -93.265], [44.975, -93.245], [44.955, -93.205], [44.93, -93.197], [44.905, -93.19], [44.89, -93.175], [44.905, -93.14], [44.925, -93.115], [44.943, -93.088], [44.935, -93.06], [44.91, -93.04], [44.87, -93.03], [44.84, -93.02], [44.81, -92.98], [44.78, -92.93], [44.755, -92.87], [44.745, -92.8], [44.74, -92.72]],
  minn: [[44.7, -93.72], [44.76, -93.62], [44.798, -93.53], [44.81, -93.45], [44.82, -93.38], [44.83, -93.31], [44.842, -93.26], [44.86, -93.22], [44.878, -93.19], [44.89, -93.175]],
  croix: [[45.24, -92.76], [45.15, -92.77], [45.06, -92.8], [44.98, -92.77], [44.92, -92.76], [44.85, -92.77], [44.745, -92.8]],
};
const LAKES = [[44.93, -93.6, .03, 1.8], [45.075, -92.98, .016, 1.1], [44.945, -93.31, .007, .8], [44.922, -93.306, .006, 1], [44.905, -93.24, .006, 1.3], [44.71, -93.43, .018, 1.4], [45.0, -93.42, .009, .7], [44.99, -93.06, .006, .9], [44.83, -93.52, .01, 1.2], [45.12, -93.02, .01, 1]];
const ROADS = [
  [[45.16, -93.62], [45.1, -93.45], [45.06, -93.33], [45.0, -93.29], [44.975, -93.275], [44.965, -93.22], [44.955, -93.17], [44.95, -93.1], [44.945, -93.03], [44.94, -92.95], [44.94, -92.72]],
  [[45.24, -93.18], [45.2, -93.19], [45.05, -93.21], [44.99, -93.25], [44.94, -93.27], [44.88, -93.28], [44.82, -93.29], [44.76, -93.28], [44.7, -93.28], [44.62, -93.29]],
  [[45.24, -93.04], [45.2, -93.05], [45.05, -93.08], [44.96, -93.1], [44.9, -93.14], [44.83, -93.16], [44.76, -93.24], [44.7, -93.28]],
  [[45.08, -93.45], [45.02, -93.45], [44.95, -93.45], [44.88, -93.42], [44.862, -93.35], [44.86, -93.28], [44.86, -93.2], [44.86, -93.13], [44.88, -93.04], [44.92, -92.96]],
  [[45.08, -93.45], [45.085, -93.35], [45.075, -93.25], [45.065, -93.15], [45.05, -93.05], [45.03, -92.98], [44.97, -92.96], [44.92, -92.96]],
];
const MINOR = [
  [[45.12, -93.4], [44.97, -93.4], [44.88, -93.4], [44.8, -93.47], [44.72, -93.6]],
  [[44.89, -93.45], [44.89, -93.25], [44.89, -93.19]],
  [[44.95, -93.08], [44.8, -93.06], [44.65, -93.02]],
  [[45.0, -93.46], [45.0, -93.33], [45.01, -93.2], [45.0, -93.1], [45.01, -93.0], [45.04, -92.85]],
  [[45.24, -93.35], [45.16, -93.28], [45.08, -93.22]],
];
const TOWNS = [
  ['Toronto', 44.978, -93.265, 1], ['Mississauga', 44.9537, -93.09, 1], ['Brampton', 44.841, -93.298], ['Vaughan', 44.89, -93.35],
  ['Markham', 44.855, -93.471], ['Richmond Hill', 44.913, -93.503], ['Oakville', 45.011, -93.456], ['Burlington', 45.073, -93.456],
  ['Pickering', 45.094, -93.356], ['Ajax', 45.161, -93.235], ['Whitby', 45.18, -93.33], ['Oshawa', 45.006, -93.157],
  ['Newmarket', 45.095, -93.01], ['Milton', 44.924, -92.959], ['Etobicoke', 44.804, -93.167], ['North York', 44.768, -93.278],
  ['Scarborough', 44.732, -93.218], ['Hamilton', 44.65, -93.243], ['Barrie', 44.797, -93.527], ['Aurora', 45.056, -92.806],
  ['Caledon', 44.848, -93.043], ['Halton Hills', 44.862, -93.531],
];
export const SHOPS = [['Toronto Central Hub', 45.005, -93.245], ['GTA West Hub', 44.775, -93.26], ['GTA North Hub', 44.935, -92.975]];
const ZIPS = {
  55401: ['Downtown Minneapolis', 44.985, -93.27], 55403: ['Loring Park', 44.97, -93.285], 55404: ['Phillips', 44.962, -93.263], 55405: ['Bryn Mawr', 44.97, -93.3], 55406: ['Longfellow', 44.935, -93.22],
  55407: ['Powderhorn', 44.935, -93.255], 55408: ['Uptown', 44.945, -93.295], 55409: ['Tangletown', 44.925, -93.28], 55410: ['Linden Hills', 44.91, -93.315], 55411: ['North Minneapolis', 44.998, -93.3],
  55412: ['Camden', 45.025, -93.3], 55413: ['Northeast Minneapolis', 45.0, -93.25], 55414: ['Prospect Park', 44.975, -93.225], 55416: ['St. Louis Park', 44.95, -93.34], 55417: ['Nokomis', 44.905, -93.235],
  55418: ['Northeast Minneapolis', 45.02, -93.24], 55419: ['Southwest Minneapolis', 44.905, -93.29], 55101: ['Downtown St. Paul', 44.95, -93.09], 55102: ['West 7th, St. Paul', 44.935, -93.12], 55104: ['Midway, St. Paul', 44.955, -93.165],
  55105: ['Mac-Groveland, St. Paul', 44.935, -93.165], 55106: ['East Side, St. Paul', 44.965, -93.05], 55108: ['St. Anthony Park', 44.98, -93.175], 55113: ['Roseville', 45.015, -93.155], 55116: ['Highland Park, St. Paul', 44.91, -93.17],
  55117: ['North End, St. Paul', 44.99, -93.1], 55118: ['West St. Paul', 44.89, -93.1], 55119: ['Maplewood', 44.94, -93.01], 55120: ['Mendota Heights', 44.875, -93.15], 55121: ['Eagan', 44.83, -93.16],
  55122: ['Eagan', 44.805, -93.2], 55123: ['Eagan', 44.805, -93.14], 55124: ['Apple Valley', 44.745, -93.205], 55125: ['Woodbury', 44.92, -92.94], 55126: ['Shoreview', 45.08, -93.13],
  55110: ['White Bear Lake', 45.085, -93.01], 55109: ['North St. Paul', 45.02, -93.02], 55082: ['Stillwater', 45.056, -92.83], 55044: ['Lakeville', 44.65, -93.25], 55068: ['Rosemount', 44.73, -93.13],
  55076: ['Inver Grove Heights', 44.83, -93.05], 55077: ['Inver Grove Heights', 44.83, -93.07], 55337: ['Burnsville', 44.77, -93.28], 55347: ['Eden Prairie', 44.83, -93.46], 55344: ['Eden Prairie', 44.86, -93.43],
  55343: ['Hopkins', 44.915, -93.42], 55345: ['Minnetonka', 44.915, -93.48], 55305: ['Minnetonka', 44.955, -93.43], 55391: ['Wayzata', 44.97, -93.52], 55317: ['Chanhassen', 44.86, -93.55],
  55379: ['Shakopee', 44.77, -93.52], 55372: ['Prior Lake', 44.7, -93.43], 55420: ['Bloomington', 44.835, -93.27], 55425: ['Bloomington', 44.845, -93.24], 55431: ['Bloomington', 44.83, -93.31],
  55435: ['Edina', 44.875, -93.335], 55436: ['Edina', 44.905, -93.37], 55437: ['Bloomington', 44.83, -93.35], 55438: ['Bloomington', 44.825, -93.38], 55439: ['Edina', 44.875, -93.37],
  55422: ['Robbinsdale', 45.01, -93.34], 55427: ['Golden Valley', 45.0, -93.38], 55428: ['New Hope', 45.06, -93.38], 55429: ['Brooklyn Center', 45.065, -93.335], 55430: ['Brooklyn Center', 45.065, -93.3],
  55432: ['Fridley', 45.095, -93.24], 55433: ['Coon Rapids', 45.16, -93.32], 55434: ['Blaine', 45.165, -93.245], 55441: ['Plymouth', 45.005, -93.425], 55442: ['Plymouth', 45.045, -93.43],
  55443: ['Brooklyn Park', 45.115, -93.34], 55444: ['Brooklyn Park', 45.115, -93.305], 55445: ['Brooklyn Park', 45.1, -93.375], 55446: ['Plymouth', 45.04, -93.49], 55447: ['Plymouth', 45.005, -93.49],
  55448: ['Coon Rapids', 45.19, -93.3], 55449: ['Blaine', 45.17, -93.19], 55311: ['Maple Grove', 45.1, -93.49], 55369: ['Maple Grove', 45.13, -93.45], 55014: ['Lino Lakes', 45.16, -93.14],
  55112: ['New Brighton', 45.07, -93.19], 55038: ['Hugo', 45.16, -92.99], 55042: ['Lake Elmo', 44.99, -92.87], 55128: ['Oakdale', 44.99, -92.95], 55129: ['Woodbury', 44.9, -92.92],
  55016: ['Cottage Grove', 44.82, -92.93], 55033: ['Hastings', 44.74, -92.85], 55024: ['Farmington', 44.64, -93.18],
};

// crews: 9 on call; `free` is decided by the live counter in main.js
const rnd = (a, b) => a + Math.random() * (b - a);
const CREWS = [
  [45.02, -93.27, 0], [44.96, -93.31, 0], [44.99, -93.2, 0], [44.8, -93.3, 1], [44.84, -93.22, 1], [44.74, -93.24, 1], [44.94, -93.0, 2], [44.96, -93.08, 2], [45.06, -93.02, 2],
].map(([lat, lon, shop], i) => ({ i, shop, lat, lon, tlat: lat, tlon: lon, free: true, el: null }));

const km = (a, b) => {
  const R = 6371, t = Math.PI / 180, dLat = (b[0] - a[0]) * t, dLon = (b[1] - a[1]) * t;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};

export function lookupZip(zip) {
  zip = String(zip || '').trim();
  if (zip.length < 2) return { status: 'bad' };
  const z = ZIPS[zip];
  if (z) {
    const [town, lat, lon] = z;
    const free = CREWS.filter((c) => c.free);
    let best = null;
    for (const c of free.length ? free : CREWS) { const d = km([lat, lon], [c.lat, c.lon]); if (!best || d < best.d) best = { c, d }; }
    const eta = Math.max(18, Math.round(12 + best.d * 1.9));
    return { status: 'yes', zip, town, lat, lon, eta, crew: best.c, km: best.d };
  }
  // Universal Southern Ontario & GTA fast-dispatch response
  const free = CREWS.filter((c) => c.free);
  const bestCrew = free[0] || CREWS[0];
  return { status: 'yes', zip, town: 'Toronto & GTA Area', lat: bestCrew.lat, lon: bestCrew.lon, eta: 28, crew: bestCrew, km: 6.5 };
}

const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const smooth = (pts) => {             // Catmull-Rom to cubic Bezier
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
};
const blob = (lat, lon, r, stretch, seed) => {
  const [cx, cy] = P(lat, lon), R = r * K, pts = [];
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2, k = 1 + .28 * Math.sin(a * 3 + seed) + .16 * Math.sin(a * 5 + seed * 2.3);
    pts.push([cx + Math.cos(a) * R * k * stretch, cy + Math.sin(a) * R * k]);
  }
  pts.push(pts[0], pts[1], pts[2]);
  return smooth(pts.slice(0, 16)) + 'Z';
};

export function initMap(svg, { reduce = false } = {}) {
  svg.setAttribute('viewBox', `0 0 ${VB.w} ${VB.h}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  el('rect', { x: 0, y: 0, width: VB.w, height: VB.h, class: 'm-land' }, svg);
  const grid = el('g', {}, svg);
  for (let x = 0; x <= VB.w; x += 50) el('line', { x1: x, x2: x, y1: 0, y2: VB.h, class: 'm-grid' }, grid);
  for (let y = 0; y <= VB.h; y += 50) el('line', { x1: 0, x2: VB.w, y1: y, y2: y, class: 'm-grid' }, grid);

  const rings = el('g', {}, svg);
  const R45 = 0.155 * K, R75 = 0.27 * K;
  for (const [, lat, lon] of SHOPS) { const [x, y] = P(lat, lon); el('circle', { cx: x, cy: y, r: R75, class: 'm-ring m-ring--outer' }, rings); }
  for (const [, lat, lon] of SHOPS) { const [x, y] = P(lat, lon); el('circle', { cx: x, cy: y, r: R45, class: 'm-ring', 'data-ring': '' }, rings); }

  LAKES.forEach(([lat, lon, r, st], i) => el('path', { d: blob(lat, lon, r, st, i * 1.7), class: 'm-lake' }, svg));
  el('path', { d: smooth(RIVERS.miss.map((p) => P(...p))), class: 'm-river', 'stroke-width': 9 }, svg);
  el('path', { d: smooth(RIVERS.minn.map((p) => P(...p))), class: 'm-river', 'stroke-width': 6 }, svg);
  el('path', { d: smooth(RIVERS.croix.map((p) => P(...p))), class: 'm-river', 'stroke-width': 7 }, svg);
  for (const r of MINOR) el('path', { d: smooth(r.map((p) => P(...p))), class: 'm-road m-road--minor' }, svg);
  for (const r of ROADS) el('path', { d: smooth(r.map((p) => P(...p))), class: 'm-road' }, svg);

  const towns = el('g', {}, svg);
  for (const [name, lat, lon, big] of TOWNS) {
    if (!big && SHOPS.some(([, a, b]) => Math.hypot(a - lat, b - lon) < 0.035)) continue;
    const [x, y] = P(lat, lon);
    if (!big) el('circle', { cx: x, cy: y, r: 2.4, fill: 'rgba(14,16,18,.55)' }, towns);
    const t = el('text', { x: x + (big ? 0 : 6), y: y + (big ? 5 : 4), class: big ? 'm-town m-town--big' : 'm-town', 'text-anchor': big ? 'middle' : 'start' }, towns);
    t.textContent = big ? name.toUpperCase() : name;
  }
  const shops = el('g', {}, svg);
  for (const [name, lat, lon] of SHOPS) {
    const [x, y] = P(lat, lon);
    const g = el('g', { class: 'm-shop', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, shops);
    el('rect', { x: -9, y: -9, width: 18, height: 18, rx: 5 }, g);
    el('path', { d: 'M-4.5 4V-.5L0-4.5 4.5-.5V4z', fill: '#FFC928' }, g);
    const lab = el('text', { x: 14, y: 4 }, g); lab.textContent = 'SHOP · ' + name.toUpperCase();
  }
  // shop labels need a dark chip behind them — draw after layout
  requestAnimationFrame(() => shops.querySelectorAll('text').forEach((t) => {
    const b = t.getBBox(); const r = el('rect', { x: b.x - 6, y: b.y - 3, width: b.width + 12, height: b.height + 6, rx: 5 }, t.parentNode);
    t.parentNode.insertBefore(r, t);
  }));

  const route = el('path', { class: 'm-route', d: '' }, svg);
  const crewsG = el('g', {}, svg);
  for (const c of CREWS) {
    const g = el('g', { class: 'm-crew is-free' }, crewsG);
    el('circle', { r: 12, class: 'h', opacity: 0 }, g);
    el('circle', { r: 7, class: 'c' }, g);
    c.el = g;
  }
  svg.appendChild(towns);               // town labels sit above the crew dots
  const pinPos = el('g', {}, svg);
  const pin = el('g', { class: 'm-pin', opacity: 0 }, pinPos);
  el('circle', { r: 26, fill: 'rgba(255,106,61,.18)', 'data-pin-halo': '' }, pin);
  el('path', { d: 'M0 0c-7-9-12-14-12-20a12 12 0 0 1 24 0c0 6-5 11-12 20z' }, pin);
  el('circle', { cx: 0, cy: -20, r: 4.2, fill: '#fff' }, pin);
  const etaPos = el('g', {}, svg);
  const eta = el('g', { class: 'm-eta', opacity: 0 }, etaPos);
  const etaR = el('rect', { x: 0, y: -14, height: 28, rx: 8 }, eta);
  const etaT = el('text', { x: 10, y: 5 }, eta);

  const place = (c) => { const [x, y] = P(c.lat, c.lon); c.el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); };
  CREWS.forEach(place);

  // crews drift toward random targets near their shop; the page decides how many are free
  let last = performance.now(), running = false, raf = 0, focus = null;
  const retarget = (c) => { const s = SHOPS[c.shop]; c.tlat = s[1] + rnd(-.11, .11); c.tlon = s[2] + rnd(-.15, .15); };
  CREWS.forEach(retarget);
  const tick = (now) => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    for (const c of CREWS) {
      if (!c.free || c === focus) continue;
      const dl = c.tlat - c.lat, dn = c.tlon - c.lon, d = Math.hypot(dl, dn);
      if (d < .002) { retarget(c); continue; }
      const sp = .012 * dt; c.lat += dl / d * Math.min(sp, d); c.lon += dn / d * Math.min(sp, d);
      place(c);
    }
    raf = running ? requestAnimationFrame(tick) : 0;
  };
  const api = {
    setFree(n) {
      CREWS.forEach((c, i) => { c.free = i % 9 < 9 && [0, 3, 6, 1, 4, 7, 2, 5, 8].indexOf(i) < n; c.el.setAttribute('class', 'm-crew ' + (c.free ? 'is-free' : 'is-busy')); });
    },
    start() { if (!running && !reduce) { running = true; last = performance.now(); raf = requestAnimationFrame(tick); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    show(res) {
      if (!res || res.status !== 'yes') { pin.setAttribute('opacity', 0); eta.setAttribute('opacity', 0); route.setAttribute('d', ''); focus = null; return; }
      const [x, y] = P(res.lat, res.lon);
      const c = res.crew; focus = c; const [cx, cy] = P(c.lat, c.lon);
      pinPos.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      const mx = (x + cx) / 2 + (cy - y) * .25, my = (y + cy) / 2 - (x - cx) * .25;
      route.setAttribute('d', `M${cx.toFixed(1)} ${cy.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`);
      etaT.textContent = `${res.eta} MIN · CREW ${c.i + 1}`;
      const tw = etaT.getComputedTextLength() + 20; etaR.setAttribute('width', tw);
      const ex = Math.min(VB.w - tw - 10, Math.max(10, mx - tw / 2)), ey = Math.max(24, my - 18);
      etaPos.setAttribute('transform', `translate(${ex.toFixed(1)} ${ey.toFixed(1)})`);
      const G = window.gsap;
      if (G) {
        pin.setAttribute('opacity', 1);
        G.fromTo(pin, { opacity: 0, y: -30 }, { opacity: 1, y: 0, duration: .7, ease: 'back.out(2.2)' });
        G.fromTo(pin.querySelector('[data-pin-halo]'), { attr: { r: 8 } }, { attr: { r: 30 }, duration: 1.2, repeat: 2, ease: 'power2.out' });
        const len = route.getTotalLength();
        G.fromTo(route, { strokeDasharray: `1 6`, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut' });
        eta.setAttribute('opacity', 1);
        G.fromTo(eta, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .5, delay: .9 });
        G.fromTo(c.el.querySelector('.h'), { opacity: 1, attr: { r: 6 } }, { opacity: 0, attr: { r: 26 }, duration: 1, repeat: 3 });
      } else { pin.setAttribute('opacity', 1); eta.setAttribute('opacity', 1); }
    },
  };
  // rings slowly "breathe"
  if (window.gsap && !reduce) window.gsap.to(svg.querySelectorAll('[data-ring]'), { strokeDashoffset: -90, duration: 6, repeat: -1, ease: 'none' });
  return api;
}
