// The home page's hero: real designs made with the kit, turning on a ring seen through a wide
// lens. A vanilla port of "Warp Carousel" by Louis Studios (studios.lou15.com, shared on
// 21st.dev): the ring geometry, spin curve, WebGL lens and Canvas 2D fallback are theirs,
// re-typed without React (its Canvas 2D fallback replaced by a CSS 3D ring); the cards here are approved gallery flyers (4:5, the card's own
// shape) instead of painted stat cards. Page chrome only: it never becomes a PDF or an image.
//
// Progressive: the server writes a still fan of the same flyers (the no-script view). With
// WebGL 2 on a real GPU, this module puts the lens over it; without one, or on a device that
// cannot hold the frame rate, it turns the fan's own figures on the same ring with CSS 3D. Autoplay
// pauses off screen, on hover and focus, from the pause button, and never starts under
// prefers-reduced-motion, where a change is a short cross-fade instead of a spin.

/* ------------------------------------------------------------------ geometry (from the reference) */

const CW = 256;
const CH = 320;
const CR = 12;
const FOCAL = 734.103;
const G = {
  qA: 0.46401, XLA: 165.774, zA: 35.354, psiA: 1.44638, a1: 1.31454, a2: 1.10948,
  qB: 0.74999, XB: 204.525, ZB: 355.405, bB: 0.69311, bE: 0.04614, vC: 203.134,
  aC: 229.260, kB: 0.01087, bP: 0.99129, qPR: 1.01828, bPL: 1.00920, qPL: 1.07139,
};

/** Pose of a card at ring offset q (0 front, +1 right, -1 left): centre x, depth behind the front plane, yaw. */
function poseAt(q0) {
  let q = q0;
  if (Math.abs(q) < 1) q -= G.kB * Math.sin(Math.PI * q) ** 2;
  const s = q < 0 ? -1 : 1;
  const a = Math.abs(q);
  const half = CW / 2;
  if (a <= G.qA) {
    const t = a / G.qA;
    const xl = -half + (G.XLA + half) * Math.pow(t, G.a1);
    const zl = G.zA * t ** 4;
    const psi = G.psiA * Math.pow(t, G.a2);
    return [s * (xl + half * Math.cos(psi)), zl + half * Math.sin(psi), s * psi];
  }
  const dXL = ((G.XLA + half) * G.a1) / G.qA;
  const dZL = (G.zA * 4) / G.qA;
  const dps = (G.psiA * G.a2) / G.qA;
  let Hx;
  let Hz;
  if (a <= G.qB) {
    const L = G.qB - G.qA;
    const t = (a - G.qA) / L;
    const hx = G.XLA + CW * Math.cos(G.psiA);
    const hz = G.zA + CW * Math.sin(G.psiA);
    const dhx = dXL - CW * Math.sin(G.psiA) * dps;
    const dhz = dZL + CW * Math.cos(G.psiA) * dps;
    const h00 = 2 * t ** 3 - 3 * t ** 2 + 1;
    const h10 = t ** 3 - 2 * t ** 2 + t;
    const h01 = -2 * t ** 3 + 3 * t ** 2;
    const h11 = t ** 3 - t ** 2;
    Hx = h00 * hx + h10 * L * dhx * G.bB + h01 * G.XB + h11 * L * G.vC * G.bE;
    Hz = h00 * hz + h10 * L * dhz * G.bB + h01 * G.ZB;
  } else {
    const d = a - G.qB;
    Hx = G.XB + G.vC * d + G.aC * d * d;
    Hz = G.ZB;
  }
  const qP = s < 0 ? G.qPL : G.qPR;
  const bP = s < 0 ? G.bPL : G.bP;
  const LP = qP - G.qA;
  const tp = Math.min(1, (a - G.qA) / LP);
  const psi = (2 * tp ** 3 - 3 * tp ** 2 + 1) * G.psiA + (tp ** 3 - 2 * tp ** 2 + tp) * LP * dps * bP + (-2 * tp ** 3 + 3 * tp ** 2) * Math.PI;
  return [s * (Hx - half * Math.cos(psi)), Hz - half * Math.sin(psi), s * psi];
}

/* Spin curve: ring progress over one step, in reference frames (30 fps). */
const TK = [0, 3, 6, 8, 10, 11, 12, 13, 14, 16, 18, 21, 25, 30, 36, 45, 55, 70, 88, 110];
const TB = [0, 0.02175, 0.12069, 0.22549, 0.35493, 0.43254, 0.51436, 0.5952, 0.6751, 0.83199, 0.9709, 1.12669, 1.27958, 1.40975, 1.53561, 1.68385, 1.79183, 1.89191, 1.95233, 2];
const DRIFT = 0.06511;
const STEP_FRAMES = 110;

