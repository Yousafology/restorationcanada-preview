// Restoration Canada — homepage motion + interactions.
import { Fx } from './fx.js';
import { initMap, lookupZip } from './map.js';

const Q = new URLSearchParams(location.search);
const STILL = Q.has('still');
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CALM = STILL || REDUCE;
const NOSMOOTH = Q.has('nosmooth') || CALM;
const MOBILE = () => innerWidth < 981;

// V9 — never download the hero/film video on a phone, on save-data, on 2G, or when
// the visitor asks for less data. The still frame carries the first screen instead.
const CONN = navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
const LIGHT = matchMedia('(max-width: 640px)').matches || Q.has('nodata') ||
  (!!CONN && (CONN.saveData === true || /(^|-)2g$/.test(CONN.effectiveType || '')));

// V9 — conversion events. No-ops when GA4 is not configured (PUBLIC_GA4_ID unset).
const track = (name, params) => { try { window.gtag && window.gtag('event', name, params || {}); } catch (e) {} };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VH = () => Math.max(innerHeight || 0, 480);          // hidden panes report 0

document.documentElement.classList.add('js');
if (STILL) document.documentElement.classList.add('still');
const { gsap, ScrollTrigger, SplitText, CustomEase } = window;
gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
gsap.config({ nullTargetWarn: false }); // V9: the guarded selectors below no longer spam the console
CustomEase.create('plumb', '0.22,0.9,0.2,1');
CustomEase.create('swoop', '0.76,0,0.18,1');
window.__pl = { ready: false, hero: null, film: null, svc: 0, errors: [] };

/* ---------------------------------------------------------------- smooth scroll */
let lenis = null;
if (!NOSMOOTH && window.Lenis) {
  lenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 1, touchMultiplier: 1.2 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const scrollToEl = (target) => {
  const el = typeof target === 'string' ? $(target) : target; if (!el) return;
  const st = ScrollTrigger.getAll().find((s) => s.pin && (s.trigger === el || el.contains(s.trigger)));
  const y = st ? st.start : el.getBoundingClientRect().top + scrollY - (el.id === 'top' ? 0 : 64);
  if (lenis) lenis.scrollTo(y, { duration: 1.4, easing: (x) => 1 - Math.pow(1 - x, 4) }); else scrollTo({ top: y, behavior: CALM ? 'instant' : 'smooth' });
};
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); if (id.length < 2) return;
  e.preventDefault(); closeMenu(); scrollToEl(id);
}));

/* ---------------------------------------------------------------- header + menu */
const hdr = $('[data-hdr]');
const burger = $('[data-burger]'), menu = $('[data-menu]');
function closeMenu() { if (!menu || menu.hidden) return; menu.hidden = true; burger.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; lenis?.start(); }
burger?.addEventListener('click', () => {
  const open = menu.hidden; menu.hidden = !open; burger.setAttribute('aria-expanded', String(open));
  if (open) { lenis?.stop(); gsap.from(menu.querySelectorAll('nav a'), { y: 30, opacity: 0, stagger: 0.04, duration: 0.6, ease: 'plumb' }); } else lenis?.start();
});
const navLinks = $$('.hdr__nav a');
// Solid once scrolled past 24px, including the very bottom: isActive turns false at progress 1 (scroll = max).
if (hdr) ScrollTrigger.create({ start: 24, end: 'max', onUpdate: (s) => hdr.classList.toggle('is-solid', s.progress > 0) });

/* ---------------------------------------------------------------- live availability */
const live = { crews: 4 };
const setCrews = (n) => {
  live.crews = n;
  $$('[data-crews]').forEach((b) => {
    if (b.textContent === String(n)) return;
    if (CALM) { b.textContent = n; return; }
    gsap.to(b, { yPercent: -60, opacity: 0, duration: 0.25, ease: 'power2.in', onComplete() { b.textContent = n; gsap.fromTo(b, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.45, ease: 'back.out(2)' }); } });
  });
  map?.setFree(n);
};
let updatedMin = 1;
if (!STILL) {
  setInterval(() => { updatedMin = 0; setCrews(Math.max(3, Math.min(5, live.crews + (Math.random() < 0.5 ? -1 : 1)))); }, 14000);
  setInterval(() => { updatedMin++; $$('[data-updated]').forEach((s) => (s.textContent = updatedMin ? `${updatedMin} min` : 'just now')); }, 60000);
}

/* ---------------------------------------------------------------- ZIP checks */
function zipMessage(res) {
  if (res.status === 'bad') return ['', 'Enter your Postal Code or City.'];
  if (res.status === 'maybe') return ['is-yes', `<b>We cover ${res.zip}.</b> Call (416) 639-1722 to dispatch immediately.`];
  if (res.status === 'no') return ['is-yes', `<b>Yes, our emergency fleet covers ${res.zip}.</b> Call now for rapid dispatch.`];
  return ['is-yes', `<b>Yes, we cover ${res.town}.</b> Nearest free crew: about ${res.eta} min away.`];
}
$$('[data-zip]').forEach((f) => {
  const input = $('input', f), out = $('[data-zip-out]', f);
  input.addEventListener('input', () => { input.value = input.value.replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 10).toUpperCase(); });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const res = lookupZip(input.value);
    const [cls, html] = zipMessage(res);
    out.className = 'zipcheck__out ' + cls; out.innerHTML = html;
    if (!CALM) gsap.fromTo(out, { y: 6, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'plumb' });
    if (res.status === 'yes' && map) {
      if (f.hasAttribute('data-zip-map')) map.show(res);
      else { const other = $('[data-zip-map] input'); if (other) other.value = input.value; map.show(res); }
    }
  });
});

/* ---------------------------------------------------------------- HERO: damage ↔ restore stage */
const TYPES = {
  water: {
    dmg: 'Burst pipe · 3 in. of water', ok: 'Restored · dry in 4 days, rebuilt in 12', img: 'room-water', mode: 'water', levelMax: 0.62,
    todo: [['Shut off the main water valve.', 'Usually in the basement, near the water meter.'], ['Turn off power to wet rooms,', 'if you can reach the panel without standing in water.'], ['Move photos, papers and electronics up high.', 'Don’t use a household vacuum on water.']],
  },
  smoke: {
    dmg: 'Kitchen fire next door · smoke damage', ok: 'Restored · cleaned and deodorized in 6 days', img: 'room-smoke', mode: 'smoke',
    todo: [['Stay out until firefighters say it’s safe.', 'Soot is acidic and bad to breathe.'], ['Don’t wipe the soot.', 'Wiping smears it deeper into paint and fabric.'], ['Turn off the furnace and AC,', 'so soot doesn’t spread through the ducts.']],
  },
  storm: {
    dmg: 'Tree limb through the window', ok: 'Restored · boarded in 2 hours, new glass in 3 days', img: 'room-storm', mode: 'storm', origin: [0.93, 0.66],
    todo: [['Stay clear of broken glass and downed lines.', 'Keep kids and pets out of the room.'], ['Take photos before you move anything.', 'Your insurer will want them.'], ['Call us to board up and tarp.', 'Same day, day or night.']],
  },
};

