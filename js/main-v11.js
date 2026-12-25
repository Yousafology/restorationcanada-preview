// Restoration Canada — homepage motion + interactions.
import { Fx } from './fx.js';
import { initMap } from './map.js';

const Q = new URLSearchParams(location.search);
const STILL = Q.has('still');
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CALM = STILL || REDUCE;
const NOSMOOTH = Q.has('nosmooth') || CALM;
const MOBILE = () => innerWidth < 981;
// Phones and Save-Data visitors get the film stills instead of ~7.5 MB of MP4.
const LITE_MEDIA = () => matchMedia('(max-width: 767px)').matches || navigator.connection?.saveData === true;
const PHONE_MQ = matchMedia('(max-width: 767px)');
const PHONE = PHONE_MQ.matches;
const isPhone = () => PHONE_MQ.matches;
const heroVideo = (src) => new Promise((res) => {
  const v = document.createElement('video');
  Object.assign(v, { muted: true, playsInline: true, preload: 'auto', crossOrigin: 'anonymous' });
  v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  v.className = 'stage__vid'; v.src = src;
  const done = (ok) => { v.onloadeddata = v.onerror = null; res(ok ? v : null); };
  v.onloadeddata = () => done(true); v.onerror = () => done(false);
  setTimeout(() => done(v.readyState >= 2), 9000);
});
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VH = () => Math.max(innerHeight || 0, 480);          // hidden panes report 0

document.documentElement.classList.add('js');
if (STILL) document.documentElement.classList.add('still');
const { gsap, ScrollTrigger, SplitText, CustomEase } = window;
gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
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
  // v11 fix: offset by the real two-tier header height (both rows ≈ 113px scrolled),
  // not 64px, so anchor targets never land underneath the sticky header.
  const hdrH = () => ($('.ft-header')?.offsetHeight || 64) + 16;
  const y = st ? st.start : el.getBoundingClientRect().top + scrollY - (el.id === 'top' ? 0 : hdrH());
  if (lenis) lenis.scrollTo(y, { duration: 1.4, easing: (x) => 1 - Math.pow(1 - x, 4) }); else scrollTo({ top: y, behavior: CALM ? 'instant' : 'smooth' });
};
let closeActiveSheet = () => {};
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); if (id.length < 2 || a.hasAttribute('data-sheet-open')) return;
  e.preventDefault(); closeMenu();
  if (document.body.classList.contains('sheet-open')) closeActiveSheet();
  scrollToEl(id);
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

/* ---------------------------------------------------------------- live availability
   v10: no simulated crew counts or update timers. The map keeps its static illustration only. */
const live = { crews: 4 };

/* ---------------------------------------------------------------- ZIP checks
   v10: service coverage is confirmed by phone, not by a client-side lookup. */