const SLOPES = (() => {
  const n = TK.length;
  const h = TK.slice(1).map((x, i) => x - TK[i]);
  const dl = h.map((hi, i) => (TB[i + 1] - TB[i]) / hi);
  const d = new Array(n).fill(0);
  for (let k = 1; k < n - 1; k++) {
    if (dl[k - 1] * dl[k] <= 0) d[k] = 0;
    else {
      const w1 = 2 * h[k] + h[k - 1];
      const w2 = h[k] + 2 * h[k - 1];
      d[k] = (w1 + w2) / (w1 / dl[k - 1] + w2 / dl[k]);
    }
  }
  const v = (dl[0] + dl[n - 2]) / 2;
  d[0] = v;
  d[n - 1] = v;
  return d;
})();

/** Normalised spin curve: 0 at the start, 1 at the end, with a slow creep at both ends. */
function spin(frames) {
  if (frames <= 0) return 0;
  if (frames >= STEP_FRAMES) return 1;
  let i = 0;
  while (i < TK.length - 2 && frames > TK[i + 1]) i++;
  const h = TK[i + 1] - TK[i];
  const t = (frames - TK[i]) / h;
  const h00 = 2 * t ** 3 - 3 * t ** 2 + 1;
  const h10 = t ** 3 - 2 * t ** 2 + t;
  const h01 = -2 * t ** 3 + 3 * t ** 2;
  const h11 = t ** 3 - t ** 2;
  return (h00 * TB[i] + h10 * h * SLOPES[i] + h01 * TB[i + 1] + h11 * h * SLOPES[i + 1]) / 2;
}

/** The spin fitted into n frames: the fast part keeps its timing, only the slow tail stretches. */
function spinN(frames, n) {
  if (n <= STEP_FRAMES + 0.5) return spin((frames * STEP_FRAMES) / Math.max(1, n));
  const knee = 80;
  if (frames <= knee) return spin(frames);
  return spin(knee + ((frames - knee) * (STEP_FRAMES - knee)) / (n - knee));
}

/* ------------------------------------------------------------------ colour */