class HeroStage {
  constructor(root) {
    this.root = root; this.media = $('[data-stage-media]', root);
    this.canvas = $('[data-stage-gl]', root); this.fallback = $('[data-stage-fallback]', root);
    this.cap = $('[data-stage-cap]', root); this.capTxt = $('[data-stage-cap-txt]', root);
    this.list = $('[data-todo-list]', root); this.restoreBtn = $('[data-restore]', root);
    this.tabs = $$('[data-triage] button', root); this.ink = $('[data-triage-ink]', root);
    this.type = 'water'; this.state = 'clean'; this.token = 0; this.auto = !CALM; this.visible = true;
    this.p = 0; this.videos = null; this.fx = null;
    this.vidCanvas = $('[data-stage-vidcanvas]', root);
    this.vidCtx = this.vidCanvas ? this.vidCanvas.getContext('2d', { alpha: false }) : null;
    this.activeVideo = null; this._vidRaf = 0;
    if (this.vidCanvas) this.root.classList.add('has-vidcanvas');
  }
  async init() {
    try {
      this.fx = new Fx(this.canvas);
      const [clean, ...dmg] = await Promise.all(['room-clean', 'room-water', 'room-smoke', 'room-storm'].map((n) => this.fx.load(`/restorationcanada-preview/assets/img/${n}.jpg`)));
      this.tex = { clean, water: dmg[0], smoke: dmg[1], storm: dmg[2] };
      this.root.classList.add('gl-ready');
    } catch (e) { window.__pl.errors.push('hero gl: ' + e.message); this.fx = null; }
    this.videos = await this.loadVideos();
    this.resize(); addEventListener('resize', () => this.resize());
    this.tabs.forEach((b) => b.addEventListener('click', () => { this.stopAuto(); this.select(b.dataset.type); }));
    this.restoreBtn?.addEventListener('click', () => { this.stopAuto(); this.state === 'clean' ? this.select(this.type, true) : this.restore(); });
    this.moveInk(false);
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.kick(); }, { threshold: 0.15 }).observe(this.root);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.visible) this.kick(); });
    const t0 = Q.get('type');
    if (STILL || CALM) { this.jump(t0 && TYPES[t0] ? t0 : 'water', 'dmg'); return; }
    this.jump('water', 'clean');
    this.setTodo('water', true); this.setCap('water', 'dmg', true);
    if (this.root.classList.contains('stage--cinema') && !Q.has('novideo') && !LIGHT) {
      const vidReady = new Promise((res) => {
        setTimeout(() => this.loadVideosFirst().then((v) => { if (v) this.videos = v; res(); }), 1000);
      });
      await sleep(400);
      if (this.auto) await this.select('water', true);
      if (this.auto) await this.restore();
      await vidReady;
      if (this.auto) this.loop(1);
      return;
    }
    await sleep(900);
    this.loop();
  }
  async loadVideos() {
    if (Q.has('novideo') || LIGHT || this.root.classList.contains('stage--cinema')) return null;
    return this.loadVideosNow();
  }
  async loadVideosFirst() {
    const make = (src) => new Promise((res) => {
      const v = document.createElement('video');
      Object.assign(v, { muted: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous' });
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.className = 'stage__vid'; v.src = src;
      const done = (ok) => { v.onloadeddata = v.onerror = null; res(ok ? v : null); };
      v.onloadeddata = () => done(true); v.onerror = () => done(false);
      setTimeout(() => done(v.readyState >= 2), 9000);
    });
    const keys = Object.keys(TYPES);
    const first = keys[0];
    const [f0, r0] = await Promise.all([make(`/restorationcanada-preview/assets/video/hero-${first}-f.mp4`), make(`/restorationcanada-preview/assets/video/hero-${first}-r.mp4`)]);
    if (!f0 || !r0) return null;
    const out = { [first]: { f: f0, r: r0 } };
    for (const v of [f0, r0]) this.media.insertBefore(v, this.canvas);
    this.root.classList.add('has-video');
    (async () => {
      for (const t of keys.slice(1)) {
        const [f, r] = await Promise.all([make(`/restorationcanada-preview/assets/video/hero-${t}-f.mp4`), make(`/restorationcanada-preview/assets/video/hero-${t}-r.mp4`)]);
        if (f && r) {
          out[t] = { f, r };
          for (const v of [f, r]) this.media.insertBefore(v, this.canvas);
        }
      }
    })();
    return out;
  }
  async loadVideosNow() {
    if (Q.has('novideo') || LIGHT) return null;
    const make = (src) => new Promise((res) => {
      const v = document.createElement('video');
      Object.assign(v, { muted: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous' });
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.className = 'stage__vid'; v.src = src;
      const done = (ok) => { v.onloadeddata = v.onerror = null; res(ok ? v : null); };
      v.onloadeddata = () => done(true); v.onerror = () => done(false);
      setTimeout(() => done(v.readyState >= 2), 9000);
    });
    const out = {};
    for (const t of Object.keys(TYPES)) {
      const [f, r] = await Promise.all([make(`/restorationcanada-preview/assets/video/hero-${t}-f.mp4`), make(`/restorationcanada-preview/assets/video/hero-${t}-r.mp4`)]);
      if (!f || !r) return null;
      out[t] = { f, r };
      for (const v of [f, r]) this.media.insertBefore(v, this.canvas);
    }
    this.root.classList.add('has-video');
    return out;
  }
  resize() {
    if (this.fx) { const r = this.media.getBoundingClientRect(); this.fx.size(r.width, r.height); this.draw(); }
    this.sizeVidCanvas();
  }
  sizeVidCanvas() {
    if (!this.vidCanvas || !this.vidCtx) return;
    const r = this.media.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (this.vidCanvas.width !== w || this.vidCanvas.height !== h) {
      this.vidCanvas.width = w;
      this.vidCanvas.height = h;
      if (this.activeVideo) this.drawVideoFrame(this.activeVideo);
    }
  }
  drawVideoFrame(v) {
    if (!this.vidCtx || !v || v.readyState < 2 || !v.videoWidth || v.seeking) return;
    const cw = this.vidCanvas.width, ch = this.vidCanvas.height;
    if (!cw || !ch) return;
    const vw = v.videoWidth, vh = v.videoHeight;
    const scale = Math.max(cw / vw, ch / vh);
    const dw = vw * scale, dh = vh * scale;
    const dx = cw - dw;
    const dy = (ch - dh) * 0.5;
    this.vidCtx.drawImage(v, dx, dy, dw, dh);
    if (!this.vidCanvas.classList.contains('is-on')) this.vidCanvas.classList.add('is-on');
  }
  startVidLoop() {
    if (this._vidRaf) return;
    const tick = () => {
      if (!this.activeVideo) { this._vidRaf = 0; return; }
      this.drawVideoFrame(this.activeVideo);
      this._vidRaf = requestAnimationFrame(tick);
    };
    this._vidRaf = requestAnimationFrame(tick);
  }
  draw(extra = {}) {
    if (!this.fx || !this.tex) return;
    const T = TYPES[this.type];
    this.fx.pair(this.tex.clean, this.tex[this.type]);
    this.fx.draw({ p: this.p, mode: T.mode, origin: T.origin || [0.5, 0.5], levelMax: T.levelMax || 1.12, ...extra });
  }
  showVideo(v) {
    if (this.vidCtx) {
      this.activeVideo = v;
      if (v) {
        this.sizeVidCanvas();
        this.drawVideoFrame(v);
        this.startVidLoop();
      }
      this.root.classList.toggle('vid-on', !!v);
      return;
    }
    $$('.stage__vid', this.media).forEach((x) => x.classList.toggle('is-on', x === v));
    this.root.classList.toggle('vid-on', !!v);
  }
  jump(type, state) {
    this.type = type; this.state = state === 'dmg' ? 'dmg' : 'clean'; this.p = this.state === 'dmg' ? 1 : 0;
    this.fallback.src = `/restorationcanada-preview/assets/img/${this.state === 'dmg' ? TYPES[type].img : 'room-clean'}.jpg`;
    if (this.videos) {
      const { f } = this.videos[type];
      if (this.state === 'dmg') { f.currentTime = Math.max(0, f.duration - 0.05); this.showVideo(f); } else this.showVideo(null);
    }
    this.draw(); this.setTab(type); this.setTodo(type, true); this.setCap(type, this.state === 'dmg' ? 'dmg' : 'ok', true);
  }
  stopPlayback() {
    gsap.killTweensOf(this);
    if (this.videos) {
      for (const pair of Object.values(this.videos)) {
        for (const v of [pair.f, pair.r]) {
          v.onended = null;
          v.pause();
        }
      }
    }
  }
  // play the clean → damage (or reverse) move for the current type
  play(dir, speed = 1) {
    this.stopPlayback();
    const tok = this.token;
    const T = TYPES[this.type];
    if (this.videos) {
      const v = this.videos[this.type][dir > 0 ? 'f' : 'r'];
      return new Promise((res) => {
        v.currentTime = 0; v.playbackRate = speed;
        const go = () => {
          if (tok !== this.token) return res();
          v.play().then(() => {
            if (tok === this.token) this.showVideo(v);
          }).catch(() => res());
        };
        v.onended = () => {
          v.onended = null;
          if (tok === this.token && dir < 0) this.showVideo(null);
          res();
        };
        if (v.readyState >= 2) requestAnimationFrame(go); else v.addEventListener('canplay', go, { once: true });
      });
    }
    return new Promise((res) => {
      const dur = (dir > 0 ? (T.mode === 'storm' ? 2.2 : 2.6) : 1.9) / speed;
      gsap.to(this, { p: dir > 0 ? 1 : 0, duration: dur, ease: dir > 0 ? 'power1.inOut' : 'power2.inOut', onUpdate: () => this.draw(), onComplete: res });
    });
  }
  async select(type, force) {
    const tok = ++this.token;
    this.stopPlayback();
    this.setTab(type);
    this.setTodo(type);
    if (this.state === 'dmg' && this.type === type && !force) return;
    if (this.state === 'dmg' && this.type === type) { this.setCap(this.type, 'ok'); await this.play(-1, 3.0); if (tok !== this.token) return; }
    this.type = type; this.state = 'dmg';
    this.setCap(type, 'dmg');
    if (this.restoreBtn?.lastChild) this.restoreBtn.lastChild.textContent = 'See it restored';
    await this.play(1, 1.15);
    if (tok !== this.token) return;
  }
  async restore() {
    const tok = ++this.token; if (this.state !== 'dmg') return;
    this.stopPlayback();
    this.state = 'clean'; this.setCap(this.type, 'ok');
    if (this.restoreBtn?.lastChild) this.restoreBtn.lastChild.textContent = 'Show the damage';
    await this.play(-1, 1.35); if (tok !== this.token) return;
  }
  stopAuto() { this.auto = false; this.token++; this.stopPlayback(); }
  kick() { if (this.auto && this.paused) { this.paused = false; this.loop(); } }
  async loop(startIndex) {
    const order = ['water', 'smoke', 'storm'];
    let i = startIndex !== undefined ? startIndex : order.indexOf(this.type);
    while (this.auto) {
      if (!this.visible || document.hidden) { this.paused = true; return; }
      const t = order[i % order.length];
      await this.select(t, true); if (!this.auto) return;
      await sleep(1200); if (!this.auto) return;
      await this.restore(); if (!this.auto) return;
      await sleep(1200);
      i++;
    }
  }
  setTab(type) { this.tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.type === type))); this.moveInk(true); }
  moveInk(anim) {
    if (!this.ink) return;
    const b = this.tabs.find((x) => x.getAttribute('aria-selected') === 'true'); if (!b) return;
    const v = { x: b.offsetLeft, width: b.offsetWidth };
    anim && !CALM ? gsap.to(this.ink, { ...v, duration: 0.55, ease: 'plumb' }) : gsap.set(this.ink, v);
  }
  setCap(type, which, instant) {
    if (!this.cap || !this.capTxt) return;
    const txt = TYPES[type][which];
    gsap.killTweensOf(this.cap);
    const apply = () => { this.capTxt.textContent = txt; this.cap.classList.toggle('is-ok', which === 'ok'); };
    if (instant || CALM) { apply(); gsap.set(this.cap, { opacity: 1, y: 0 }); return; }
    if (this.capTxt.textContent === txt) { gsap.to(this.cap, { opacity: 1, y: 0, duration: 0.2 }); return; }
    gsap.to(this.cap, { opacity: 0, y: -6, duration: 0.2, onComplete: () => { apply(); gsap.to(this.cap, { opacity: 1, y: 0, duration: 0.4, ease: 'plumb' }); } });
  }
  setTodo(type, instant) {
    if (!this.list) return;
    if (this.list.dataset.type === type) return;
    this.list.dataset.type = type;
    gsap.killTweensOf(this.list.children);
    const html = TYPES[type].todo.map(([b, s]) => `<li><span><b>${b}</b> ${s}</span></li>`).join('');
    if (instant || CALM) { this.list.innerHTML = html; return; }
    gsap.to(this.list.children, { opacity: 0, x: -10, stagger: 0.03, duration: 0.2, onComplete: () => {
      if (this.list.dataset.type !== type) return;
      this.list.innerHTML = html;
      gsap.fromTo(this.list.children, { opacity: 0, x: 14 }, { opacity: 1, x: 0, stagger: 0.07, duration: 0.5, ease: 'plumb' });
    } });
  }
}

