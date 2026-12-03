// Plumbline transition engine: one WebGL program, many "damage / restore" transitions between two images.
// Modes: water (line rises from the floor), smoke (front banks down from the ceiling), storm (burst from a point),
// wipe (diagonal sponge wipe), dry (moisture-map dissolve), build (drywall panels), boards (board-up slats),
// sparkle (item-by-item clean), fade.
export const MODES = { water: 0, smoke: 1, storm: 2, wipe: 3, dry: 4, build: 5, boards: 6, sparkle: 7, fade: 8 };

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uA, uB;
uniform vec2 uScaleA, uScaleB;   // cover-fit scale per texture
uniform float uP, uT, uMode, uAspect, uLevelMax, uHold;
uniform vec2 uOrigin;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= .5; } return v; }
vec3 A(vec2 uv) { return texture2D(uA, (uv - .5) * uScaleA + .5).rgb; }
vec3 B(vec2 uv) { return texture2D(uB, (uv - .5) * uScaleB + .5).rgb; }
float bell(float p) { return sin(3.14159 * clamp(p, 0., 1.)); }

float rain(vec2 uv, float t) {
  float r = 0.;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    vec2 q = vec2(uv.x * uAspect + uv.y * .32, uv.y) * vec2(70. + fi * 40., 2.2 + fi);
    q.y += t * (7. + fi * 3.);
    vec2 c = floor(q), f = fract(q);
    float on = step(.86, hash(c + fi * 7.));
    float len = hash(c + 3.1) * .5 + .3;
    r += on * smoothstep(.0, .04, f.y) * (1. - smoothstep(len * .7, len, f.y)) * (1. - smoothstep(.03, .14, abs(f.x - .5)));
  }
  return r;
}