function parseColor(c, fallback = [0, 0, 0]) {
  const s = (c || '').trim();
  let m = /^#([0-9a-f]{3,8})$/i.exec(s);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = h.split('').map((x) => x + x).join('');
    const n = parseInt(h.slice(0, 6), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  m = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (m) {
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map((x) => parseFloat(x));
    return [p[0] || 0, p[1] || 0, p[2] || 0];
  }
  return fallback;
}

/* ------------------------------------------------------------------ glow under and over the ring */

/** The glow a card casts above and below the ring, as one soft ellipse: [centre u, half width, strength]. */
function glowShape(pose) {
  const [px, pz, ps] = pose;
  const c = Math.cos(ps);
  const sn = Math.sin(ps);
  if (c <= 0.02) return [0, 1, 0];
  const A = px;
  const B = FOCAL + pz;
  const tNear = B - 0.5 * CW * Math.abs(sn);
  let m = 0;
  let mx = 0;
  let mxx = 0;
  for (let u = -360; u <= 360; u += 3) {
    const h = Math.exp(-((Math.abs(u - 9) / 138) ** 4));
    if (h < 0.003) continue;
    const k = u / 1.8 / FOCAL;
    const den = sn * k - c;
    if (Math.abs(den) < 1e-4) continue;
    const s = (A - B * k) / den;
    const t = B + s * sn;
    if (t < 4) continue;
    if ((u / 1.8 / FOCAL) * t * sn - t * c >= 0) continue;
    const dsdk = (B * c - A * sn) / (den * den);
    const soft = Math.min(Math.abs(dsdk / FOCAL) * 2.2, 40) + 0.5;
    const cov = Math.max(0, Math.min(1, (CW * 0.5 - Math.abs(s)) / soft + 0.5));
    if (cov <= 0) continue;
    const near = Math.min(1, FOCAL / t);
    const rel = Math.exp(-((Math.max(t - tNear, 0) / 36) ** 1.5));
    const w = cov * near * near * rel * c * h;
    m += w;
    mx += w * u;
    mxx += w * u * u;
  }
  if (m < 0.5) return [0, 1, 0];
  const mu = mx / m;
  const sd = Math.sqrt(Math.max(1, mxx / m - mu * mu));
  const r = Math.max(6, sd / 0.581);
  return [mu, r, (m * 3) / (1.813 * r)];
}

/* ------------------------------------------------------------------ WebGL renderer (from the reference) */

const VERT = `#version 300 es
in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray uTex;
uniform vec2 uRes;
uniform float uUnit;
uniform vec4 uPose[8];
uniform vec3 uGlowCol[8];
uniform vec3 uGlowShape[8];
uniform vec3 uBg;
uniform float uWarp;
uniform float uMix;
out vec4 outColor;

const float F = ${FOCAL.toFixed(2)};
const float CW = ${CW.toFixed(1)};
const float CH = ${CH.toFixed(1)};
const float CR = ${CR.toFixed(1)};

float lensH(float a){
  if (a <= 232.0) return a;
  float k[9] = float[9](232.0, 238.0, 245.0, 253.0, 262.0, 275.0, 295.0, 325.0, 360.0);
  float d[9] = float[9](1.1759, 1.0671, 1.0156, 1.0965, 0.6487, 0.2700, -0.1991, -0.4782, -0.0318);
  float s = 232.0;
  for (int i = 0; i < 8; i++){
    if (a <= k[i]) break;
    float x = min(a, k[i+1]);
    float t = (x - k[i]) / (k[i+1] - k[i]);
    s += (x - k[i]) * mix(1.0, mix(d[i], d[i+1], t * 0.5), uWarp);
  }
  if (a > 360.0) s += (a - 360.0) * mix(1.0, d[8], uWarp);
  return s;
}
float lensS(float a){
  float t = clamp((a - 262.0) / 93.0, 0.0, 2.0);
  return 1.0 + uWarp * (0.42 * pow(t, 1.5) + 0.045 * smoothstep(320.0, 360.0, a));
}

float sdRound(vec2 p, vec2 b, float r){
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

vec4 shadeCard(vec4 pose, vec2 ps, float fx, float fy, out float depth){
  depth = 1e9;
  if (pose.w < 0.0) return vec4(0.0);
  float k = ps.x / F;
  float c = cos(pose.z), sn = sin(pose.z);
  float den = sn * k - c;
  if (abs(den) < 1e-5) return vec4(0.0);
  float A = pose.x, B = F + pose.y;
  float s = (A - B * k) / den;
  float t = B + s * sn;
  if (t < 4.0) return vec4(0.0);
  float y = t * ps.y / F;
  float dsdk = (B * c - A * sn) / (den * den);
  float fs = min(abs(dsdk / F) * fx, 48.0);
  float fyc = min(t / F * fy, 48.0);
  vec2 p = vec2(s, y);
  float d = sdRound(p, vec2(CW, CH) * 0.5, CR);
  vec2 q = abs(p) - vec2(CW, CH) * 0.5 + CR;
  vec2 n = q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  if (q.x > 0.0 && q.y > 0.0) n = normalize(q);
  float fp = length(vec2(fs * n.x, fyc * n.y)) + 1e-4;
  if (d > fp) return vec4(0.0);
  float cov = clamp(0.5 - d / fp, 0.0, 1.0);
  if (cov <= 0.0) return vec4(0.0);
  vec2 uv = vec2(s / CW + 0.5, 0.5 - y / CH);
  // A card turned away is printed on both sides: its back reads the right way round, a shade
  // darker, so the ring never shows a design mirrored.
  bool back = B * c - A * sn < 0.0;
  if (back) uv.x = 1.0 - uv.x;
  vec4 tex = textureGrad(uTex, vec3(uv, pose.w), vec2(fs / CW, 0.0), vec2(0.0, fyc / CH));
  if (back) tex.rgb *= 0.9;
  depth = t;
  return vec4(tex.rgb, 1.0) * cov;
}

vec4 scene(vec2 ps, float fx, float fy, int base){
  vec4 col[4];
  float dep[4];
  for (int i = 0; i < 4; i++) col[i] = shadeCard(uPose[base + i], ps, fx, fy, dep[i]);
  for (int i = 0; i < 3; i++)
    for (int j = 0; j < 3; j++)
      if (j < 3 - i && dep[j] > dep[j+1]) {
        float td = dep[j]; dep[j] = dep[j+1]; dep[j+1] = td;
        vec4 tc = col[j]; col[j] = col[j+1]; col[j+1] = tc;
      }
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 4; i++) acc += (1.0 - acc.a) * col[i];
  return acc;
}

vec4 glowAt(vec2 pu, float halfH, int base){
  vec4 sum = vec4(0.0);
  float gH = min(halfH, 288.0);
  float dy = min(abs((gH - 11.0) - pu.y), abs(pu.y + (gH - 12.0)));
  if (dy > 40.0) return sum;
  for (int i = 0; i < 4; i++){
    vec3 sh = uGlowShape[base + i];
    if (sh.z <= 0.0) continue;
    float E = exp(-pow(abs(pu.x - sh.x) / sh.y, 4.0));
    if (E < 0.002) continue;
    float v = exp(-pow(dy / (18.5 * (0.45 + 0.55 * sqrt(E))), 3.0));
    float w = sh.z * E * v;
    sum += vec4(uGlowCol[base + i] * w, w);
  }
  return sum;
}

vec3 stage(vec2 pu, float halfH, int base){
  vec4 g = glowAt(pu, halfH, base);
  if (g.a <= 0.0) return uBg;
  float I = clamp(g.a, 0.0, 1.0);
  vec3 drop = uBg - g.rgb / g.a;
  return uBg - drop * pow(vec3(I), vec3(0.8, 1.6, 1.0));
}

vec3 render(vec2 pu, float halfH, int base){
  float au = min(abs(pu.x), 360.0);
  float px = 1.0 / uUnit;
  vec3 bg = stage(pu, halfH, base);
  if (au < 236.0 || uWarp <= 0.0) {
    vec4 c = scene(pu, px, px, base);
    return c.rgb + (1.0 - c.a) * bg;
  }
  float e = 0.064 * uWarp * smoothstep(275.0, 360.0, au);
  float S0 = lensS(au);
  float sg = pu.x < 0.0 ? -1.0 : 1.0;
  float blur = 1.0 + 30.0 * pow(smoothstep(240.0, 340.0, au), 1.5) * uWarp;
  float fyb = 1.0 + 15.0 * smoothstep(280.0, 352.0, au) * uWarp;
  float gain = 1.0 + 0.17 * smoothstep(285.0, 350.0, au) * uWarp;
  vec3 acc;
  for (int ch = 0; ch < 3; ch++){
    float off = uWarp * (ch == 0 ? -20.92 : (ch == 1 ? 0.0 : 11.91));
    float h = lensH(au) + off * smoothstep(289.8, 344.9, au);
    float h0 = lensH(au - 0.5) + off * smoothstep(289.8, 344.9, au - 0.5);
    float h1 = lensH(au + 0.5) + off * smoothstep(289.8, 344.9, au + 0.5);
    float fx = px * max(abs(h1 - h0), 0.02) * blur;
    float S = S0 * (ch == 0 ? 1.0 + e : (ch == 1 ? 1.0 : 1.0 - e));
    vec4 c = scene(vec2(sg * h, pu.y / S), fx, px / S * fyb, base);
    c.rgb = min(c.rgb * gain, vec3(c.a));
    acc[ch] = (c.rgb + (1.0 - c.a) * bg)[ch];
  }
  return acc;
}

void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 pu = (fc - 0.5 * uRes) / uUnit;
  float halfH = 0.5 * uRes.y / uUnit;
  vec3 col = render(pu, halfH, 0);
  if (uMix > 0.0) col = mix(col, render(pu, halfH, 4), uMix);
  outColor = vec4(col, 1.0);
}`;

function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = sh(gl.VERTEX_SHADER, VERT);
  const fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, 'aPos');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const loc = {};
  for (const n of ['uTex', 'uRes', 'uUnit', 'uPose', 'uGlowCol', 'uGlowShape', 'uBg', 'uWarp', 'uMix']) loc[n] = gl.getUniformLocation(prog, n);
  return { gl, prog, tex: gl.createTexture(), loc, aniso: gl.getExtension('EXT_texture_filter_anisotropic') };
}