/* ---------------------------------------------------------------- PROCESS film (pinned, scroll-scrubbed Kling time-lapses) */
const FILM = [
  { img: 'stage-inspect', day: 'Day 0 · 9:14 a.m.' },
  { img: 'stage-dry', day: 'Day 1 · 11:40 a.m.' },
  { img: 'stage-monitor', day: 'Day 4 · 8:05 a.m.' },
  { img: 'stage-rebuild', day: 'Day 11 · 2:30 p.m.' },
  { img: 'room-clean', day: 'Day 16 · Done' },
];
// scroll timeline (0..1 across the pin). video segments scrub a clip; gl segments blend two stills.
const FILM_T = [
  { s0: 0.0, s1: 0.25, still: 0 },
  { s0: 0.25, s1: 0.42, video: 'mitigate', fallback: [0, 1, 'water', true] },
  { s0: 0.42, s1: 0.5, hold: 'mitigate', still: 1 },
  { s0: 0.5, s1: 0.57, gl: [1, 2, 'fade'] },
  { s0: 0.57, s1: 0.75, still: 2 },
  { s0: 0.75, s1: 0.85, video: 'rebuild', fallback: [2, 3, 'build'] },
  { s0: 0.85, s1: 0.89, hold: 'rebuild', still: 3 },
  { s0: 0.89, s1: 0.98, video: 'finish', fallback: [3, 4, 'wipe'] },
  { s0: 0.98, s1: 1.01, hold: 'finish', still: 4 },
];