void main() {
  vec2 uv = vUv;
  float p = uP;
  vec3 col;
  int m = int(uMode + .5);

  if (m == 0) {                              // WATER: B shows below a rising, rippling line
    float lvl = mix(-.06, uLevelMax, p);
    float wave = .009 * sin(uv.x * 15. + uT * 2.3) + .005 * sin(uv.x * 37. - uT * 3.4) + .03 * (fbm(vec2(uv.x * 2.6, uT * .25)) - .5);
    float d = uv.y - (lvl + wave);
    float below = 1. - smoothstep(-.0025, .0025, d);
    float band = (1. - smoothstep(0., .14, -d)) * below;
    vec2 off = vec2(.010 * sin(uv.y * 90. + uT * 3.2 + uv.x * 8.), .006 * cos(uv.x * 70. + uT * 2.4)) * band;
    vec3 a = A(uv), b = B(uv + off);
    float wick = exp(-max(d, 0.) * 48.) * (1. - below) * .2 * smoothstep(0., .08, p) * (1. - smoothstep(.85, 1., p));
    a *= 1. - wick;
    float above = uLevelMax < 1. ? smoothstep(.7, 1., p) * (1. - below) : 0.;
    col = mix(mix(a, B(uv), above), b, below);
    float ca = pow(abs(sin(uv.x * 28. + fbm(uv * 6. + uT * .35) * 6.) * sin(uv.y * 22. + fbm(uv * 5. - uT * .3) * 6.)), 7.);
    col += ca * .09 * band * bell(p * 1.05);
    float hl = exp(-abs(d) * 230.) * .5 * smoothstep(0., .04, p) * (1. - smoothstep(.9, 1., p));
    col += vec3(.86, .93, 1.) * hl;
  }
  else if (m == 1) {                         // SMOKE: B revealed from the ceiling down under rolling soot
    float n = fbm(vec2(uv.x * 3.2, uv.y * 2.4 + uT * .22));
    float front = mix(-.3, 1.3, p);
    float dd = (1. - uv.y) - front + (n - .5) * .38;
    float rev = 1. - smoothstep(-.035, .035, dd);
    col = mix(A(uv), B(uv), rev);
    float sm = fbm(uv * vec2(3.6, 2.8) + vec2(uT * .05, -uT * .16) + n * 1.6);
    float dens = exp(-pow(dd * 5.2, 2.)) * smoothstep(.32, .8, sm) * .82 * bell(p * 1.08);
    col = mix(col, vec3(.085, .08, .075), dens);
    col += vec3(1., .42, .14) * exp(-pow(dd * 16., 2.)) * .16 * bell(p) * smoothstep(.45, .9, sm);
    col = mix(col, col * vec3(1.02, .98, .93), .25 * bell(p));
  }
  else if (m == 2) {                         // STORM: burst from a point, rain + lightning
    vec2 q = (uv - uOrigin) * vec2(uAspect, 1.);
    float r = length(q), ang = atan(q.y, q.x);
    float jag = (fbm(vec2(ang * 2.2 + 4., r * 3.)) - .5) * .5 + (noise(vec2(ang * 18., 2.)) - .5) * .06;
    float dd = r + jag * (.3 + r * .5) - p * 2.2;
    float rev = 1. - smoothstep(-.02, .02, dd);
    col = mix(A(uv), B(uv), rev);
    col += vec3(.9, .95, 1.) * exp(-pow(dd * 45., 2.)) * .35 * bell(p);
    float rn = rain(uv, uT) * (.22 * bell(p * 1.02) + .12 * uHold);
    col = mix(col, vec3(.86, .9, .95), rn * .7);
    float flash = exp(-pow((p - .1) * 28., 2.)) * .55 + exp(-pow((p - .2) * 45., 2.)) * .3;
    col += flash * vec3(.8, .86, 1.);
  }
  else if (m == 3) {                         // WIPE: diagonal sponge wipe with streaks
    float x = uv.x + (uv.y - .5) * .3;
    float front = mix(-.4, 1.4, p);
    float streak = (noise(vec2(uv.y * 70., 1.)) - .5) * .045 + (fbm(vec2(uv.y * 7., 2.)) - .5) * .09;
    float dd = x - front + streak;
    float rev = 1. - smoothstep(-.008, .008, dd);
    vec3 a = A(uv);
    a *= 1. - exp(-max(dd, 0.) * 22.) * (1. - rev) * .28 * bell(p);
    col = mix(a, B(uv), rev);
    col += exp(-pow((dd + .018) * 38., 2.)) * .32 * bell(p);
  }
  else if (m == 4) {                         // DRY: moisture-map dissolve (blue patches shrink)
    float n = fbm(uv * vec2(3.2, 2.3) + 3.1);
    float th = mix(-.12, 1.12, p);
    float dd = n - th;
    float rev = 1. - smoothstep(-.02, .02, dd);
    col = mix(A(uv), B(uv), rev);
    float wet = smoothstep(0., .22, dd);
    vec3 cmap = mix(vec3(.3, .75, 1.), vec3(.06, .2, .72), wet);
    float ov = (1. - rev) * .62 * smoothstep(0., .12, p) * (1. - smoothstep(.86, 1., p));
    col = mix(col, col * .45 + cmap * .62, ov);
    col += vec3(.7, .92, 1.) * exp(-pow(dd * 55., 2.)) * .4 * bell(p);
  }
  else if (m == 5) {                         // BUILD: drywall panels go up bottom-first
    vec2 g = vec2(7., 4.);
    vec2 cell = floor(uv * g), f = fract(uv * g);
    float delay = (cell.y / g.y) * .42 + hash(cell) * .16;
    float local = clamp((p - delay) / .38, 0., 1.);
    local = 1. - pow(1. - local, 3.);
    float rev = step(f.y, local);
    vec3 b = B(uv);
    b = mix(b, vec3(.95, .94, .91), (1. - local) * .55 * rev);
    col = mix(A(uv), b, rev);
    float grid = (1. - smoothstep(0., .012, min(f.x, f.y))) * bell(p) * .5;
    col = mix(col, vec3(1.), grid);
    col += vec3(1.) * exp(-pow((f.y - local) * 60., 2.)) * .35 * step(.001, local) * (1. - step(.999, local));
  }
  else if (m == 6) {                         // BOARDS: slats slide in from alternating sides
    float nb = 5.;
    float bi = floor(uv.y * nb);
    float delay = (nb - 1. - bi) / nb * .38;
    float local = clamp((p - delay) / .55, 0., 1.);
    local = 1. - pow(1. - local, 3.);
    float x = mod(bi, 2.) < .5 ? uv.x : 1. - uv.x;
    float dd = x - local;
    float rev = 1. - step(0., dd);
    col = mix(A(uv), B(uv), rev);
    col *= 1. - .4 * exp(-max(dd, 0.) * 55.) * (1. - rev) * step(.001, local) * (1. - step(.999, local));
    float seam = 1. - smoothstep(0., .006, abs(fract(uv.y * nb) - .002));
    col = mix(col, vec3(.1), seam * .5 * bell(p));
  }
  else if (m == 7) {                         // SPARKLE: item-by-item clean circles + glints
    float rev = 0., glint = 0.;
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      vec2 c = vec2(.1 + hash(vec2(fi, 1.3)) * .8, .15 + hash(vec2(fi, 7.1)) * .7);
      float local = clamp((p - fi / 7. * .5) / .5, 0., 1.);
      float r = local * .6;
      vec2 q = (uv - c) * vec2(uAspect, 1.);
      float d = length(q) + (fbm(q * 6. + fi) - .5) * .07;
      rev = max(rev, 1. - smoothstep(r - .012, r + .012, d));
      glint += exp(-pow((d - r) * 70., 2.)) * step(.001, local) * (1. - local);
      vec2 s = abs(q) * vec2(1., 1.);
      glint += (exp(-s.x * 260.) * exp(-s.y * 18.) + exp(-s.y * 260.) * exp(-s.x * 18.)) * bell(local) * .8;
    }
    rev = max(rev, smoothstep(.85, 1., p));
    col = mix(A(uv), B(uv), rev) + glint * .3;
  }
  else {                                     // FADE with a soft zoom
    float e = smoothstep(0., 1., p);
    col = mix(A((uv - .5) * (1. - .02 * e) + .5), B((uv - .5) * (1. + .02 * (1. - e)) + .5), e);
  }
  gl_FragColor = vec4(col, 1.);
}`;

export class Fx {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: !!opts.preserve, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl');
    this.gl = gl;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr); this.pr = pr;
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'aPos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const n of ['uA', 'uB', 'uScaleA', 'uScaleB', 'uP', 'uT', 'uMode', 'uAspect', 'uLevelMax', 'uHold', 'uOrigin']) this.u[n] = gl.getUniformLocation(pr, n);
    gl.uniform1i(this.u.uA, 0); gl.uniform1i(this.u.uB, 1);
    this.tex = new Map();
    this.a = null; this.b = null;
    this.w = 1; this.h = 1;
  }
  // Load (or reuse) a texture for a URL or an already-loaded image/video element.
  load(src) {
    if (this.tex.has(src)) return this.tex.get(src);
    const p = new Promise((res, rej) => {
      const im = new Image(); im.decoding = 'async';
      im.onload = () => res(this._upload(im)); im.onerror = rej; im.src = src;
    });
    this.tex.set(src, p);
    return p;
  }
  _upload(el, t) {
    const gl = this.gl;
    t = t || { t: gl.createTexture() };
    gl.bindTexture(gl.TEXTURE_2D, t.t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, el);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    t.w = el.videoWidth || el.naturalWidth || el.width; t.h = el.videoHeight || el.naturalHeight || el.height;
    return t;
  }
  // Keep a video frame texture fresh (used for Kling clips).
  videoTex(video, key) {
    let t = this.tex.get(key);
    if (!t || t instanceof Promise) { t = { t: this.gl.createTexture() }; this.tex.set(key, t); }
    if (video.readyState >= 2) this._upload(video, t);
    return t;
  }
  pair(a, b) { this.a = a; this.b = b; }
  size(w, h, dpr = Math.min(devicePixelRatio || 1, 2)) {
    const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr));
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.w = W; this.h = H;
  }
  _scale(t, vw, vh) {
    const ca = vw / vh, ia = t.w / t.h;
    return ca > ia ? [1, ia / ca] : [ca / ia, 1];
  }
  // Draw into a sub-rect (w,h in device px) starting at the canvas' bottom-left; defaults to the whole canvas.
  draw({ p = 0, mode = 'fade', t = performance.now() / 1000, origin = [.5, .5], levelMax = 1.12, hold = 0, vw, vh } = {}) {
    const gl = this.gl; if (!this.a || !this.b) return;
    vw = vw || this.w; vh = vh || this.h;
    gl.viewport(0, 0, vw, vh);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.a.t);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.b.t);
    gl.uniform2fv(this.u.uScaleA, this._scale(this.a, vw, vh));
    gl.uniform2fv(this.u.uScaleB, this._scale(this.b, vw, vh));
    gl.uniform1f(this.u.uP, p); gl.uniform1f(this.u.uT, t);
    gl.uniform1f(this.u.uMode, typeof mode === 'number' ? mode : MODES[mode] ?? 8);
    gl.uniform1f(this.u.uAspect, vw / vh); gl.uniform1f(this.u.uLevelMax, levelMax); gl.uniform1f(this.u.uHold, hold);
    gl.uniform2fv(this.u.uOrigin, origin);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