function uploadCards(st, canvases) {
  const { gl, tex } = st;
  const w = canvases[0].width;
  const h = canvases[0].height;
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, w, h, canvases.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  canvases.forEach((cv, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, cv));
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (st.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, st.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
}

/* ------------------------------------------------------------------ the carousel */

const mod = (a, n) => ((a % n) + n) % n;

/**
 * Stage units per pixel. The ring is 720 units wide; a narrow screen shows its middle 540, so the
 * front card stays large and the side cards run off the edges, and a short wide box shrinks it
 * so the cards always fit the height.
 */
const unitFor = (w, h, cssWidth) => Math.min(w / (cssWidth < 700 ? 540 : 720), h / 440);

/** Whether a pose shows the back of its card (the card turned away from the viewer). */
const isBack = ([x, z, psi]) => (FOCAL + z) * Math.cos(psi) - x * Math.sin(psi) < 0;

/** A WebGL context drawn in software (SwiftShader, llvmpipe, a blocklisted GPU): too slow for the lens. */
function isSoftware(gl) {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

/** Draws an image into a card-sized canvas, cropped to the card's 4:5 like object-fit: cover. */
function cardCanvas(img, w) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = Math.round((w * CH) / CW);
  const ctx = cv.getContext('2d');
  const scale = Math.max(cv.width / img.naturalWidth, cv.height / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (cv.width - dw) / 2, (cv.height - dh) / 2, dw, dh);
  return cv;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`warp carousel: ${src} did not load`));
    img.src = src;
  });
}