class Film {
  constructor(root) {
    this.root = root; this.canvas = $('[data-film-gl]', root); this.media = $('.film__media', root);
    this.fallback = $('[data-film-fallback]', root); this.day = $('[data-film-day]', root);
    this.layers = $$('[data-ov-layer]', root); this.steps = $$('[data-step]'); this.bar = $('[data-process-bar]');
    this.s = -1; this.tex = null; this.vids = {};
  }
  async init() {
    try {
      this.fx = new Fx(this.canvas);
      this.tex = await Promise.all(FILM.map((f) => this.fx.load(`/restorationcanada-preview/assets/img/${f.img}.jpg`)));
      this.root.classList.add('gl-ready');
    } catch (e) { window.__pl.errors.push('film gl: ' + e.message); this.fx = null; }
    if (!Q.has('novideo') && !LIGHT) await Promise.all(['mitigate', 'rebuild', 'finish'].map((k) => this.loadVideo(k)));
    this.resize(); addEventListener('resize', () => this.resize());
    this.curve = $('[data-ov-curve]', this.root); this.curveLen = this.curve.getTotalLength();
    gsap.set(this.curve, { strokeDasharray: this.curveLen, strokeDashoffset: this.curveLen });
    this.reads = $$('[data-read]', this.root).map((b) => ({ b, v: +b.dataset.read, layer: b.closest('[data-ov-layer]').dataset.ovLayer }));
    this.pct = $('[data-ov-pct]', this.root); this.dayTag = $('[data-ov-day]', this.root);
    this.ok = $('[data-ov-ok]', this.root); this.done = $('[data-ov-done]', this.root); this.ticks = $$('[data-ov-tick]', this.root);
    this.wetline = $('[data-ov-wetline]', this.root);
    const pin = $('[data-process]');
    this.steps.forEach((st) => st.addEventListener('click', () => {
      const trig = this.trigger; if (!trig) return;
      const i = +st.dataset.step; const y = trig.start + (trig.end - trig.start) * [0.12, 0.45, 0.66, 0.99][i];
      lenis ? lenis.scrollTo(y, { duration: 1.4 }) : scrollTo({ top: y, behavior: 'smooth' });
    }));
    const len = () => VH() * (MOBILE() ? 3 : 4);
    this.trigger = ScrollTrigger.create({
      trigger: pin, start: () => (MOBILE() ? 'top top+=64' : 'center center'), end: () => '+=' + len(), pin: true, pinSpacing: true,
      onUpdate: (st) => this.set(st.progress), refreshPriority: 2,
    });
    this.set(STILL ? +(Q.get('film') ?? 0.12) : 0);
  }
  loadVideo(k) {
    return new Promise((res) => {
      const v = document.createElement('video');
      Object.assign(v, { muted: true, playsInline: true, preload: 'auto' });
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.className = 'film__vid'; v.src = `/restorationcanada-preview/assets/video/film-${k}.mp4`;
      let settled = false;
      const done = (ok) => { if (settled) return; settled = true; if (ok) { this.vids[k] = v; this.canvas.after(v); } res(); };
      v.addEventListener('loadeddata', () => done(true), { once: true });
      v.addEventListener('error', () => done(false), { once: true });
      setTimeout(() => done(v.readyState >= 2), 12000);
      v.addEventListener('seeked', () => { v._busy = false; if (v._want != null && Math.abs(v._want - v.currentTime) > 0.02) this.seek(v, v._want); });
    });
  }
  seek(v, t) {
    v._want = t;
    if (v._busy || Math.abs(v.currentTime - t) < 0.02) return;
    v._busy = true; v.currentTime = t;
  }
  resize() { if (this.fx) { const r = this.media.getBoundingClientRect(); this.fx.size(r.width, r.height); this.s = -1; this.render(this.last || 0); } }
  set(s) {
    if (Math.abs(s - this.s) < 0.0004) return;
    this.s = s; this.last = s; this.render(s);
    const step = Math.min(3, Math.floor(s * 4 + 0.0001));
    if (step !== this.step) { this.step = step; this.steps.forEach((el, i) => el.classList.toggle('is-on', i === step)); }
    gsap.set(this.bar, { scaleY: s });
    const L = (a, b) => gsap.utils.clamp(0, 1, (s - a) / (b - a));
    const vis = [1 - L(0.22, 0.25), L(0.42, 0.45) * (1 - L(0.49, 0.51)), L(0.57, 0.6) * (1 - L(0.73, 0.75)), L(0.85, 0.87)];
    this.layers.forEach((el, i) => { el.style.opacity = vis[i]; el.style.visibility = vis[i] > 0.01 ? 'visible' : 'hidden'; });
    const r0 = 0.25 + 0.75 * L(0.0, 0.14), r1 = L(0.42, 0.47);
    this.reads.forEach(({ b, v, layer }) => { b.textContent = Math.round(v * (layer === '0' ? r0 : r1)); });
    this.wetline.style.clipPath = `inset(-40px ${100 - r0 * 100}% 0 0)`;
    const r2 = L(0.6, 0.71);
    this.curve.style.strokeDashoffset = this.curveLen * (1 - r2);
    this.pct.textContent = Math.round(38 - 26 * r2);
    this.dayTag.textContent = 'Day ' + (1 + Math.min(3, Math.floor(r2 * 3.999)));
    const ok = L(0.71, 0.725); this.ok.style.opacity = ok; this.ok.style.transform = `scale(${0.8 + 0.2 * ok})`;
    this.ticks.forEach((t, i) => t.classList.toggle('is-on', s > [0.855, 0.91, 0.94, 0.965][i]));
    const dn = L(0.975, 0.99); this.done.style.opacity = dn; this.done.style.transform = `scale(${0.8 + 0.2 * dn})`;
    const fi = s < 0.33 ? 0 : s < 0.535 ? 1 : s < 0.8 ? 2 : s < 0.935 ? 3 : 4;
    if (this.day.dataset.i !== String(fi)) { this.day.dataset.i = fi; this.day.textContent = FILM[fi].day; this.fallback.src = `/restorationcanada-preview/assets/img/${FILM[fi].img}.jpg`; }
  }
  showVid(v) { Object.values(this.vids).forEach((x) => x.classList.toggle('is-on', x === v)); }
  still(i) { if (!this.fx || !this.tex) return; this.fx.pair(this.tex[i], this.tex[i]); this.fx.draw({ p: 0, mode: 'fade' }); }
  render(s) {
    const seg = FILM_T.find((g) => s >= g.s0 && s < g.s1) || FILM_T[FILM_T.length - 1];
    const p = gsap.utils.clamp(0, 1, (s - seg.s0) / (seg.s1 - seg.s0));
    const key = seg.video || seg.hold;
    const v = key && this.vids[key];
    if (v) {
      this.showVid(v);
      this.seek(v, seg.video ? p * (v.duration - 0.04) : v.duration - 0.04);
      return;
    }
    this.showVid(null);
    if (!this.fx || !this.tex) return;
    const g = seg.gl || (seg.video && seg.fallback);
    if (g) {
      const [a, b, mode, rev] = g; const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      if (rev) { this.fx.pair(this.tex[b], this.tex[a]); this.fx.draw({ p: 1 - e, mode }); }
      else { this.fx.pair(this.tex[a], this.tex[b]); this.fx.draw({ p: e, mode }); }
      return;
    }
    this.still(seg.still ?? 0);
  }
}