$$('[data-zip]').forEach((f) => {
  const input = $('input', f), out = $('[data-zip-out]', f);
  input.addEventListener('input', () => { input.value = input.value.replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 10).toUpperCase(); });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = input.value.trim();
    out.className = 'zipcheck__out';
    out.textContent = code.length < 3
      ? 'Enter your postal code.'
      : `Call (416) 639-1722 and we’ll confirm service to ${code}.`;
    if (!CALM) gsap.fromTo(out, { y: 6, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'plumb' });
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
    // Play the hero video straight from the <video> element (GPU-composited) instead of
    // re-drawing it to a canvas with drawImage every frame: that canvas path was the
    // cause of the lag. The fallback photo is the video's own first frame, so the
    // hand-off stays seamless.
    this.vidCtx = null;
    this.activeVideo = null; this._vidRaf = 0; this.loopRun = 0; this._loading = {};
    this.photo = null; this.photoShown = false; this.xfade = null; this.xfadeDone = false;
    // video-only mode (phones and desktop): no WebGL stills, the photo and video share one canvas
    this.vo = this.root.classList.contains('stage--cinema') && !Q.has('novideo') && (PHONE || navigator.connection?.saveData !== true);
    // the load-time still must be the video's own first frame so it matches
    if (this.vo && this.fallback) this.fallback.src = '/restorationcanada-preview/assets/img/hero-water-first.jpg';
  }
  async init() {
    if (!this.vo) {
      try {
        this.fx = new Fx(this.canvas);
        const [clean, ...dmg] = await Promise.all(['room-clean', 'room-water', 'room-smoke', 'room-storm'].map((n) => this.fx.load(`/restorationcanada-preview/assets/img/v10/${n}-1600x900.jpg`)));
        this.tex = { clean, water: dmg[0], smoke: dmg[1], storm: dmg[2] };
        this.root.classList.add('gl-ready');
      } catch (e) { window.__pl.errors.push('hero gl: ' + e.message); this.fx = null; }
    }
    this.videos = await this.loadVideos();
    this.resize(); addEventListener('resize', () => this.resize());
    // v11 fix: tabs restart the endless rotation at the chosen type (forward → reverse → next).
    this.tabs.forEach((b) => b.addEventListener('click', () => this.loop(b.dataset.type)));
    this.restoreBtn?.addEventListener('click', () => {
      if (this.state === 'clean') { this.loop(this.type); return; }
      const order = ['water', 'smoke', 'storm'];
      const next = (order.indexOf(this.type) + 1) % order.length;
      this.reverseThenLoop(next);
    });
    this.moveInk(false);
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.kick(); }, { threshold: 0.15 }).observe(this.root);
    // Mobile hero height follows its content (fonts, tabs, captions), so keep the
    // video canvas bitmap matched to the real box size instead of stretching it.
    if (window.ResizeObserver && this.media) new ResizeObserver(() => this.resize()).observe(this.media);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.visible) this.kick(); });
    const t0 = Q.get('type');
    if (STILL || CALM) { this.jump(t0 && TYPES[t0] ? t0 : 'water', 'dmg'); return; }
    this.jump('water', 'clean');
    this.setTodo('water', true); this.setCap('water', 'dmg', true);
    if (this.root.classList.contains('stage--cinema') && !Q.has('novideo')) {
      if (this.vo) {
        // Phones and desktop: load the water video pair first and run the loop on video only.
        // No WebGL stills, so the framing never jumps between image and video.
        // The clean-room photo is drawn on the SAME canvas with the SAME crop math
        // as the video, then gently zooms/dissolves into the video on first play.
        const loadPoster = (src, fb) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => { fb ? loadPoster(fb, null).then(res) : res(null); }; im.src = src; });
        const photoP = loadPoster('/restorationcanada-preview/assets/img/hero-water-first.jpg', '/restorationcanada-preview/assets/img/room-clean.jpg');
        const vidsP = this.loadVideosFirst();
        // Paint the poster on the canvas as soon as it is ready, without waiting
        // for the MP4 download; the fallback image underneath has the same crop,
        // so the fade-in is invisible and there is no size or position jump.
        this.photo = await photoP;
        if (this.photo && this.vidCtx) {
          this.sizeVidCanvas();
          this.drawPhotoFrame(1, 1);
          this.vidCanvas.classList.add('is-on');
          this.photoShown = true;
        }
        const vids = await vidsP;
        if (vids) {
          this.videos = vids;
          if (this.auto) { this.jump('water', 'clean'); this.loop(0); this.preloadRest(); }
        } else if (this.auto) {
          this.jump('water', 'dmg'); // videos failed: static fallback frame
        }
        return;
      }
      const vidReady = navigator.connection?.saveData === true ? Promise.resolve() : new Promise((res) => {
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
    if (Q.has('novideo') || this.root.classList.contains('stage--cinema')) return null;
    return this.loadVideosNow();
  }
  async loadVideosFirst() {
    const make = heroVideo;
    const keys = Object.keys(TYPES);
    const first = keys[0];
    const [f0, r0] = await Promise.all([make(`/restorationcanada-preview/assets/video/hero-${first}-f.mp4`), make(`/restorationcanada-preview/assets/video/hero-${first}-r.mp4`)]);
    if (!f0 || !r0) return null;
    const out = { [first]: { f: f0, r: r0 } };
    for (const v of [f0, r0]) this.media.insertBefore(v, this.canvas);
    this.root.classList.add('has-video');
    // v11 perf fix: the remaining hero pairs (~9 MB of MP4) no longer stream in the
    // background on load. Each type is fetched on demand via ensureType() when the
    // visitor picks that tab, so first paint costs one 2 MB pair instead of six.
    return out;
  }
  // Load a type's forward + reverse pair once (shared by preload, the loop and tab clicks).
  ensureType(t) {
    if (!this.videos || this.videos[t]) return Promise.resolve();
    if (!this._loading) this._loading = {};
    if (!this._loading[t]) {
      this._loading[t] = (async () => {
        const [f, r] = await Promise.all([heroVideo(`/restorationcanada-preview/assets/video/hero-${t}-f.mp4`), heroVideo(`/restorationcanada-preview/assets/video/hero-${t}-r.mp4`)]);
        if (f && r && this.videos) { this.videos[t] = { f, r }; for (const v of [f, r]) this.media.insertBefore(v, this.canvas); }
        delete this._loading[t];
      })();
    }
    return this._loading[t];
  }
  // Quietly fetch the other two pairs after the first paint so the automatic
  // rotation plays water, fire & smoke and storm with both clips, without a click.
  preloadRest() {
    if (!this.vo) return;
    const start = () => { ['smoke', 'storm'].reduce((p, t) => p.then(() => this.ensureType(t)), Promise.resolve()); };
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2500 }); else setTimeout(start, 1500);
  }
  async loadVideosNow() {
    if (Q.has('novideo')) return null;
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
    // Use the canvas's own on-screen box (it includes the desktop 1.09 CSS zoom),
    // so the bitmap matches the poster image pixel for pixel at every DPR.
    const r = this.vidCanvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (this.vidCanvas.width !== w || this.vidCanvas.height !== h) {
      this.vidCanvas.width = w;
      this.vidCanvas.height = h;
      this.drawCurrentFrame();
    }
  }
  drawCurrentFrame() {
    if (this.activeVideo) this.drawVideoFrame(this.activeVideo);
    else if (this.photoShown) this.drawPhotoFrame(1, 1);
  }
  // one crop rule for the photo and the video, so the handoff never jumps.
  // phones centre the frame; desktop anchors it right, as the page's CSS does
  cropRect(vw, vh, cw, ch, zoom) {
    const s = Math.max(cw / vw, ch / vh) * (zoom || 1);
    const w = vw * s, h = vh * s;
    return { x: isPhone() ? (cw - w) / 2 : cw - w, y: (ch - h) / 2, w, h };
  }
  // draw the clean-room photo with the same crop as the video,
  // optionally faded/zoomed (used for the photo → video reveal)
  drawPhotoFrame(alpha, zoom) {
    if (!this.vidCtx || !this.photo) return;
    const cw = this.vidCanvas.width, ch = this.vidCanvas.height;
    if (!cw || !ch) return;
    const r = this.cropRect(this.photo.naturalWidth, this.photo.naturalHeight, cw, ch, zoom);
    const ctx = this.vidCtx;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(this.photo, r.x, r.y, r.w, r.h);
    ctx.restore();
  }
  drawVideoFrame(v) {
    if (!this.vidCtx || !v || v.readyState < 2 || !v.videoWidth || v.seeking) return;
    const cw = this.vidCanvas.width, ch = this.vidCanvas.height;
    if (!cw || !ch) return;
    const vw = v.videoWidth, vh = v.videoHeight;
    // phones (option 2): video fills the whole hero box (sides cropped, centred)
    // so the tabs, headline, intro and feature list all sit on the picture
    if (isPhone()) { this.vidCtx.fillStyle = '#000'; this.vidCtx.fillRect(0, 0, cw, ch); }
    const r = this.cropRect(vw, vh, cw, ch);
    this.vidCtx.drawImage(v, r.x, r.y, r.w, r.h);
    if (!this.vidCanvas.classList.contains('is-on')) this.vidCanvas.classList.add('is-on');
    // photo → video reveal: the still is the video's own first frame, so it dissolves out
    // over the first painted video frames with no zoom and no visible seam
    if (this.xfade) {
      if (this.xfade.t0 == null) this.xfade.t0 = performance.now();
      const k = Math.min(1, (performance.now() - this.xfade.t0) / this.xfade.dur);
      const e = k * k * (3 - 2 * k);
      if (k >= 1) this.xfade = null;
      else this.drawPhotoFrame(1 - e, 1);
    }
  }
  stopVidLoop() {
    if (this._vidCancel) { try { this._vidCancel(); } catch (e) {} }
    this._vidCancel = null; this._vidRaf = 0; this._vidLoopV = null;
  }
  startVidLoop() {
    const v0 = this.activeVideo;
    if (!v0) return;
    if (this._vidLoopV === v0) return;
    this.stopVidLoop();
    this._vidLoopV = v0;
    const rvfc = typeof v0.requestVideoFrameCallback === 'function';
    if (rvfc) {
      const tick = () => {
        if (this._vidLoopV !== v0) return;
        this.drawVideoFrame(v0);
        this._vidRaf = v0.requestVideoFrameCallback(tick);
        this._vidCancel = () => v0.cancelVideoFrameCallback(this._vidRaf);
      };
      this._vidRaf = v0.requestVideoFrameCallback(tick);
      this._vidCancel = () => v0.cancelVideoFrameCallback(this._vidRaf);
    } else {
      const tick = () => {
        if (this._vidLoopV !== v0) return;
        this.drawVideoFrame(v0);
        this._vidRaf = requestAnimationFrame(tick);
      };
      this._vidRaf = requestAnimationFrame(tick);
      this._vidCancel = () => cancelAnimationFrame(this._vidRaf);
    }
  }
  draw(extra = {}) {
    if (!this.fx || !this.tex) return;
    const T = TYPES[this.type];
    this.fx.pair(this.tex.clean, this.tex[this.type]);
    this.fx.draw({ p: this.p, mode: T.mode, origin: T.origin || [0.5, 0.5], levelMax: T.levelMax || 1.12, ...extra });
  }
  showVideo(v) {
    if (this.vidCtx) {
      if (v && this.activeVideo !== v) this.stopVidLoop();
      this.activeVideo = v;
      if (v) {
        if (this.vo && this.photoShown && !this.xfadeDone) { this.xfade = { t0: null, dur: 1000 }; this.xfadeDone = true; }
        this.sizeVidCanvas();
        this.drawVideoFrame(v);
        this.startVidLoop();
      } else {
        this.stopVidLoop();
      }
      this.root.classList.toggle('vid-on', !!v);
      return;
    }
    $$('.stage__vid', this.media).forEach((x) => x.classList.toggle('is-on', x === v));
    this.root.classList.toggle('vid-on', !!v);
  }
  jump(type, state) {
    this.type = type; this.state = state === 'dmg' ? 'dmg' : 'clean'; this.p = this.state === 'dmg' ? 1 : 0;
    if (this.vo && this.state === 'clean') this.fallback.src = '/restorationcanada-preview/assets/img/hero-water-first.jpg'; // video's own first frame
    else this.fallback.src = `/restorationcanada-preview/assets/img/v10/${this.state === 'dmg' ? TYPES[type].img : 'room-clean'}-1600x900.jpg`;
    if (this.videos && this.videos[type]) {
      const { f } = this.videos[type];
      if (this.state === 'dmg') { f.currentTime = Math.max(0, f.duration - 0.05); this.showVideo(f); }
      else if (this.vo) { if (f.readyState >= 1) f.currentTime = 0; this.showVideo(f); } // phones keep the video frame up so the crop never jumps
      else this.showVideo(null);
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
    if (this.videos && this.videos[this.type]) {
      const v = this.videos[this.type][dir > 0 ? 'f' : 'r'];
      return new Promise((res) => {
        if (v.currentTime > 0) v.currentTime = 0; v.playbackRate = speed;
        // pre-seek the reverse clip so it can start on the frame the damage clip ends on
        const rev = this.videos[this.type].r; if (dir > 0 && rev && rev.currentTime > 0) rev.currentTime = 0;
        const go = () => {
          if (tok !== this.token) return res();
          v.play().then(() => {
            if (tok === this.token) this.showVideo(v);
          }).catch(() => res());
        };
        v.onended = () => {
          v.onended = null;
          if (tok === this.token && dir < 0 && !this.vo) this.showVideo(null);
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
    await this.ensureType(type);
    if (tok !== this.token) return;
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
  kick() { if (this.auto && this.paused) { this.paused = false; this.loop(this.type || 'water'); } }
  // Endless hero rotation: every type plays its forward clip, then its reverse clip,
  // then the next type starts again (water → smoke → storm → water …), on phones and desktop.
  loop(start) {
    const order = ['water', 'smoke', 'storm'];
    const startIndex = typeof start === 'number' ? start : Math.max(0, order.indexOf(start || this.type || 'water'));
    const run = ++this.loopRun;
    this.auto = true; this.paused = false;
    this.token++; this.stopPlayback();
    this.runLoop(run, startIndex);
  }
  async runLoop(run, startIndex) {
    let i = startIndex || 0;
    const order = ['water', 'smoke', 'storm'];
    while (this.auto && run === this.loopRun) {
      if (!this.visible || document.hidden) { this.paused = true; return; }
      const t = order[i % order.length];
      await this.select(t, true); if (!this.auto || run !== this.loopRun) return;
      await this.restore(); if (!this.auto || run !== this.loopRun) return;
      await sleep(900);
      i++;
    }
  }
  // "See it restored": play the current type's reverse clip now, then carry on with the rotation.
  async reverseThenLoop(nextIndex) {
    const run = ++this.loopRun;
    this.auto = true; this.paused = false;
    this.token++; this.stopPlayback();
    await this.restore();
    if (this.auto && run === this.loopRun) this.loop(nextIndex);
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
      this.tex = await Promise.all(FILM.map((f) => this.fx.load(`/restorationcanada-preview/assets/img/v10/${f.img}-1280x720.jpg`)));
      this.root.classList.add('gl-ready');
    } catch (e) { window.__pl.errors.push('film gl: ' + e.message); this.fx = null; }
    if (!Q.has('novideo') && !LITE_MEDIA()) {
      // v11 perf fix: the three scrubbed film clips (~7.5 MB) used to download on page
      // load, long before the process section was even near the viewport. Defer until
      // the film root is within ~1.5 viewports of the viewport.
      const preloadFilm = () => Promise.all(['mitigate', 'rebuild', 'finish'].map((k) => this.loadVideo(k)));
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { io.disconnect(); preloadFilm(); }
      }, { rootMargin: '150% 0px 150% 0px' });
      io.observe(this.root);
    }
    this.resize(); addEventListener('resize', () => this.resize());
    this.curve = $('[data-ov-curve]', this.root); this.curveLen = this.curve.getTotalLength();
    gsap.set(this.curve, { strokeDasharray: this.curveLen, strokeDashoffset: this.curveLen });
    this.reads = $$('[data-read]', this.root).map((b) => ({ b, v: +b.dataset.read, layer: b.closest('[data-ov-layer]').dataset.ovLayer }));
    this.pct = $('[data-ov-pct]', this.root); this.dayTag = $('[data-ov-day]', this.root);
    this.ok = $('[data-ov-ok]', this.root); this.done = $('[data-ov-done]', this.root); this.ticks = $$('[data-ov-tick]', this.root);
    this.wetline = $('[data-ov-wetline]', this.root);
    const stage = $('[data-process]');
    const grid = stage ? ($('.process__pin', stage) || stage) : null;
    this.steps.forEach((st) => st.addEventListener('click', () => {
      const trig = this.trigger; if (!trig) return;
      const i = +st.dataset.step; const y = trig.start + (trig.end - trig.start) * [0.12, 0.45, 0.66, 0.99][i];
      lenis ? lenis.scrollTo(y, { duration: 1.4 }) : scrollTo({ top: y, behavior: 'smooth' });
    }));
    const len = () => VH() * (MOBILE() ? 3 : 4);
    const hdr = () => (document.querySelector('.ft-header')?.offsetHeight || (MOBILE() ? 70 : 126));
    // Desktop pins the whole block (heading + steps + film) so the title stays visible.
    // Mobile pins only the steps/film grid so the heading can scroll away and the grid fits.
    const triggerEl = MOBILE() ? grid : stage;
    const pinEl = MOBILE() ? grid : stage;
    this.trigger = ScrollTrigger.create({
      trigger: triggerEl, start: () => 'top top+=' + (MOBILE() ? hdr() : hdr() + 8), end: () => '+=' + len(), pin: pinEl, pinSpacing: true,
      onUpdate: (st) => this.set(st.progress), refreshPriority: 2,
      onToggle: (self) => document.body.classList.toggle('process-pinned', self.isActive),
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
    const fi = s < 0.25 ? 0 : s < 0.5 ? 1 : s < 0.75 ? 2 : s < 0.89 ? 3 : 4;
    if (this.day.dataset.i !== String(fi)) { this.day.dataset.i = fi; this.day.textContent = FILM[fi].day; this.fallback.src = `/restorationcanada-preview/assets/img/v10/${FILM[fi].img}-1280x720.jpg`; }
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

/* ---------------------------------------------------------------- assessment form */
function initForm() {
  $$('[data-assess]').forEach((f) => { bindAssess(f); bindPhotos(f); });
}
function bindPhotos(f) {
  const input = $('[data-photo-input]', f); if (!input) return;
  const list = $('[data-photo-list]', f), err = $('[data-photo-err]', f);
  const MAX_FILES = 3, MAX_SIZE = 5 * 1024 * 1024;
  let chosen = [], urls = [];
  const showErr = (msg) => { if (!err) return; err.textContent = msg || ''; err.hidden = !msg; };
  const clearUrls = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; };
  const sync = () => {
    const dt = new DataTransfer();
    chosen.forEach((file) => dt.items.add(file));
    input.files = dt.files;
  };
  const render = () => {
    clearUrls();
    if (!list) return;
    list.innerHTML = '';
    list.hidden = chosen.length === 0;
    chosen.forEach((file, i) => {
      const li = document.createElement('li');
      const img = document.createElement('img');
      const url = URL.createObjectURL(file); urls.push(url);
      img.src = url; img.alt = '';
      const name = document.createElement('span'); name.textContent = file.name;
      const rm = document.createElement('button'); rm.type = 'button'; rm.setAttribute('aria-label', `Remove ${file.name}`); rm.innerHTML = '&times;';
      rm.addEventListener('click', () => { chosen.splice(i, 1); sync(); render(); });
      li.append(img, name, rm); list.append(li);
    });
  };
  input.addEventListener('change', () => {
    const picked = [...input.files];
    showErr('');
    if (picked.length > MAX_FILES) { showErr('Add up to 3 photos.'); input.value = ''; return; }
    if (picked.some((file) => !file.type.startsWith('image/'))) { showErr('Only image files are allowed.'); input.value = ''; return; }
    if (picked.some((file) => file.size > MAX_SIZE)) { showErr('Each photo must be 5 MB or less.'); input.value = ''; return; }
    chosen = picked; sync(); render();
  });
  f.addEventListener('reset', () => { chosen = []; showErr(''); clearUrls(); if (list) { list.innerHTML = ''; list.hidden = true; } });
}
const ASSESS_RULES = {
  name: [(v) => v.length >= 2, 'Please enter your name.'],
  phone: [(v) => v.replace(/\D/g, '').length >= 10, 'Enter a 10-digit number.'],
  email: [(v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'Enter a valid email.'],
};
function bindAssess(f) {
  const err = $('[data-assess-err]', f);
  const check = (n) => {
    const i = $(`[name="${n}"]`, f);
    const [ok, msg] = ASSESS_RULES[n];
    const valid = ok(i.value.trim());
    i.closest('.f').classList.toggle('is-bad', !valid);
    i.setAttribute('aria-invalid', String(!valid));
    const note = $(`[data-err-for="${n}"]`, f);
    if (note) { note.textContent = valid ? '' : msg; note.hidden = valid; }
    return valid;
  };
  const rules = Object.keys(ASSESS_RULES).filter((n) => $(`[name="${n}"]`, f));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bad = rules.filter((n) => !check(n));
    if (bad.length) { const i = $(`[name="${bad[0]}"]`, f); i.focus(); if (!CALM) gsap.fromTo(i.closest('.f'), { x: -8 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, .3)' }); return; }
    const btn = $('button[type="submit"]', f);
    btn.disabled = true; err.hidden = true;
    let message = '';
    try {
      const res = await fetch('/restorationcanada-preview/api/v10-contact', { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) message = data.message || 'We could not send your request.';
    } catch { message = 'We could not send your request.'; }
    if (message) {
      btn.disabled = false;
      err.textContent = `${message} Call (416) 639-1722.`;
      err.hidden = false;
      // v11: in the bottom sheet the error sits at the top of the scrolling field area,
      // so bring it into view — otherwise it is silently off-screen.
      err.scrollIntoView({ block: 'center', behavior: CALM ? 'auto' : 'smooth' });
      return;
    }
    const done = $('[data-assess-done]', f); done.hidden = false; btn.hidden = true; f.classList.add('is-done');
    if (!CALM) {
      gsap.fromTo(done, { opacity: 0 }, { opacity: 1, duration: 0.4 });
      const c = $('circle', done), p = $('path', done);
      [c, p].forEach((el) => { const l = el.getTotalLength(); gsap.fromTo(el, { strokeDasharray: l, strokeDashoffset: l }, { strokeDashoffset: 0, duration: 0.8, ease: 'power2.out', delay: el === p ? 0.4 : 0 }); });
      gsap.from(done.querySelectorAll('b, span'), { y: 12, opacity: 0, stagger: 0.08, delay: 0.5, duration: 0.6, ease: 'plumb' });
    }
  });
  $$('input, textarea', f).forEach((i) => i.addEventListener('input', () => {
    if (rules.includes(i.name) && i.closest('.f')?.classList.contains('is-bad')) check(i.name);
  }));
}

/* ---------------------------------------------------------------- mobile bottom sheets (reviews, postal code, callback) */
// One standard sheet: opens above the page while the action bar remains accessible,
// and closes with the X, a tap on the dimmed page, Escape, a swipe down or the phone's Back button.
function initSheet() {
  const sheets = $$('[data-sheet]'); if (!sheets.length) return;
  const FIELD = 'input:not([type=radio]):not([type=checkbox]):not([type=hidden]), textarea, select';
  let active = null, trigger = null;
  // Size the sheet to the part of the screen that is really visible (iPhone Safari toolbar, keyboard)
  const vv = window.visualViewport;
  const fit = () => {
    if (!active || !MOBILE_SHEET()) return;
    // Use the visual viewport so the sheet tracks browser chrome and the on-screen keyboard.
    const visible = Math.max(0, Math.min(vv ? vv.height : innerHeight, document.documentElement.clientHeight || innerHeight));
    active.style.top = Math.max(0, vv ? Math.round(vv.offsetTop) : 0) + 'px';
    active.style.height = Math.round(visible) + 'px';
  };
  let fieldTimer = 0;
  const keepFocusedFieldVisible = () => {
    clearTimeout(fieldTimer);
    fieldTimer = setTimeout(() => {
      const el = document.activeElement;
      if (!active || !MOBILE_SHEET() || !el.matches?.(FIELD)) return;
      fit();
      const body = el.closest('.ft-sheet__body'); if (!body) return;
      const scroller = $('.assess__scroll', body) || body;
      const b = scroller.getBoundingClientRect(), r = el.getBoundingClientRect();
      const foot = $('.assess__foot', body), bottom = foot ? foot.getBoundingClientRect().top : b.bottom;
      if (r.top < b.top + 8) scroller.scrollTop += r.top - b.top - 8;
      else if (r.bottom > bottom - 8) scroller.scrollTop += r.bottom - bottom + 8;
    }, 140);
  };
  vv?.addEventListener('resize', () => { fit(); keepFocusedFieldVisible(); });
  vv?.addEventListener('scroll', fit);
  addEventListener('resize', () => setTimeout(() => { fit(); keepFocusedFieldVisible(); }, 120));
  addEventListener('orientationchange', () => setTimeout(fit, 250));

  // Keep a focused field clear of the submit footer as the keyboard resizes the visual viewport.
  sheets.forEach((s) => s.addEventListener('focusin', (e) => {
    if (MOBILE_SHEET() && e.target.matches?.(FIELD)) keepFocusedFieldVisible();
  }));

  // After a sent request, reopening the sheet shows a fresh form
  const resetDone = (sheet) => {
    const form = $('[data-assess]', sheet), done = form && $('[data-assess-done]', form);
    if (!done || done.hidden) return;
    form.reset(); form.classList.remove('is-done'); done.hidden = true;
    const btn = $('button[type="submit"]', form); btn.hidden = false; btn.disabled = false;
  };

  const lock = (on) => {
    document.body.style.overflow = on ? 'hidden' : '';
    document.body.classList.toggle('sheet-open', on);
    if (on) lenis?.stop(); else lenis?.start();
  };

  const open = (name, from) => {
    const sheet = sheets.find((s) => s.dataset.sheet === name); if (!sheet || sheet === active) return;
    if (active) {                                // switching sheets: keep scroll lock, history entry and focus return
      active.classList.remove('is-open', 'is-closing');
      active.style.top = active.style.height = '';
    } else {
      trigger = from || document.activeElement;
      lock(true);
      history.pushState({ ftSheet: true }, '');  // phone Back button closes the sheet instead of leaving the page
    }
    active = sheet;
    sheet.classList.remove('is-closing', 'is-dragged');
    sheet.classList.add('is-open');
    const body = $('.ft-sheet__body', sheet); if (body) body.scrollTop = 0;
    const scroller = body && $('.assess__scroll', body); if (scroller) scroller.scrollTop = 0;
    fit();
    setTimeout(fit, 350);   // keyboard/browser-chrome settle on real phones
    // Focus the dialog itself: screen readers announce it, and phones do not throw the keyboard up
    $('.ft-sheet__panel', sheet)?.focus({ preventScroll: true });
  };

  const close = (viaHistory) => {
    if (!active) return;
    const sheet = active, panel = $('.ft-sheet__panel', sheet);
    active = null;
    if (viaHistory !== true && history.state?.ftSheet) history.back();
    sheet.classList.add('is-closing');
    const finish = () => {
      sheet.classList.remove('is-open', 'is-closing', 'is-dragged');
      sheet.style.top = sheet.style.height = '';
      panel.style.transform = panel.style.transition = '';
      resetDone(sheet);
    };
    if (CALM) finish(); else setTimeout(finish, 230);
    lock(false);
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    trigger = null;
  };
  closeActiveSheet = close;
  addEventListener('popstate', () => close(true));

  $$('[data-sheet-open]').forEach((a) => a.addEventListener('click', (e) => {
    if (!MOBILE_SHEET()) return;               // desktop keeps the in-page sections
    e.preventDefault(); closeMenu(); open(a.dataset.sheetOpen, a);
  }));

  sheets.forEach((sheet) => {
    const panel = $('.ft-sheet__panel', sheet);
    $$('[data-sheet-close]', sheet).forEach((el) => el.addEventListener('click', () => close()));
    // Swipe down on the handle or title: the sheet follows the finger, closes past a threshold, springs back otherwise
    $$('[data-sheet-drag]', sheet).forEach((h) => {
      let y0 = null, dy = 0, t0 = 0;
      h.addEventListener('touchstart', (e) => {
        if (e.target.closest('button, a')) return;
        y0 = e.touches[0].clientY; dy = 0; t0 = performance.now();
        sheet.classList.add('is-dragged'); panel.style.transition = 'none';
      }, { passive: true });
      h.addEventListener('touchmove', (e) => {
        if (y0 === null) return;
        dy = Math.max(0, e.touches[0].clientY - y0);
        panel.style.transform = `translateY(${dy}px)`;
      }, { passive: true });
      const end = () => {
        if (y0 === null) return;
        const fast = dy > 30 && dy / (performance.now() - t0) > 0.5;
        y0 = null;
        if (dy > Math.min(120, panel.offsetHeight * 0.25) || fast) {
          panel.style.transition = 'transform .22s ease-in';
          panel.style.transform = 'translateY(100%)';
          close();
        } else {
          panel.style.transition = 'transform .25s cubic-bezier(.22,.9,.2,1)';
          panel.style.transform = '';
        }
      };
      h.addEventListener('touchend', end);
      h.addEventListener('touchcancel', end);
    });
  });

  // Escape closes; keep Tab navigation within the sheet and persistent action bar.
  addEventListener('keydown', (e) => {
    if (!active) return;
    if (e.key === 'Escape') { close(); return; }
    if (e.key !== 'Tab') return;
    const visible = (root) => $$('a[href], button:not([disabled]), input:not([tabindex="-1"]), textarea, select', root)
      .filter((el) => el.getClientRects().length && !el.closest('[hidden]') && !(el.type === 'radio' && !el.checked && $(`input[name="${el.name}"]:checked`, root)));
    const items = [...visible(active), ...visible($('.ft-actionbar') || document.createDocumentFragment())];
    if (!items.length) return;
    const i = items.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); items.at(-1).focus(); }
    else if (!e.shiftKey && (i < 0 || i === items.length - 1)) { e.preventDefault(); items[0].focus(); }
  });
  addEventListener('resize', () => { if (!MOBILE_SHEET()) close(); });

  // ZIP search sheet: sanitises input and defers coverage to a phone call (no live lookup)
  const zs = $('[data-zip-search]');
  if (zs) {
    const input = $('input', zs), out = $('[data-zip-search-out]', zs), actions = $('[data-zip-actions]', zs);
    input.addEventListener('input', () => { input.value = input.value.replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 10).toUpperCase(); });
    zs.addEventListener('submit', (e) => {
      e.preventDefault();
      const code = input.value.trim();
      if (code.length < 3) { out.textContent = 'Enter your postal code.'; actions.hidden = true; input.focus(); return; }
      input.blur();                              // drop the keyboard so the next steps are visible
      out.textContent = `Call (416) 639-1722 and we’ll confirm service to ${code}.`;
      actions.hidden = false;
    });
    $('[data-zip-callback]', zs)?.addEventListener('click', () => {
      const code = input.value.trim();
      const addr = $('#s-f-addr'); if (addr && code) addr.value = code;
      open('callback');
    });
  }
}
const MOBILE_SHEET = () => innerWidth < 768;

/* ---------------------------------------------------------------- mobile action bar */
// Highlights the tab for the section on screen; the action bar stays present while the keyboard is up.
function initTabbar() {
  const bar = $('.ft-actionbar'); if (!bar) return;
  const tabs = $$('a[data-tab]', bar).map((a) => [a, $(a.dataset.tab)]).filter(([, s]) => s);
  let raf = 0;
  const update = () => {
    raf = 0;
    const line = innerHeight * 0.4;
    const hit = tabs.find(([, s]) => { const r = s.getBoundingClientRect(); return r.top <= line && r.bottom > line; });
    tabs.forEach(([a]) => {
      const on = hit?.[0] === a;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  addEventListener('resize', () => { if (!raf) raf = requestAnimationFrame(update); });
  update();

  const FIELD = 'input:not([type=radio]):not([type=checkbox]):not([type=hidden]):not([type=submit]), textarea, select';
  // v11 fix: the bar stays fixed at the bottom of the screen. We only track whether the
  // on-screen keyboard is open (body.kb-open) so the sheet can use a compact header.
  // An earlier version also lifted the bar with the keyboard; on Android that pushed
  // the bar to the top of the screen and left a gap under the sheet showing the page.
  let baseH = Math.max(innerHeight, document.documentElement.clientHeight || 0);
  const syncKeyboardOffset = () => {
    const vv = window.visualViewport;
    const fieldFocused = document.activeElement?.matches?.(FIELD);
    if (!fieldFocused) baseH = Math.max(innerHeight, document.documentElement.clientHeight || 0);
    const visibleH = vv ? Math.min(vv.height, innerHeight) : innerHeight;
    const keyboardOpen = !!fieldFocused && baseH - visibleH > 120;
    document.body.classList.toggle('kb-open', keyboardOpen);
  };
  const vv = window.visualViewport;
  vv?.addEventListener('resize', syncKeyboardOffset);
  vv?.addEventListener('scroll', syncKeyboardOffset);
  addEventListener('resize', syncKeyboardOffset);
  document.addEventListener('focusin', (e) => {
    if (e.target.matches?.(FIELD)) syncKeyboardOffset();
  });
  document.addEventListener('focusout', () => setTimeout(() => {
    if (!document.activeElement?.matches?.(FIELD)) baseH = Math.max(innerHeight, document.documentElement.clientHeight || 0);
    syncKeyboardOffset();
  }, 80));
}

/* ---------------------------------------------------------------- plumb-bob scroll indicator */
// Hide the floating review pill while the footer is on screen so it never covers footer text.
function initRevPill() {
  const pill = $('.ft-revpill'), footer = $('.ft-footer');
  if (!pill || !footer || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(([e]) => pill.classList.toggle('is-away', e.isIntersecting), { rootMargin: '0px 0px -60px 0px' }).observe(footer);
}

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
  gsap.from('.stage:not(.stage--cinema)', { clipPath: 'inset(8% 6% 8% 6% round 32px)', scale: 1.04, duration: 1.6, ease: 'swoop', delay: 0.1 });
  gsap.from('.hdr > *', { y: -20, opacity: 0, stagger: 0.06, duration: 0.9, ease: 'plumb', delay: 0.2 });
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
  initRoutes(); initLanes(); initFaq(); initWork(); initForm(); initSheet(); initTabbar(); initMagnetic(); initSos(); initPlumb(); initRevPill();
  await Promise.all([hero.init(), film.init(), svc.init()]);
  ScrollTrigger.refresh();
  window.__pl.ready = true;
})().catch((e) => { window.__pl.errors.push('boot: ' + e.message); console.error(e); });