/**
 * The lens renderer: WebGL 2, every card a texture layer, the whole stage one shader pass.
 * @returns {null | {draw: Function, resize: Function, dispose: Function, canvas: HTMLCanvasElement}}
 */
function glRenderer(stage, view, ring, meta, images) {
  const canvas = document.createElement('canvas');
  canvas.className = 'warp-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  let gls = createGL(canvas);
  if (!gls || isSoftware(gls.gl)) return null;
  stage.append(canvas);
  let texW = 0;
  let W = 0;
  let H = 0;
  let unit = 1;
  const poseArr = new Float32Array(32);
  const glowArr = new Float32Array(24);
  const shapeArr = new Float32Array(24);
  const fill = (set, off) => {
    set.forEach((s, i) => {
      const j = off + i;
      poseArr[j * 4] = s.pose[0];
      poseArr[j * 4 + 1] = s.pose[1];
      poseArr[j * 4 + 2] = s.pose[2];
      poseArr[j * 4 + 3] = s.layer;
      const gc = s.layer >= 0 ? meta[ring[s.layer]].glow : [255, 255, 255];
      glowArr[j * 3] = gc[0] / 255;
      glowArr[j * 3 + 1] = gc[1] / 255;
      glowArr[j * 3 + 2] = gc[2] / 255;
      const gs = s.layer >= 0 ? glowShape(s.pose) : [0, 1, 0];
      shapeArr[j * 3] = gs[0];
      shapeArr[j * 3 + 1] = gs[1];
      shapeArr[j * 3 + 2] = gs[2];
    });
  };
  const resize = () => {
    const r = stage.getBoundingClientRect();
    // A pixel budget for the backing store: the lens costs about 17 ms a megapixel on an Intel
    // Iris Xe, so about a megapixel holds 60 frames a second on a common laptop. The lens is soft
    // by nature, so the difference from full resolution is slight.
    const budget = Math.sqrt(1.1e6 / Math.max(1, r.width * r.height));
    const dpr = Math.max(0.75, Math.min(view.devicePixelRatio || 1, 2, budget));
    W = Math.max(2, Math.round(r.width * dpr));
    H = Math.max(2, Math.round(r.height * dpr));
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    unit = unitFor(W, H, r.width);
    const want = Math.min(1024, Math.max(256, Math.round(CW * unit * 1.25)));
    if (want !== texW && gls) {
      uploadCards(gls, ring.map((m) => cardCanvas(images[m], want)));
      texW = want;
    }
  };
  const draw = (setA, setB, mix, bg) => {
    if (!gls) return;
    const { gl, prog, loc } = gls;
    gl.viewport(0, 0, W, H);
    gl.useProgram(prog);
    fill(setA, 0);
    if (mix > 0) fill(setB, 4);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, gls.tex);
    gl.uniform1i(loc.uTex, 0);
    gl.uniform2f(loc.uRes, W, H);
    gl.uniform1f(loc.uUnit, unit);
    gl.uniform4fv(loc.uPose, poseArr);
    gl.uniform3fv(loc.uGlowCol, glowArr);
    gl.uniform3fv(loc.uGlowShape, shapeArr);
    gl.uniform3f(loc.uBg, bg[0] / 255, bg[1] / 255, bg[2] / 255);
    gl.uniform1f(loc.uWarp, 1);
    gl.uniform1f(loc.uMix, mix);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    gls = createGL(canvas);
    texW = 0;
    resize();
  });
  const dispose = () => {
    if (gls) {
      gls.gl.deleteTexture(gls.tex);
      gls.gl.deleteProgram(gls.prog);
      gls.gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    gls = null;
    canvas.remove();
  };
  return { mode: 'gl', draw, resize, dispose };
}

/**
 * The light renderer, for a browser without WebGL 2, a software one, or a device too slow for
 * the lens: the same ring and the same poses, drawn by the compositor as CSS 3D transforms on
 * the still fan's own figures. No lens flare; the glow under and over the ring follows the
 * card in front.
 */