/* ---------------------------------------------------------------- SERVICES: restore-on-hover cards */
class ServiceCards {
  constructor(cards) {
    this.cards = cards.map((el) => ({ el, mode: el.dataset.mode, imgs: $$('img', el), canvas: $('canvas', el), state: $('.svc__state em', el), p: 0 }));
    this.glCanvas = document.createElement('canvas');
    try { this.fx = new Fx(this.glCanvas); } catch { this.fx = null; }
  }
  async init() {
    for (const c of this.cards) {
      c.ctx = c.canvas.getContext('2d');
      c.target = 0;
      c.hovering = false;
      c.visible = false;
      c.autoTimer = null;
      const auto = c.el.hasAttribute('data-auto') && !STILL && !CALM;
      const stopAuto = () => { if (c.autoTimer) { clearTimeout(c.autoTimer); c.autoTimer = null; } };
      const scheduleAuto = (delay) => {
        stopAuto();
        if (!auto || !c.visible || c.hovering) return;
        c.autoTimer = setTimeout(() => {
          if (!c.visible || c.hovering) return;
          const next = c.target === 1 ? 0 : 1;
          this.go(c, next);
          scheduleAuto(next === 1 ? 3000 : 2200);
        }, delay);
      };
      c.scheduleAuto = scheduleAuto;
      c.stopAuto = stopAuto;

      const on = () => { c.hovering = true; stopAuto(); this.go(c, 1); };
      const off = () => { c.hovering = false; this.go(c, 0); scheduleAuto(2400); };
      if (matchMedia('(hover: hover)').matches) { c.el.addEventListener('pointerenter', on); c.el.addEventListener('pointerleave', off); }
      c.el.addEventListener('click', () => { stopAuto(); const next = c.target === 1 ? 0 : 1; this.go(c, next); if (auto && !c.hovering) scheduleAuto(3200); });
      c.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stopAuto(); const next = c.target === 1 ? 0 : 1; this.go(c, next); if (auto && !c.hovering) scheduleAuto(3200); } });
    }

    const autoCards = this.cards.filter((c) => c.el.hasAttribute('data-auto') && !STILL && !CALM);
    if (autoCards.length) {
      const preIo = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) {
          const c = this.cards.find((x) => x.el === e.target);
          if (c && this.fx) this.tex(c).catch(() => {});
          preIo.unobserve(e.target);
        }
      }), { rootMargin: '400px 0px' });
      const autoIo = new IntersectionObserver((es) => es.forEach((e) => {
        const c = this.cards.find((x) => x.el === e.target);
        if (!c) return;
        c.visible = e.isIntersecting;
        if (c.visible && !c.hovering) c.scheduleAuto(1200);
        else c.stopAuto();
      }), { threshold: 0.25 });
      autoCards.forEach((c) => { preIo.observe(c.el); autoIo.observe(c.el); });
    }

    if (!matchMedia('(hover: hover)').matches || STILL) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { const c = this.cards.find((x) => x.el === e.target); setTimeout(() => this.go(c, 1), 250); io.unobserve(e.target); } }), { threshold: 0.65 });
      this.cards.filter((c) => !c.el.hasAttribute('data-auto')).forEach((c) => io.observe(c.el));
    }
    if (STILL && Q.has('after')) this.cards.forEach((c) => this.go(c, 1, true));
    addEventListener('resize', () => this.cards.forEach((c) => c.p > 0 && this.draw(c)));
  }
  async tex(c) {
    if (!c.tex) c.tex = Promise.all(c.imgs.map((i) => this.fx.load(i.currentSrc || i.src)));
    return c.tex;
  }
  async go(c, target, instant) {
    c.target = target;
    c.el.classList.toggle('is-after', target === 1);
    c.state.textContent = target === 1 ? (c.el.dataset.after || 'After') : 'Before';
    if (!this.fx) { c.imgs[1].style.transition = 'opacity .8s'; c.imgs[1].style.opacity = target; return; }
    await this.tex(c);
    if (c.target !== target) return;
    c.el.classList.add('gl');
    gsap.killTweensOf(c);
    if (instant || CALM) { c.p = target; this.draw(c); return; }
    gsap.to(c, { p: target, duration: target ? 1.5 : 0.9, ease: target ? 'power1.inOut' : 'power2.inOut', onUpdate: () => this.draw(c) });
  }
  draw(c) {
    const r = c.canvas.getBoundingClientRect(); const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
    if (c.canvas.width !== w || c.canvas.height !== h) { c.canvas.width = w; c.canvas.height = h; }
    const gc = this.glCanvas;
    if (gc.width < w || gc.height < h) { gc.width = Math.max(gc.width, w); gc.height = Math.max(gc.height, h); }
    c.tex.then(([a, b]) => {
      this.fx.w = gc.width; this.fx.h = gc.height;
      // "drain" = the water line falls from the top, uncovering the after-state above it
      const drain = c.mode === 'drain';
      this.fx.pair(drain ? b : a, drain ? a : b);
      this.fx.draw({ p: drain ? 1 - c.p : c.p, mode: drain ? 'water' : c.mode, vw: w, vh: h, origin: [0.5, 0.6] });
      c.ctx.clearRect(0, 0, w, h);
      c.ctx.drawImage(gc, 0, gc.height - h, w, h, 0, 0, w, h);
      window.__pl.svc++;
    });
  }
}

/* ---------------------------------------------------------------- routes tabs */
function initRoutes() {
  const tabs = $$('[data-routes-tabs] button'), ink = $('[data-routes-ink]');
  const panels = $$('[data-route-panel]');
  const move = (b, anim) => { const v = { x: b.offsetLeft, width: b.offsetWidth }; anim && !CALM ? gsap.to(ink, { ...v, duration: 0.6, ease: 'plumb' }) : gsap.set(ink, v); };
  const pick = (key, anim = true) => {
    const b = tabs.find((t) => t.dataset.route === key);
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t === b)));
    move(b, anim);
    const next = panels.find((p) => p.dataset.routePanel === key), cur = panels.find((p) => !p.hidden);
    if (next === cur) return;
    if (!anim || CALM) { panels.forEach((p) => (p.hidden = p !== next)); return; }
    gsap.to(cur, { opacity: 0, y: -12, duration: 0.25, ease: 'power2.in', onComplete() {
      cur.hidden = true; next.hidden = false;
      gsap.fromTo(next.querySelectorAll('h3, li, .route__cta'), { opacity: 0, y: 18 }, { opacity: 1, y: 0, stagger: 0.05, duration: 0.6, ease: 'plumb' });
      gsap.fromTo(next.querySelector('.route__media'), { clipPath: 'inset(0 0 0 100% round 32px)' }, { clipPath: 'inset(0 0 0 0% round 32px)', duration: 0.9, ease: 'swoop' });
      gsap.fromTo(next.querySelector('.route__media img'), { scale: 1.15 }, { scale: 1, duration: 1.2, ease: 'plumb' });
      gsap.set(next, { opacity: 1, y: 0 });
    } });
  };
  tabs.forEach((t) => t.addEventListener('click', () => pick(t.dataset.route)));
  $('[data-routes-tabs]').addEventListener('keydown', (e) => {
    const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); pick(n.dataset.route); }
  });
  const q = Q.get('route'); if (q) pick(q, false);
  requestAnimationFrame(() => move(tabs.find((t) => t.getAttribute('aria-selected') === 'true'), false));
  addEventListener('resize', () => move(tabs.find((t) => t.getAttribute('aria-selected') === 'true'), false));
}

/* ---------------------------------------------------------------- insurance stepper: rail fills, document token travels */
function initLanes() {
  const root = $('[data-lanes]'); if (!root) return;
  const rail = $('.lanes__rail', root), fill = $('[data-lanes-fill]', root), token = $('[data-lanes-token]', root);
  const steps = $$('.lstep', root);
  let pts = [];
  const measure = () => {
    const R = root.getBoundingClientRect();
    pts = steps.map((s) => { const n = $('.lstep__n', s).getBoundingClientRect(); return { x: n.left + n.width / 2 - R.left, y: n.top + n.height / 2 - R.top }; });
    const vertical = MOBILE();
    root.classList.toggle('is-vertical', vertical);
    const a = pts[0], b = pts[pts.length - 1];
    if (vertical) gsap.set(rail, { left: a.x - 1, top: a.y, width: 2, height: b.y - a.y });
    else gsap.set(rail, { left: a.x, top: a.y - 1, width: b.x - a.x, height: 2 });
    update(st ? st.progress : 0);
  };
  const update = (pr) => {
    if (!pts.length) return;
    const p = CALM ? 1 : pr;
    const vertical = root.classList.contains('is-vertical');
    gsap.set(fill, vertical ? { scaleY: p, scaleX: 1 } : { scaleX: p, scaleY: 1 });
    const n = pts.length - 1, f = p * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
    const a = pts[i], b = pts[i + 1];
    const x = a.x + (b.x - a.x) * t - (vertical ? pts[0].x : pts[0].x), y = a.y + (b.y - a.y) * t - pts[0].y;
    const hop = Math.sin(t * Math.PI) * (vertical ? 0 : -26);
    gsap.set(token, { x: vertical ? 0 : x, y: vertical ? y : hop, rotation: Math.sin(t * Math.PI) * (vertical ? 0 : 8) });
    steps.forEach((s, k) => s.classList.toggle('is-on', f >= k - 0.02));
  };
  const st = ScrollTrigger.create({ trigger: root, start: 'top 72%', end: 'bottom 55%', scrub: 0.5, onUpdate: (s) => update(s.progress) });
  measure(); addEventListener('resize', measure); document.fonts?.ready.then(measure);
  ScrollTrigger.addEventListener('refresh', measure);
}

/* ---------------------------------------------------------------- FAQ smooth open */
function initFaq() {
  $$('[data-faq] details').forEach((d) => {
    const sum = $('summary', d), body = $('p', d);
    sum.addEventListener('click', (e) => {
      if (CALM) return;
      e.preventDefault();
      if (d.open) { gsap.to(body, { height: 0, opacity: 0, duration: 0.4, ease: 'power2.inOut', onComplete() { d.open = false; gsap.set(body, { clearProps: 'all' }); } }); }
      else { d.open = true; gsap.from(body, { height: 0, opacity: 0, duration: 0.5, ease: 'plumb', clearProps: 'all' }); }
    });
  });
}

/* ---------------------------------------------------------------- work carousel */
function initWork() {
  const track = $('[data-work]'); if (!track) return;
  const step = () => (track.firstElementChild.getBoundingClientRect().width + 18);
  $('[data-work-prev]').addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
  $('[data-work-next]').addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
  // drag to scroll with the mouse
  let down = null;
  track.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = { x: e.clientX, s: track.scrollLeft }; track.style.scrollSnapType = 'none'; });
  addEventListener('pointermove', (e) => { if (down) track.scrollLeft = down.s - (e.clientX - down.x); });
  addEventListener('pointerup', () => { if (down) { down = null; track.style.scrollSnapType = ''; } });
}