function domRenderer(stage, view, ring, meta) {
  const still = stage.querySelector('.warp-still');
  const figures = [...still.querySelectorAll('figure[data-glow]')];
  // One element per place on the ring: a card that appears twice on it gets a copy.
  const els = ring.map((m, c) => {
    if (c < figures.length && c === m) return figures[c];
    const copy = figures[m].cloneNode(true);
    copy.removeAttribute('class');
    still.append(copy);
    return copy;
  });
  still.classList.add('is-ring');
  let u = 1;
  const resize = () => {
    const r = stage.getBoundingClientRect();
    u = unitFor(r.width, r.height, r.width);
    still.style.setProperty('--card-w', `${(CW * u).toFixed(2)}px`);
    still.style.setProperty('--card-h', `${(CH * u).toFixed(2)}px`);
    still.style.perspective = `${(FOCAL * u).toFixed(1)}px`;
  };
  let lastFront = -1;
  const draw = (setA) => {
    const shown = new Set();
    for (const s of setA) {
      if (s.layer < 0) continue;
      const el = els[s.layer];
      const [x, z, psi] = s.pose;
      shown.add(el);
      // Printed on both sides: the back reads the right way round, never mirrored.
      el.style.transform = `translate3d(${(x * u).toFixed(2)}px, 0, ${(-z * u).toFixed(2)}px) rotateY(${psi.toFixed(4)}rad)${isBack(s.pose) ? ' scaleX(-1)' : ''}`;
      el.style.visibility = 'visible';
    }
    for (const el of els) if (!shown.has(el)) el.style.visibility = 'hidden';
    const front = setA.find((s) => s.layer >= 0);
    if (front && front.layer !== lastFront) {
      lastFront = front.layer;
      const g = meta[ring[front.layer]].glow;
      stage.style.setProperty('--warp-glow', `rgb(${g[0]}, ${g[1]}, ${g[2]})`);
    }
  };
  const dispose = () => {
    still.classList.remove('is-ring');
    still.style.removeProperty('perspective');
    for (const el of els) {
      el.style.removeProperty('transform');
      el.style.removeProperty('visibility');
      if (!figures.includes(el)) el.remove();
    }
  };
  return { mode: 'dom', draw, resize, dispose };
}

/**
 * Mounts the carousel on a server-written [data-warp] element: its <figure data-glow> children
 * are the cards (img src and alt), in order. Returns a function that tears it down.
 * @param {HTMLElement} root
 */