/* ---------------------------------------------------------------- portal phone */
function initPortal() {
  const app = $('[data-app]'); if (!app) return;
  const feats = $$('[data-portal-feats] li'), tabs = $$('[data-app-tabs] button'), scrs = $$('[data-scr]');
  const roleChip = $('[data-app-role]'), roles = $$('[data-viewer] button');
  const ROLES = { owner: { label: 'Owner', hide: [] }, adjuster: { label: 'Adjuster', hide: ['approve'] }, pm: { label: 'Prop. mgr', hide: ['contents'] } };
  let cur = 'photos', role = 'owner', autoT = 0, pauseUntil = 0, inView = false;
  const line = $('[data-app-line]'); const ll = line.getTotalLength();
  const show = (key, anim = true) => {
    if (ROLES[role].hide.includes(key)) return;
    const prev = scrs.find((s) => s.dataset.scr === cur), next = scrs.find((s) => s.dataset.scr === key);
    cur = key;
    feats.forEach((f) => f.classList.toggle('is-on', f.dataset.pscreen === key));
    tabs.forEach((t) => t.classList.toggle('is-on', t.dataset.pscreen === key));
    gsap.killTweensOf(scrs);
    scrs.forEach((s) => {
      if (s !== next && s !== prev) { s.classList.remove('is-on'); gsap.set(s, { clearProps: 'opacity,transform' }); }
    });
    if (prev !== next) {
      if (anim && !CALM) {
        gsap.to(prev, { opacity: 0, x: -20, duration: 0.25, onComplete: () => { if (cur !== prev.dataset.scr) { prev.classList.remove('is-on'); gsap.set(prev, { clearProps: 'opacity,transform' }); } } });
        next.classList.add('is-on');
        gsap.fromTo(next, { opacity: 0, x: 24 }, { opacity: 1, x: 0, duration: 0.5, ease: 'plumb', delay: 0.1 });
        gsap.fromTo(next.querySelectorAll('figure, li, .scr__doc, .scr__sum, .scr__btn'), { y: 14, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.05, duration: 0.5, ease: 'plumb', delay: 0.12 });
      } else { prev.classList.remove('is-on'); next.classList.add('is-on'); gsap.set(next, { clearProps: 'opacity,transform' }); }
    }
    if (key === 'drying') gsap.fromTo(line, { strokeDasharray: ll, strokeDashoffset: ll }, { strokeDashoffset: 0, duration: CALM ? 0 : 1.2, ease: 'power2.out', delay: 0.2 });
  };
  const order = ['photos', 'drying', 'contents', 'approve'];
  const next = () => { const avail = order.filter((k) => !ROLES[role].hide.includes(k)); show(avail[(avail.indexOf(cur) + 1) % avail.length]); };
  const user = (fn) => (e) => { pauseUntil = performance.now() + 9000; fn(e); };
  feats.forEach((f) => f.addEventListener('click', user(() => show(f.dataset.pscreen))));
  tabs.forEach((t) => t.addEventListener('click', user(() => show(t.dataset.pscreen))));
  roles.forEach((b) => b.addEventListener('click', user(() => {
    role = b.dataset.role; roles.forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    roleChip.textContent = ROLES[role].label;
    tabs.forEach((t) => t.classList.toggle('is-hidden', ROLES[role].hide.includes(t.dataset.pscreen)));
    feats.forEach((f) => f.style.opacity = ROLES[role].hide.includes(f.dataset.pscreen) ? .22 : '');
    $$('.app__share i').forEach((i) => i.classList.toggle('is-off', role === 'owner' ? false : i.dataset.share && i.dataset.share !== role));
    if (!CALM) gsap.fromTo(roleChip, { scale: 0.7 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
    if (ROLES[role].hide.includes(cur)) show('photos');
  })));
  const btn = $('[data-approve]');
  btn.addEventListener('click', () => {
    if (role !== 'owner') { btn.firstElementChild.textContent = 'Only the owner can approve'; setTimeout(() => (btn.firstElementChild.textContent = 'Approve plan'), 1800); return; }
    btn.classList.add('is-done'); btn.firstElementChild.textContent = 'Approved · crew notified ✓';
    if (!CALM) gsap.fromTo(btn, { scale: 0.94 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, .5)' });
  });
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; }, { threshold: 0.3 }).observe(app);
  if (!STILL) autoT = setInterval(() => { if (inView && performance.now() > pauseUntil && !document.hidden) next(); }, 3400);
  const qs = Q.get('screen'); if (qs) show(qs, false);
  // gentle tilt toward the pointer
  const frame = $('.phone__frame');
  if (!CALM && matchMedia('(hover: hover)').matches) {
    $('[data-phone]').addEventListener('pointermove', (e) => { const r = frame.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; gsap.to(frame, { rotateY: -10 + x * 14, rotateX: 4 - y * 10, duration: 0.8, ease: 'power3.out' }); });
    $('[data-phone]').addEventListener('pointerleave', () => gsap.to(frame, { rotateY: -10, rotateX: 4, duration: 1.2, ease: 'elastic.out(1, .6)' }));
  }
}

/* ---------------------------------------------------------------- assessment form */
function initForm() {
  const f = $('[data-assess]'); if (!f) return;
  const btn = $('button[type="submit"]', f);
  const done = $('[data-assess-done]', f);
  const err = $('[data-assess-error]', f);

  const showDone = () => {
    if (!done) return;
    done.hidden = false;
    if (CALM) return;
    gsap.fromTo(done, { opacity: 0 }, { opacity: 1, duration: 0.4 });
    const c = $('circle', done), p = $('path', done);
    [c, p].forEach((el) => { const l = el.getTotalLength(); gsap.fromTo(el, { strokeDasharray: l, strokeDashoffset: l }, { strokeDashoffset: 0, duration: 0.8, ease: 'power2.out', delay: el === p ? 0.4 : 0 }); });
    gsap.from(done.querySelectorAll('b, span'), { y: 12, opacity: 0, stagger: 0.08, delay: 0.5, duration: 0.6, ease: 'plumb' });
  };

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const phone = $('#f-phone');
    const ok = phone && phone.value.replace(/\D/g, '').length >= 10;
    if (phone) phone.closest('.f')?.classList.toggle('is-bad', !ok);
    if (!ok) {
      phone?.focus();
      if (!CALM && phone) gsap.fromTo(phone.closest('.f'), { x: -8 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, .3)' });
      return;
    }

    if (done) done.hidden = true;
    if (err) err.hidden = true;
    if (btn) { btn.disabled = true; btn.classList.add('is-busy'); }

    // V9: this form now actually posts — the lead is only confirmed after the
    // endpoint confirms it. A failure shows a call CTA instead of a fake success.
    const fd = new FormData(f);
    const val = (k) => String(fd.get(k) ?? '').trim();
    const payload = {
      name: val('name'),
      phone: val('phone'),
      postalCode: val('postalCode'),
      address: val('address'),
      website: val('website'),
      service: 'assessment',
      message: [[...fd.getAll('issue')].join(', '), val('time'), val('notes')].filter(Boolean).join(' · '),
    };

    let sent = false;
    try {
      const res = await fetch('/restorationcanada-preview/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      sent = res.ok && body.success === true;
    } catch (e) { sent = false; }

    if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); }

    if (!sent) {
      track('lead_submit_error', { form: 'v9_assessment' });
      if (err) { err.hidden = false; err.scrollIntoView({ block: 'nearest', behavior: CALM ? 'auto' : 'smooth' }); }
      return;
    }

    track('generate_lead', { form: 'v9_assessment' });
    f.reset();
    showDone();
  });

  $$('input, textarea', f).forEach((i) => i.addEventListener('input', () => i.closest('.f')?.classList.remove('is-bad')));
}

/* ---------------------------------------------------------------- conversion tracking */
function initTracking() {
  $$('a[href^="tel:"]').forEach((a) => a.addEventListener('click', () => {
    track('click_to_call', { link_text: (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) });
  }));
  $$('a[href^="sms:"]').forEach((a) => a.addEventListener('click', () => {
    track('click_to_text', { link_text: (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) });
  }));
}

/* ---------------------------------------------------------------- plumb-bob scroll indicator */
function initPlumb() {
  const root = $('[data-plumb]'); if (!root || CALM) { if (root) root.style.display = CALM && !STILL ? 'none' : ''; }
  if (!root) return;
  const swing = $('[data-plumb-swing]'), str = $('[data-plumb-string]'), bob = $('[data-plumb-bob]'), track = $('[data-plumb-track]'), label = $('[data-plumb-label]');
  const secs = $$('[data-section]');
  let th = 0, om = 0, lastY = scrollY, lastV = 0, last = performance.now(), cur = '';
  const X = 20;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000) || 0.016; last = now;
    const H = root.clientHeight; if (!H) return requestAnimationFrame(frame);
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const pr = Math.min(1, Math.max(0, scrollY / max));
    const L = 26 + pr * (H - 56);
    const v = (scrollY - lastY) / dt; lastY = scrollY;
    const acc = (v - lastV) / dt; lastV = v;
    // damped pendulum kicked by scroll acceleration
    om += (-(9.8 / (0.4 + L / 900)) * Math.sin(th) * 2.2 - 2.4 * om - acc * 0.00005) * dt;
    th = Math.max(-0.6, Math.min(0.6, th + om * dt));
    track.setAttribute('x1', X); track.setAttribute('x2', X); track.setAttribute('y1', 0); track.setAttribute('y2', H);
    str.setAttribute('x1', X); str.setAttribute('x2', X); str.setAttribute('y1', 0); str.setAttribute('y2', L);
    bob.setAttribute('transform', `translate(${X} ${L}) rotate(0)`);
    swing.setAttribute('transform', `rotate(${(th * 180 / Math.PI).toFixed(2)} ${X} 0)`);
    const bx = X + Math.sin(th) * L, by = Math.cos(th) * L;
    label.style.transform = `translate(${(bx - X).toFixed(1)}px, ${(by + 12).toFixed(1)}px) translateY(-50%)`;
    // current section name
    let name = secs[0]?.dataset.section || '';
    for (const s of secs) if (s.getBoundingClientRect().top < innerHeight * 0.45) name = s.dataset.section;
    if (name !== cur) { cur = name; label.textContent = name; navLinks.forEach((a) => a.classList.toggle('is-on', $(a.getAttribute('href'))?.dataset.section === name)); }
    // colour for the section under the bob; label only while scrolling
    const under = document.elementsFromPoint(innerWidth - 36, Math.min(innerHeight - 30, root.getBoundingClientRect().top + by)).find((e) => e.matches?.('.band, .hero, .cta__urgent, .cta__form'));
    root.classList.toggle('is-light', !!under && (under.matches('.band--paper, .band--paper2, .cta__form')));
    if (Math.abs(v) > 30) { root.classList.add('is-moving'); clearTimeout(root._t); root._t = setTimeout(() => root.classList.remove('is-moving'), 900); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/* ---------------------------------------------------------------- magnetic buttons + SOS bar */
function initMagnetic() {
  if (CALM || !matchMedia('(hover: hover)').matches) return;
  $$('[data-magnetic]').forEach((b) => {
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * 0.18, y: (e.clientY - r.top - r.height / 2) * 0.28, duration: 0.5, ease: 'power3.out' }); });
    b.addEventListener('pointerleave', () => gsap.to(b, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, .45)' }));
  });
}
function initSos() {
  const sos = $('[data-sos]'); if (!sos) return;
  let heroCta = true, cta = false;
  const upd = () => sos.classList.toggle('is-on', !heroCta && !cta);
  const heroCtaEl = $('.hero__cta');
  if (heroCtaEl) new IntersectionObserver(([e]) => { heroCta = e.isIntersecting; upd(); }).observe(heroCtaEl);
  else heroCta = false;
  const ctaUrgentEl = $('.cta__urgent');
  if (ctaUrgentEl) new IntersectionObserver(([e]) => { cta = e.isIntersecting; upd(); }, { threshold: 0.2 }).observe(ctaUrgentEl);
}

/* ---------------------------------------------------------------- text + section reveals */
function splitHeadings() {
  $$('[data-split]').forEach((h) => {
    const split = new SplitText(h, { type: 'lines,words', linesClass: 'split-line' });
    // wrap each line's content so the mask clips it
    split.lines.forEach((l) => { const inner = document.createElement('span'); inner.style.display = 'inline-block'; inner.className = 'split-in'; while (l.firstChild) inner.appendChild(l.firstChild); l.appendChild(inner); });
    const inners = $$('.split-in', h);
    if (CALM) return;
    if (h.closest('.hero')) return gsap.from(inners, { yPercent: 115, rotate: 2.5, duration: 1.15, stagger: 0.09, ease: 'plumb', delay: 0.15 });
    gsap.from(inners, { yPercent: 115, rotate: 2, duration: 1.1, stagger: 0.08, ease: 'plumb', scrollTrigger: { trigger: h, start: 'top 86%' } });
  });
}
function reveals() {
  if (CALM) { $$('[data-in], [data-in-late]').forEach((e) => (e.style.opacity = 1)); return; }
  $$('.hero [data-in]').forEach((e, i) => gsap.fromTo(e, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1, ease: 'plumb', delay: 0.45 + i * 0.09 }));
  gsap.fromTo('[data-in-late]', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 1, ease: 'plumb', delay: 0.95 });
  // V9: these two selectors no longer exist in this layout — guard instead of animating nothing.
  const stageEl = $('.stage:not(.stage--cinema)');
  if (stageEl) gsap.from(stageEl, { clipPath: 'inset(8% 6% 8% 6% round 32px)', scale: 1.04, duration: 1.6, ease: 'swoop', delay: 0.1 });
  const hdrEl = $('.ft-header');
  if (hdrEl) gsap.from(hdrEl.children, { y: -20, opacity: 0, stagger: 0.06, duration: 0.9, ease: 'plumb', delay: 0.2 });
  $$('[data-in]').filter((e) => !e.closest('.hero')).forEach((e) => gsap.fromTo(e, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 1, ease: 'plumb', scrollTrigger: { trigger: e, start: 'top 90%' } }));
  // cards / rows
  const batch = (sel, vars = {}) => ScrollTrigger.batch(sel, { start: 'top 90%', onEnter: (els) => gsap.fromTo(els, { opacity: 0, y: 40 }, { opacity: 1, y: 0, stagger: 0.08, duration: 1, ease: 'plumb', overwrite: true, ...vars }) });
  batch('.svc'); batch('.case'); batch('.certs li', { y: 16, stagger: 0.04 }); batch('.docs__list li', { y: 14 }); batch('.esc li'); batch('.ftr__cols > div');
  gsap.set('.svc, .case, .certs li, .docs__list li, .esc li, .ftr__cols > div', { opacity: 0 });
  // image parallax / reveal
  $$('.crew__hero img, .route.is-on .route__media img').forEach((img) => gsap.fromTo(img, { scale: 1.14, yPercent: -4 }, { scale: 1.02, yPercent: 4, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
  gsap.from('.crew__hero', { clipPath: 'inset(12% 10% 12% 10% round 32px)', duration: 1.5, ease: 'swoop', scrollTrigger: { trigger: '.crew__hero', start: 'top 80%' } });
  gsap.from('.crew__stats li', { y: 30, opacity: 0, stagger: 0.08, duration: 0.9, ease: 'plumb', scrollTrigger: { trigger: '.crew__stats', start: 'top 92%' } });
  gsap.from('.map', { clipPath: 'inset(0 0 100% 0 round 32px)', duration: 1.4, ease: 'swoop', scrollTrigger: { trigger: '.map', start: 'top 80%' } });
  gsap.from('.phone__frame', { y: 120, rotateX: 25, opacity: 0, duration: 1.6, ease: 'plumb', scrollTrigger: { trigger: '.phone', start: 'top 85%' } });
  gsap.from('.cta__num', { yPercent: 40, opacity: 0, duration: 1.2, ease: 'plumb', scrollTrigger: { trigger: '.cta__num', start: 'top 92%' } });
}
function counters() {
  $$('[data-count]').forEach((b) => {
    const to = parseFloat(b.dataset.count), dec = +(b.dataset.dec || 0), suf = b.dataset.suffix || '';
    if (CALM) { b.textContent = to.toFixed(dec) + suf; return; }
    const o = { v: 0 };
    gsap.to(o, { v: to, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: b, start: 'top 92%' }, onUpdate: () => (b.textContent = o.v.toFixed(dec) + suf) });
  });
}

/* ---------------------------------------------------------------- boot */
let map = null;
(async function boot() {
  try { await Promise.race([document.fonts?.ready, sleep(2500)]); } catch {}
  splitHeadings();
  reveals();
  counters();
  const hero = new HeroStage($('[data-stage]')); window.__pl.hero = hero;
  const film = new Film($('[data-film]')); window.__pl.film = film;
  const svc = new ServiceCards($$('.svc'));
  const mapSvg = $('[data-map-svg]');
  if (mapSvg) {
    map = initMap(mapSvg, { reduce: CALM }); map.setFree(live.crews);
    new IntersectionObserver(([e]) => (e.isIntersecting ? map.start() : map.stop())).observe(mapSvg);
    const qz = Q.get('zip'); if (qz) { const i = $('[data-zip-map] input'); i.value = qz; $('[data-zip-map]').requestSubmit(); }
  }
  initRoutes(); initLanes(); initFaq(); initWork(); initPortal(); initForm(); initMagnetic(); initSos(); initPlumb(); initTracking();
  await Promise.all([hero.init(), film.init(), svc.init()]);
  ScrollTrigger.refresh();
  window.__pl.ready = true;
})().catch((e) => { window.__pl.errors.push('boot: ' + e.message); console.error(e); });