export async function mountWarpCarousel(root) {
  const figures = [...root.querySelectorAll('figure[data-glow]')];
  if (figures.length < 2) return () => {};
  const view = root.ownerDocument.defaultView;
  const reduced = view.matchMedia('(prefers-reduced-motion: reduce)');
  const interval = Number(root.dataset.interval) || 3.4;
  const stage = root.querySelector('.warp-stage');
  const still = root.querySelector('.warp-still');

  const meta = figures.map((f) => ({ title: f.dataset.title || f.querySelector('img').alt, glow: parseColor(f.dataset.glow, [0, 181, 226]) }));
  // The ring holds at least eight cards so a turn never shows the same card twice at once.
  const ring = [];
  while (ring.length < 8) ring.push(...meta.map((_, i) => i));
  const N = ring.length;

  // The lens needs every image as a texture; the light ring only needs the figures it already has.
  let images = null;
  try {
    images = await Promise.all(figures.map((f) => loadImage(f.querySelector('img').currentSrc || f.querySelector('img').src)));
  } catch {
    images = null;
  }
  let renderer = (images && glRenderer(stage, view, ring, meta, images)) || domRenderer(stage, view, ring, meta);

  const caption = root.querySelector('[data-warp-caption]');
  const pauseBtn = root.querySelector('[data-warp-pause]');
  const prevBtn = root.querySelector('[data-warp-prev]');
  const nextBtn = root.querySelector('[data-warp-next]');

  let bg = [242, 245, 249];
  const readGround = () => {
    bg = parseColor(view.getComputedStyle(stage).getPropertyValue('--warp-ground').trim() || '#F2F5F9', [242, 245, 249]);
  };
  readGround();

  const L = { P: 0, from: 0, to: 0, t0: 0, n: STEP_FRAMES, v: 0, mode: 'rest', fadeFrom: 0, fadeT0: 0, dragX: 0, dragP: 0, downX: 0, moved: false, lastT: 0, nextAuto: Infinity };
  let index = 0;
  let raf = 0;
  let disposed = false;
  let inView = true;
  let hovering = false;
  let focused = false;
  let userPaused = false;
  // Frame times while the ring moves: the lens steps down to the light ring on a slow device.
  const frames = [];
  let lastFrame = 0;

  const autoplaying = () => !reduced.matches && !userPaused && !hovering && !focused && inView && view.document.visibilityState === 'visible';

  const poseSet = (P) => Array.from({ length: N }, (_, c) => ({ c, q: mod(c - P + N / 2, N) - N / 2 }))
    .sort((a, b) => Math.abs(a.q) - Math.abs(b.q))
    .slice(0, 4)
    .map(({ c, q }) => (Math.abs(q) > 2.05 ? { pose: [0, 0, 0], layer: -1 } : { pose: poseAt(q), layer: c }));

  const progressAt = (now) => {
    if (L.mode === 'spin') {
      const f = (now - L.t0) * 30;
      L.P = L.from + (L.to - L.from) * spinN(f, L.n);
      if (f >= L.n) L.mode = 'rest';
    } else if (L.mode === 'spring') {
      const dt = Math.min(0.034, Math.max(0, now - L.lastT));
      L.lastT = now;
      for (let i = 0; i < 4; i++) {
        const acc = -60 * (L.P - L.to) - 13 * L.v;
        L.v += (acc * dt) / 4;
        L.P += (L.v * dt) / 4;
      }
      if (Math.abs(L.P - L.to) < 4e-4 && Math.abs(L.v) < 3e-3) {
        L.P = L.to;
        L.v = 0;
        L.mode = 'rest';
      }
    } else if (L.mode === 'fade') {
      const m = Math.min(1, (now - L.fadeT0) / 0.42);
      if (m >= 1) L.mode = 'rest';
      return { P: L.P, Pb: L.fadeFrom, mix: 1 - m * m * (3 - 2 * m) };
    }
    return { P: L.P, Pb: 0, mix: 0 };
  };

  const draw = (now) => {
    if (disposed) return;
    const { P, Pb, mix } = progressAt(now);
    renderer.draw(poseSet(P), mix > 0 ? poseSet(Pb) : null, renderer.mode === 'gl' ? mix : 0, bg);
  };

  const stepDown = () => {
    renderer.dispose();
    renderer = domRenderer(stage, view, ring, meta);
    renderer.resize();
    root.dataset.mode = renderer.mode;
  };

  const announce = () => {
    if (caption) caption.textContent = meta[ring[mod(index, N)]].title;
  };

  /** Turns the ring to card `next` (an unbounded index): a spin, or a cross-fade with reduced motion. */
  const go = (next, { auto = false } = {}) => {
    const delta = next - index;
    if (!delta) return;
    index = next;
    const now = view.performance.now() / 1000;
    if (reduced.matches) {
      L.fadeFrom = L.P;
      L.P = Math.round(L.P) + delta;
      L.mode = 'fade';
      L.fadeT0 = now;
    } else if (L.mode === 'spring') {
      L.to += delta;
    } else {
      const base = Math.round(L.P - DRIFT) + delta;
      L.from = L.P;
      L.to = base + DRIFT;
      L.t0 = now;
      L.n = auto ? interval * 30 : STEP_FRAMES;
      L.mode = 'spin';
    }
    L.nextAuto = now + interval;
    announce();
    kick();
  };

  const loop = (t) => {
    raf = 0;
    if (disposed) return;
    const now = view.performance.now() / 1000;
    if (autoplaying() && L.mode !== 'drag' && L.mode !== 'spring' && now >= L.nextAuto) go(index + 1, { auto: true });
    draw(now);
    const moving = L.mode !== 'rest' || autoplaying();
    if (renderer.mode === 'gl' && moving) {
      if (lastFrame) frames.push(t - lastFrame);
      if (frames.length > 24) frames.shift();
      if (frames.length === 24) {
        const sorted = [...frames].sort((a, b) => a - b);
        if (sorted[12] > 45) stepDown();
      }
    }
    lastFrame = moving ? t : 0;
    if (moving) raf = view.requestAnimationFrame(loop);
  };
  function kick() {
    if (!raf && !disposed && inView) raf = view.requestAnimationFrame(loop);
  }

  const syncPause = () => {
    if (!pauseBtn) return;
    const playing = !userPaused && !reduced.matches;
    pauseBtn.setAttribute('aria-pressed', String(!playing));
    pauseBtn.querySelector('[data-warp-pause-label]').textContent = playing ? 'Pause the designs' : 'Play the designs';
    root.toggleAttribute('data-paused', !playing);
  };

  // Rest a little past the front card, as the reference does between turns.
  L.P = DRIFT;
  L.from = DRIFT;
  L.to = DRIFT;
  L.nextAuto = view.performance.now() / 1000 + interval;
  renderer.resize();
  announce();
  syncPause();

  const ro = new view.ResizeObserver(() => {
    renderer.resize();
    draw(view.performance.now() / 1000);
  });
  ro.observe(stage);
  const io = new view.IntersectionObserver((entries) => {
    const was = inView;
    inView = entries.some((e) => e.isIntersecting);
    if (inView && !was) {
      L.nextAuto = view.performance.now() / 1000 + interval * 0.6;
      kick();
    }
  });
  io.observe(stage);
  const onVisibility = () => {
    L.nextAuto = view.performance.now() / 1000 + interval;
    kick();
  };
  view.document.addEventListener('visibilitychange', onVisibility);
  const onMotion = () => {
    syncPause();
    kick();
  };
  reduced.addEventListener?.('change', onMotion);
  // The theme toggle changes the ground the cards sit on.
  const mo = new view.MutationObserver(() => {
    readGround();
    draw(view.performance.now() / 1000);
  });
  mo.observe(view.document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /* interaction: drag to turn with a spring, click a side card, arrows, buttons */
  stage.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hovering = true; });
  stage.addEventListener('pointerleave', () => {
    hovering = false;
    L.nextAuto = Math.max(L.nextAuto, view.performance.now() / 1000 + interval * 0.5);
    kick();
  });
  root.addEventListener('focusin', () => { focused = true; });
  root.addEventListener('focusout', (e) => {
    if (!root.contains(e.relatedTarget)) {
      focused = false;
      L.nextAuto = view.performance.now() / 1000 + interval;
      kick();
    }
  });
  stage.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    stage.setPointerCapture?.(e.pointerId);
    L.mode = 'drag';
    L.dragX = e.clientX;
    L.downX = e.clientX;
    L.dragP = L.P;
    L.v = 0;
    L.moved = false;
    L.lastT = view.performance.now() / 1000;
    root.toggleAttribute('data-dragging', true);
    kick();
  });
  stage.addEventListener('pointermove', (e) => {
    if (L.mode !== 'drag') return;
    const r = stage.getBoundingClientRect();
    const unitCss = unitFor(r.width, r.height, r.width);
    const now = view.performance.now() / 1000;
    const P = L.dragP - (e.clientX - L.dragX) / (unitCss * 300);
    const dt = Math.max(1 / 240, now - L.lastT);
    L.v = 0.6 * L.v + 0.4 * ((P - L.P) / dt);
    L.P = P;
    L.lastT = now;
    if (Math.abs(e.clientX - L.downX) > 6) L.moved = true;
    draw(now);
  });
  const release = (e) => {
    if (L.mode !== 'drag') return;
    root.toggleAttribute('data-dragging', false);
    const now = view.performance.now() / 1000;
    L.nextAuto = now + interval;
    if (!L.moved) {
      L.mode = 'rest';
      const r = stage.getBoundingClientRect();
      const u = (e.clientX - r.left - r.width / 2) / unitFor(r.width, r.height, r.width);
      if (u > 168) go(index + 1);
      else if (u < -168) go(index - 1);
      return;
    }
    if (now - L.lastT > 0.08) L.v = 0;
    // Project the release velocity forward, then settle on the nearest card with a spring.
    const target = Math.round(L.P + L.v * 0.16);
    const from = Math.round(L.dragP - DRIFT);
    L.to = target;
    L.mode = 'spring';
    L.lastT = now;
    index += target - from;
    announce();
    kick();
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    if (e.target.closest('button') && e.target !== stage) return;
    e.preventDefault();
    go(index + (e.key === 'ArrowRight' ? 1 : -1));
  });
  prevBtn?.addEventListener('click', () => go(index - 1));
  nextBtn?.addEventListener('click', () => go(index + 1));
  pauseBtn?.addEventListener('click', () => {
    userPaused = !userPaused;
    L.nextAuto = view.performance.now() / 1000 + interval * 0.4;
    syncPause();
    kick();
  });

  draw(view.performance.now() / 1000);
  // The caption names the card in front; the figures' own names would only repeat it.
  still.setAttribute('aria-hidden', 'true');
  root.dataset.mode = renderer.mode;
  root.setAttribute('data-live', '');
  kick();

  return () => {
    disposed = true;
    if (raf) view.cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    mo.disconnect();
    view.document.removeEventListener('visibilitychange', onVisibility);
    reduced.removeEventListener?.('change', onMotion);
    renderer.dispose();
    still.removeAttribute('aria-hidden');
    root.removeAttribute('data-live');
  };
}
