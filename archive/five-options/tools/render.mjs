// Draws every image in public/img.  node tools/render.mjs [name ...]
import { Scene, sc, chain, post, ball, place, hex, ramp, mix, lerp, clamp, rnd, jit, reseed } from './yarn.mjs';
import { fileURLToPath } from 'node:url';

const OUT = process.env.OUT || fileURLToPath(new URL('../public/img/', import.meta.url));
const C = Object.fromEntries(Object.entries({
  marigold: '#f4862a', butter: '#ffd05a', blush: '#f4aab6', rose: '#d6527a', lilac: '#a88ade', indigo: '#4a50c4',
  moss: '#6f9c3e', lime: '#c6d04c', pine: '#1f6350', cream: '#fcf0e0', sky: '#94bfe9', brown: '#6b3c25', night: '#1b1f4b',
  teal: '#2f7f7c', haze: '#8e9ad6', haze2: '#c79fca', ink: '#1c1830', grape: '#6a4bb0',
}).map(([k, v]) => [k, hex(v)]));
const TAU = Math.PI * 2;
const DUSK = { sun: [1.2, 0.98, 0.86], sky: [0.31, 0.34, 0.6] };

/* ---------- shapes ---------- */

// a stitched hill: rows follow the crest and settle flatter as they come down
function hill(S, { top, base, x0, x1, bottom, st, row, r, colors, z, stitch = 'sc', round = 60 }) {
  const xs = []; let x = x0;
  while (x < x1) { xs.push(x); const d = (top(x + 2) - top(x - 2)) / 4; x += st / Math.sqrt(1 + d * d); }
  const X = (a) => { const i = clamp(Math.floor(a), 0, xs.length - 2); return lerp(xs[i], xs[i + 1], a - i); };
  const deep = Math.max(...xs.map((v) => (bottom - top(v)) / row)), rows = Math.ceil(deep) + 1;
  const f = (a, b) => { const px = X(a), t = clamp(b / rows), y = top(px) + b * row; return [px, lerp(y, lerp(y, base + b * row * 0.9, 0.5), t * 0.6), z - round * Math.exp(-Math.max(0, b + 0.5) / 2.2) + b * 0.6]; };
  f.flip = true;
  for (let b = 0; b < rows; b++) { const P = []; for (let a = 0; a < xs.length - 1; a += 3) { const p = f(a, b + (stitch === 'shell' ? 0.62 : 0.1)); P.push([p[0], p[1], p[2] - row * 0.62]); } S.strand(P, { r: row * 0.62, color: mix(ramp(colors, b / rows), C.ink, 0.45), smooth: true }); }
  for (let b = 0; b < rows; b++) {
    const col = (a) => ramp(colors, clamp(b / rows + 0.05 * Math.sin(a * 0.07 + b)));
    if (stitch === 'sc') for (let a = 1; a < xs.length - 2; a++) { const p = f(a, b); if (p[1] < bottom + 40) { sc(S, f, a + (b % 2) * 0.5, b, r, col(a)); chain(S, f, a + (b % 2) * 0.5 - 0.5, a + (b % 2) * 0.5 + 0.4, b - 0.52, r * 0.82, mix(col(a), C.cream, 0.1), 0.17); } }
    if (stitch === 'shell') { const w = 6; for (let a = (b % 2) * (w / 2); a < xs.length - 2; a += w) { const p = f(a, b); if (p[1] < bottom + 60) shell(S, f, a, b, w, r, col(a)); } }
  }
  if (stitch === 'sc') chain(S, f, 1, xs.length - 3, -0.75, r, colors[0], 0.38);
  return f;
}

function shell(S, f, a, b, w, r, color, posts = 7) {
  const g = (u, v) => { const p = f(u, v); return [p[0], p[1], p[2] + b * 1.5]; };
  const arc = [];
  for (let k = 0; k < posts; k++) {
    const an = lerp(-1.18, 1.18, k / (posts - 1)), tx = a + Math.sin(an) * w * 0.52, ty = b + 1.05 - Math.cos(an) * 1.25;
    post(S, g, a + Math.sin(an) * 0.35, b + 0.95, tx, ty, r * 0.86, color, 1.1); arc.push([tx, ty]);
  }
  for (let k = 0; k < posts - 1; k++) for (const s of [-1, 1]) {
    const [x0, y0] = arc[k], [x1, y1] = arc[k + 1], nx = y1 - y0, ny = (x0 - x1) * 0.3;
    S.strand([[0, 0], [0.4, s * 0.16], [0.8, s * 0.17], [1.12, 0]].map(([t, o], i) => place(g, lerp(x0, x1, t) + nx * o, lerp(y0, y1, t) + ny * o - 0.03, r * [1.3, 2.3, 2.3, 1.2][i])), { r: r * 0.85, color });
  }
}

// rows of V's around an ellipsoid seen from the front
function ovoid(S, c, R, st, color, { tilt = 0, from = 0, to = 1, spin = 0 } = {}) {
  const r = st * 0.235, rows = Math.round((Math.PI * ((R[0] + R[1]) / 2)) / (st * 0.86)), ct = Math.cos(tilt), sn = Math.sin(tilt);
  for (let i = 0; i < 26; i++) { const th = ((i + 0.5) / 26) * Math.PI, P = []; for (let k = 0; k <= 10; k++) { const ph = (k / 10) * Math.PI, x = Math.sin(th) * Math.cos(ph) * R[0] * 0.93, y = -Math.cos(th) * R[1] * 0.93; P.push([c[0] + x * ct - y * sn, c[1] + x * sn + y * ct, c[2] + Math.sin(th) * Math.sin(ph) * R[2] * 0.9 - r * 1.2]); } S.strand(P, { r: Math.max(r, R[1] * 0.075), color: mix(typeof color === 'function' ? color(i / 26) : color, C.ink, 0.35), smooth: true }); }
  for (let b = Math.floor(rows * from); b < rows * to; b++) {
    const th0 = ((b + 0.5) / rows) * Math.PI, n = Math.max(5, Math.round((TAU * Math.sin(th0) * (R[0] + R[2]) / 2) / st));
    const f = (a, bb) => { const th = ((bb + 0.5) / rows) * Math.PI, ph = (a / n) * TAU + spin, x = Math.sin(th) * Math.cos(ph) * R[0], y = -Math.cos(th) * R[1], z = Math.sin(th) * Math.sin(ph) * R[2]; return [c[0] + x * ct - y * sn, c[1] + x * sn + y * ct, c[2] + z]; };
    f.flip = false; const col = typeof color === 'function' ? color(b / rows) : color;
    // orientation check so that lift always points outward
    for (let a = 0; a < n; a++) { const ph = (a / n) * TAU + spin; if (Math.sin(ph) > -0.12) { const g = (u, v) => f(-u, v); g.flip = false; const p = place(f, a, b, 1), q = f(a, b); const out = (p[2] - q[2]) * Math.sin(ph) + (p[1] - q[1]) * -Math.cos(th0) * 0.5 >= 0; sc(S, out ? f : Object.assign(g), out ? a : -a, b, r, col); } }
  }
}

function petal(S, M, len, wid, r, color, loops = 3) {
  for (let k = loops - 1; k >= 0; k--) {
    const l = len * (1 - k * 0.2), w = wid * (1 - k * 0.32), P = [];
    for (let i = 0; i <= 14; i++) { const t = (i / 14) * TAU, u = (1 - Math.cos(t)) / 2; P.push(M(u * l + len * 0.06, Math.sin(t) * w * (0.5 + 0.62 * u), 4 + Math.sin(u * 2.6) * len * 0.16 - k * r * 0.5)); }
    S.strand(P, { r, color: mix(color, C.cream, k * 0.05) });
  }
  S.strand([0.1, 0.4, 0.7].map((u) => M(u * len, 0, 5 + Math.sin(u * 2.6) * len * 0.15)), { r, color });
}

function flower(S, cx, cy, cz, R, { petals = 9, color, heart = C.butter, squash = 0.8, turn = 0, layers = 1, r = R * 0.062, heartR = 0.3 }) {
  const ct = Math.cos(turn), st = Math.sin(turn), sp = rnd() * TAU;
  for (let L = 0; L < layers; L++) for (let i = 0; i < petals; i++) {
    const an = (i / petals) * TAU + sp + (L * Math.PI) / petals + jit(0.04), ca = Math.cos(an), sa = Math.sin(an), k = 1 - L * 0.24;
    const M = (u, v, z) => { const x = (ca * (u + R * 0.16) - sa * v) * k, y = (sa * (u + R * 0.16) + ca * v) * squash * k; return [cx + x * ct - y * st, cy + x * st + y * ct, cz + z + L * r * 2.2 - sa * R * 0.1 * (1 - squash)]; };
    petal(S, M, R * 0.82, (R * 1.75) / petals, r, mix(color, C.night, L ? 0 : layers > 1 ? 0.08 : 0));
  }
  ovoid(S, [cx, cy, cz + r * 2.4 * layers], [R * heartR, R * heartR * lerp(squash, 1, 0.4), R * heartR * 0.7], r * 3.6, heart, { tilt: 0.4 });
}

function cord(S, pts, r, color) { for (const s of [0, Math.PI]) { const P = []; const n = (pts.length - 1) * 9;
  for (let i = 0; i <= n; i++) { const t = (i / n) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t)), u = t - k, a = pts[Math.max(0, k - 1)], b = pts[k], c = pts[k + 1], d = pts[Math.min(pts.length - 1, k + 2)];
    const q = [0, 1, 2].map((m) => 0.5 * (2 * b[m] + (c[m] - a[m]) * u + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * u * u + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * u * u * u));
    P.push([q[0] + Math.cos(i * 0.95 + s) * r * 0.7, q[1], q[2] + Math.sin(i * 0.95 + s) * r * 0.6]); }
  S.strand(P, { r, color }); } }

function leaf(S, x, y, z, len, wid, an, r, color) {
  const ca = Math.cos(an), sa = Math.sin(an), M = (u, v, h) => [x + ca * u - sa * v, y + sa * u + ca * v, z + h];
  for (let k = 0; k < 4; k++) { const P = [], w = wid * (1 - k * 0.25); for (let i = 0; i <= 12; i++) { const t = (i / 12) * TAU, u = (1 - Math.cos(t)) / 2; P.push(M(u * len * (1 - k * 0.07) + k * 2, Math.sin(t) * w * (1 - u * 0.35), 4 + k * r * 0.4)); } S.strand(P, { r, color }); }
  S.strand([0, 0.5, 0.96].map((u) => M(u * len, 0, 8)), { r, color: mix(color, C.lime, 0.25) });
}

function spike(S, x, y, z, h, r, color, stem) { // lavender
  cord(S, [[x + jit(20), y + h * 1.4, z - 10], [x + jit(6), y + h * 0.6, z - 6], [x, y, z - 6]], r * 0.5, stem);
  for (let i = 0; i < 9; i++) { const t = i / 9, w = r * 2.1 * Math.sin(0.5 + t * 2.3); for (const s of [-1, 0, 1]) { const px = x + s * w, py = y - h * 0.12 + t * h * 0.95, q = r * 1.05; S.strand([[px, py + q, z], [px - q * 0.8, py, z + 4 + (s ? 0 : 6)], [px + s * q * 0.5, py - q, z + 7 + (s ? 0 : 6)], [px + q * 0.8, py, z + 4 + (s ? 0 : 6)]], { r: r * 0.62, color: mix(color, C.cream, 0.14 * (1 - t)), closed: true }); } }
}

function cloud(S, x, y, z, w, r, color) {
  for (let i = 0; i < w / (r * 3.2); i++) { const t = i / (w / (r * 3.2)) * 2 - 1, h = Math.sqrt(1 - t * t); for (let j = 0; j < 2 + h * 5; j++) {
    const px = x + t * w / 2 + jit(r), py = y - j * r * 2.2 * h + jit(r), q = r * lerp(1.7, 2.6, rnd()), P = [], a0 = rnd() * TAU; for (let k = 0; k < 13; k++) { const a = a0 + k * 0.95, rr = q * (0.35 + k * 0.055); P.push([px + Math.cos(a) * rr, py + Math.sin(a) * rr, z + j * 1.5 + 14 - k + jit(2)]); } S.strand(P, { r: r * 0.62, color: mix(color, C.blush, clamp(0.55 - j * 0.13) + jit(0.05)), fuzz: 2 }); } }
}

function roundV(S, cx, cy, z, r0, rounds, st, colorAt, dome = 0) {
  const row = st * 0.9;
  for (let b = 0; b < rounds; b++) { const rad = r0 + (b + 0.5) * row, n = Math.round((TAU * rad) / st);
    const f = (a, bb) => { const an = (a / n) * TAU + b * 0.35, q = r0 + (bb + 0.5) * row; return [cx + Math.cos(an) * q, cy + Math.sin(an) * q, z - dome * Math.pow(q / (r0 + rounds * row), 2)]; };
    for (let a = 0; a < n; a++) sc(S, f, a, b, st * 0.235, colorAt(b)); }
  return r0 + rounds * row;
}

function granny(S, cx, cy, p, rounds, cols, border) {
  const w = p * 0.285, r = p * 0.066, r0 = p * 0.3;
  const ring = []; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; ring.push([cx + Math.cos(a) * r0 * 0.72, cy + Math.sin(a) * r0 * 0.72, r]); }
  S.strand(ring, { r: r * 1.1, color: cols[0], closed: true });
  for (let q = 0; q < 10; q++) { const a = (q / 10) * TAU + 0.2; S.strand([0.5, 0.72, 0.98].map((k, i) => [cx + Math.cos(a) * r0 * k, cy + Math.sin(a) * r0 * k, [2, r * 2.6, 2][i]]), { r: r * 0.9, color: cols[0] }); }
  for (let side = 0; side < 4; side++) {
    const c = Math.round(Math.cos(side * Math.PI / 2)), s = Math.round(Math.sin(side * Math.PI / 2));
    const f = (a, b) => [cx + a * c - -b * -s * -1 * -1, cy + a * s - b * c, 0]; // b grows outward
    const g = (a, b) => { const x = a * c + b * s, y = a * s - b * c; return [cx + x, cy + y, 0]; }; void f;
    for (let n = 1; n <= rounds; n++) {
      const h0 = r0 + (n - 1) * p / 2, h1 = r0 + n * p / 2, col = cols[(n - 1) % cols.length];
      for (let i = 0; i < n; i++) {
        const xc = (i - (n - 1) / 2) * p * 1.0;
        for (let k = -1; k <= 1; k++) post(S, g, xc + k * w * 0.62, h0 - p * 0.05, xc + k * w, h1 - r, r, col, 1);
        const gc = (a, b) => { const q = g(xc + (a - 1) * w, h1 - r * 0.6 + b * w); return [q[0], q[1], r * 0.7]; };
        chain(S, gc, -0.5, 2.5, 0, r * 0.88, col, 0.28);
      }
      // the chain-two corner
      const e = (n - 1) / 2 * p + w * 1.5, K = [[e, h1 - r * 0.6], [h1 * 0.97, h1 * 0.985], [h1 - r * 0.6, e]];
      for (const o of [-1, 1]) S.strand([K[0], [lerp(K[0][0], K[1][0], 0.6), h1 - r * 0.4 + o * r * 0.7], [K[1][0] + o * r * 0.55, K[1][1] + o * r * 0.55], [h1 - r * 0.4 + o * r * 0.7, lerp(K[2][1], K[1][1], 0.6)], K[2]].map(([a, b], i) => { const q = g(a, b); return [q[0], q[1], r * [0.8, 1.7, 1.9, 1.7, 0.8][i]]; }), { r: r * 0.88, color: col });
    }
    if (border) {
      const h = r0 + rounds * p / 2 + r * 1.2, st = p * 0.225, m = Math.round((2 * h) / st), k = (2 * h) / m;
      for (let b = 0; b < 2; b++) { const gb = (a, bb) => { const q = g(-h + (a + 0.5) * k, h + (bb + 0.4) * st * 0.85); return [q[0], q[1], r * 0.5]; }; for (let a = b ? -1 : 0; a < m + (b ? 1 : 0); a++) sc(S, gb, a, b, st * 0.235, border); }
    }
  }
}

/* ---------- pictures ---------- */

const jobs = {
  // far ridges and clouds
  'hero-back'() {
    reseed(11); const W = 2400, H = 860, S = new Scene(W, H, 2);
    const peak = (x) => 470 - 340 * Math.exp(-Math.pow((x - 1560) / 240, 2)) - 150 * Math.exp(-Math.pow((x - 1900) / 190, 2)) - 120 * Math.exp(-Math.pow((x - 700) / 330, 2)) + 9 * Math.sin(x / 47);
    hill(S, { top: peak, base: 500, x0: -40, x1: W + 40, bottom: H, st: 19, row: 16.5, r: 4.5, z: 0, round: 50, colors: [mix(C.cream, C.blush, 0.35), C.blush, mix(C.blush, C.lilac, 0.6), C.haze, C.haze] });
    cloud(S, 1330, 470, 60, 420, 13, C.cream); cloud(S, 1830, 500, 70, 520, 14, C.cream); cloud(S, 380, 500, 60, 560, 14, C.cream);
    const r2 = (x) => 560 - 110 * Math.exp(-Math.pow((x - 260) / 420, 2)) - 90 * Math.exp(-Math.pow((x - 2150) / 380, 2)) + 14 * Math.sin(x / 130);
    hill(S, { top: r2, base: 600, x0: -40, x1: W + 40, bottom: H, st: 21, row: 18, r: 5, z: 140, colors: [C.haze, mix(C.haze, C.teal, 0.5), C.teal, C.teal] });
    S.render(OUT + 'hero-back.webp', { ao: 6, reach: 20, quality: 74, ...DUSK });
  },
  // near hills, trees, flowers
  'hero-front'() {
    reseed(5); const W = 2400, H = 980, S = new Scene(W, H, 2);
    const a = (x) => 430 - 190 * Math.exp(-Math.pow((x - 480) / 430, 2)) - 60 * Math.exp(-Math.pow((x - 2300) / 300, 2)) + 8 * Math.sin(x / 90);
    for (const [x, y, R] of [[250, 285, 62], [345, 262, 82], [455, 240, 66], [2230, 360, 70], [2330, 340, 92]]) ovoid(S, [x, y, 20], [R, R * 1.05, R], 21, (t) => ramp([C.moss, C.pine, C.pine], t), { tilt: 0.1 });
    hill(S, { top: a, base: 470, x0: -40, x1: W + 40, bottom: H, st: 27, row: 23, r: 6.4, z: 120, round: 70, colors: [mix(C.lime, C.moss, 0.55), mix(C.moss, C.pine, 0.5), C.pine, C.pine, C.pine] });
    const b = (x) => 560 - 200 * Math.exp(-Math.pow((x - 1760) / 520, 2)) + 40 * Math.exp(-Math.pow((x - 800) / 300, 2)) + 6 * Math.sin(x / 70);
    hill(S, { top: b, base: 590, x0: -60, x1: W + 80, bottom: H, st: 17, row: 52, r: 6.3, z: 290, round: 60, stitch: 'shell', colors: [mix(C.butter, C.lime, 0.4), mix(C.lime, C.moss, 0.55), mix(C.moss, C.pine, 0.35), mix(C.moss, C.pine, 0.8), C.pine] });
    const c = (x) => 800 - 90 * Math.exp(-Math.pow((x - 100) / 480, 2)) - 70 * Math.exp(-Math.pow((x - 2350) / 420, 2)) + 5 * Math.sin(x / 60);
    hill(S, { top: c, base: 810, x0: -60, x1: W + 80, bottom: H, st: 32, row: 27, r: 7.5, z: 470, round: 60, colors: [mix(C.pine, C.teal, 0.3), mix(C.pine, C.night, 0.45), C.night, C.night] });
    // blades and blooms, thick at the sides and open in the middle
    const near = (n, x0, x1, dir) => { for (let i = 0; i < n; i++) { const x = lerp(x0, x1, rnd()), h = lerp(120, 330, rnd()), y = 1010; cord(S, [[x, y, 560], [x + dir * h * 0.08, y - h * 0.55, 575], [x + dir * h * lerp(0.2, 0.5, rnd()), y - h, 580]], lerp(4, 6, rnd()), mix(C.moss, C.pine, lerp(0.2, 0.9, rnd()))); } };
    near(26, -30, 420, 1); near(24, 1990, 2430, -1);
    const bloom = (x, y, R, o) => { const g = clamp((x < W / 2 ? 1 : -1)); cord(S, [[x - g * 46 + jit(20), 1010, 590], [x - g * 26, lerp(930, y, 0.5), 600], [x, y + R * 0.2, 600]], 6.5, C.moss); if (R > 60) { leaf(S, x - g * 30, lerp(930, y, 0.45), 604, R * 1.05, R * 0.24, g > 0 ? -0.7 : -2.4, 5.5, C.moss); } flower(S, x, y, 640, R, o); };
    for (const [x, y, h] of [[60, 470, 150], [392, 610, 120], [470, 690, 96], [2352, 520, 150], [1985, 690, 100], [2050, 620, 120]]) spike(S, x, y, 600, h * 1.15, 7.5, C.lilac, C.moss);
    bloom(170, 400, 112, { color: C.marigold, heart: C.brown, petals: 11, layers: 2, squash: 0.82, turn: -0.2 });
    bloom(330, 560, 84, { color: C.cream, heart: C.butter, petals: 10, squash: 0.74, turn: 0.2 });
    bloom(56, 690, 92, { color: C.rose, heart: C.butter, petals: 8, squash: 0.85 });
    bloom(500, 800, 58, { color: C.butter, heart: C.marigold, petals: 8, squash: 0.7 });
    bloom(245, 790, 70, { color: C.butter, heart: C.marigold, petals: 9, squash: 0.76 });
    bloom(2220, 480, 104, { color: C.cream, heart: C.butter, petals: 12, squash: 0.8, turn: 0.25 });
    bloom(2090, 760, 66, { color: C.rose, heart: C.butter, petals: 8, squash: 0.72 });
    bloom(2350, 720, 100, { color: C.marigold, heart: C.brown, petals: 11, layers: 2, squash: 0.84 });
    bloom(1900, 830, 52, { color: C.butter, heart: C.marigold, petals: 8, squash: 0.7 });
    bloom(2215, 830, 62, { color: C.blush, heart: C.butter, petals: 9, squash: 0.76 });
    for (const [x, y, q, k] of [[1500, 560, 26, C.cream], [1640, 650, 30, C.blush], [1130, 700, 24, C.cream], [860, 690, 28, C.butter], [1330, 740, 30, C.cream], [980, 560, 20, C.cream], [720, 470, 20, C.butter], [1780, 540, 24, C.butter]]) flower(S, x, y, 420, q, { color: k, heart: C.marigold, petals: 6, squash: 0.7, r: q * 0.12 });
    S.render(OUT + 'hero-front.webp', { ao: 9, reach: 34, quality: 76, ...DUSK, fade: { color: hex('#15173c'), from: 660, to: 965 } });
  },
  // the two o's: a ball of yarn, and the round it becomes
  oo() {
    reseed(21); const S = new Scene(1240, 660, 2), col = C.marigold;
    ball(S, 316, 330, 0, 272, 15.5, col, 10, 9);
    const cx = 900, cy = 330, R = roundV(S, cx, cy, 0, 96, 4, 40, (b) => ramp([C.butter, C.marigold, C.marigold], b / 3));
    const n = 12, f = (a, b) => { const an = (a / 72) * TAU, q = R + 34 - b * 40; return [cx + Math.cos(an) * q, cy + Math.sin(an) * q, 0]; }; void f; void n;
    for (let i = 0; i < 40; i++) { const an = (i / 40) * TAU; S.strand([[0.93, 0.2, 2], [0.99, 0.55, 14], [1.0, 1.1, 12], [0.93, 1.45, 2]].map(([k, o, z]) => { const q = an + (o - 0.8) * (TAU / 40); return [cx + Math.cos(q) * (R * k + 12), cy + Math.sin(q) * (R * k + 12), z]; }), { r: 9, color: col }); }
    S.strand([[470, 540, 60], [540, 604, 40], [640, 622, 20], [720, 590, 16], [762, 520, 26]], { r: 14, color: col });
    S.render(OUT + 'oo.webp', { ao: 11, reach: 34, quality: 84 });
  },
  hook() {
    reseed(2); const S = new Scene(900, 200, 3), m = hex('#d9d4ee'), g = hex('#4a50c4'), y = 100;
    S.strand([[70, y, 0], [250, y, 0], [470, y, 0], [840, y, 0]], { r: (t) => t < 0.05 ? 13 : lerp(15, 17, t), color: m, smooth: true, gloss: 0.7 });
    S.strand([[88, y - 3, 6], [66, y + 1, 7], [50, y - 1, 8], [58, y - 13, 9], [78, y - 17, 10]], { r: (t) => lerp(13, 6, t), color: m, smooth: true, gloss: 0.7 });
    S.strand([[470, y, 6], [600, y, 8], [760, y, 8], [855, y, 6]], { r: (t) => 20 + 7 * Math.sin(t * 2.8), color: g, smooth: true, gloss: 0.5 });
    S.render(OUT + 'hook.webp', { ao: 9, quality: 88 });
  },
  swatches() {
    const st = 41, row = 38, draw = (name, left, right) => { reseed(9); const S = new Scene(760, 640, 2);
      for (let b = 0; b < 14; b++) { const L = left(b), R = right(b), y0 = 576 - b * row, c = b % 2 ? C.sky : mix(C.sky, C.cream, 0.3), wob = (a) => Math.sin(a * 0.5 + b) * 1.6, X = (a) => 72 + a * st;
        S.strand([[X(L) + 14, y0 - 14, -24], [X((L + R) / 2), y0 - 14, -24], [X(R + 1) - 14, y0 - 14, -24]], { r: 22, color: mix(c, C.ink, 0.55), smooth: true });
        for (let a = L; a <= R; a++) { const x = X(a + 0.5) + jit(1.4), y = y0 + wob(a);
          for (const s of [-1, 1]) S.strand([[x - s * 3, y + 6, -7], [x + s * 5, y - 1, 6], [x + s * 10, y - 12, 9], [x + s * 11, y - 25, 1]], { r: 8.6, color: c });
          for (const s of [-1, 1]) S.strand([[x - st * 0.62, y - 27 + s * 1, 3], [x - st * 0.3, y - 27 + s * 6.5, 11], [x + st * 0.2, y - 27 + s * 6, 13], [x + st * 0.5, y - 27 + s * 0.5, 5]], { r: 5.7, color: mix(c, C.cream, 0.16) }); } }
      S.render(OUT + name, { ao: 9, quality: 82, shadow: { dx: 8, dy: 16, blur: 12, a: 0.5 } }); };
    draw('swatch-even.webp', () => 0, () => 14);
    const l = [0, 0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5, 5], r = [14, 14, 13, 13, 12, 12, 11, 11, 11, 10, 10, 9, 9, 9];
    draw('swatch-lost.webp', (b) => l[b], (b) => r[b]);
  },
  // option 2: a bright day, open in the middle, yellow and white flowers
  meadow() {
    reseed(14); const W = 2400, H = 1000, S = new Scene(W, H, 2), leafy = [C.lime, C.moss, mix(C.moss, C.pine, 0.5), C.pine];
    for (const [x, y, R] of [[560, 330, 60], [660, 300, 84], [775, 280, 70], [880, 318, 58], [980, 350, 44]]) ovoid(S, [x, y, 20], [R * 1.1, R, R], 21, (t) => ramp([mix(C.moss, C.pine, 0.4), C.pine], t), { tilt: 0.1 });
    const a = (x) => 470 - 170 * Math.exp(-Math.pow((x - 720) / 430, 2)) + 6 * Math.sin(x / 80);
    hill(S, { top: a, base: 500, x0: -40, x1: W + 40, bottom: 900, st: 25, row: 21, r: 5.9, z: 120, round: 70, colors: leafy });
    const b = (x) => 600 - 300 * Math.exp(-Math.pow((x - 1640) / 520, 2)) + 6 * Math.sin(x / 70);
    hill(S, { top: b, base: 640, x0: -60, x1: W + 80, bottom: H, st: 17, row: 52, r: 6.3, z: 290, round: 60, stitch: 'shell', colors: [C.butter, mix(C.butter, C.lime, 0.6), C.lime, mix(C.lime, C.moss, 0.6), C.moss] });
    const c = (x) => 850 - 130 * Math.exp(-Math.pow((x - 60) / 430, 2)) - 150 * Math.exp(-Math.pow((x - 2380) / 420, 2)) + 5 * Math.sin(x / 60);
    hill(S, { top: c, base: 860, x0: -60, x1: W + 80, bottom: H, st: 32, row: 27, r: 7.5, z: 470, round: 60, colors: [C.moss, mix(C.moss, C.pine, 0.6), C.pine] });
    for (const [x0, x1, d] of [[-30, 520, 1], [1880, 2430, -1]]) for (let i = 0; i < 40; i++) { const x = lerp(x0, x1, rnd()), e = d > 0 ? 1 - (x - x0) / 560 : (x - x0) / 560, h = lerp(140, 300 + 420 * e, rnd()); cord(S, [[x, 1030, 560], [x + d * h * 0.06, 1030 - h * 0.6, 575], [x + d * h * lerp(0.15, 0.42, rnd()), 1030 - h, 580]], lerp(3.6, 5.6, rnd()), mix(C.moss, C.pine, rnd())); }
    const bloom = (x, y, R, color, heart) => { const g = x < W / 2 ? 1 : -1; cord(S, [[x - g * 60, 1030, 590], [x - g * 34, lerp(1030, y, 0.5), 600], [x, y + R * 0.2, 600]], 6, C.moss); flower(S, x, y, 640, R, { color, heart, petals: 9, squash: lerp(0.6, 0.85, rnd()), turn: jit(0.35) }); };
    for (const [x, y, R, k] of [[110, 250, 84, 0], [255, 420, 70, 1], [60, 560, 78, 1], [390, 640, 62, 0], [200, 730, 66, 0], [500, 830, 48, 1], [2300, 210, 88, 0], [2150, 400, 72, 1], [2350, 520, 74, 0], [2010, 640, 58, 0], [2220, 720, 68, 1], [1890, 840, 46, 0]]) bloom(x, y, R, k ? C.cream : C.butter, k ? C.butter : C.marigold);
    for (const [x, y, q, k] of [[1500, 560, 26, 0], [1700, 700, 30, 0], [1130, 760, 24, 1], [900, 560, 20, 0], [1360, 800, 28, 0], [640, 480, 18, 0], [1880, 520, 22, 1]]) flower(S, x, y, 430, q, { color: k ? C.butter : C.cream, heart: C.marigold, petals: 6, squash: 0.7, r: q * 0.12 });
    S.render(OUT + 'meadow.webp', { ao: 9, reach: 34, quality: 76 });
  },
  // option 4: hills after dark, lit from the moon's side
  night() {
    reseed(17); const W = 2400, H = 900, S = new Scene(W, H, 2), p = (a, b, t) => mix(hex(a), hex(b), t), deep = hex('#0c1030');
    const lit = { sun: [0.6, 0.68, 0.95], sky: [0.13, 0.16, 0.34] };
    const h1 = (x) => 330 - 170 * Math.exp(-Math.pow((x - 300) / 420, 2)) - 90 * Math.exp(-Math.pow((x - 1980) / 420, 2)) + 10 * Math.sin(x / 90);
    hill(S, { top: h1, base: 380, x0: -40, x1: W + 40, bottom: H, st: 20, row: 17, r: 4.7, z: 0, round: 60, colors: [hex('#8f9ad0'), hex('#5f6bb0'), hex('#3b4688'), hex('#262f66')] });
    const h2 = (x) => 470 - 250 * Math.exp(-Math.pow((x - 2140) / 430, 2)) - 30 * Math.exp(-Math.pow((x - 900) / 300, 2)) + 8 * Math.sin(x / 70);
    for (const [x, y, R] of [[1760, 370, 46], [1840, 330, 58]]) ovoid(S, [x, y, 100], [R, R * 1.1, R], 20, hex('#2d5a63'));
    hill(S, { top: h2, base: 520, x0: -60, x1: W + 80, bottom: H, st: 17, row: 50, r: 6.2, z: 160, round: 60, stitch: 'shell', colors: [hex('#7f78bd'), hex('#574f9c'), hex('#383475'), hex('#22245a'), deep] });
    const h3 = (x) => 640 - 150 * Math.exp(-Math.pow((x - 260) / 520, 2)) + 6 * Math.sin(x / 60);
    hill(S, { top: h3, base: 670, x0: -60, x1: W + 80, bottom: H, st: 30, row: 25, r: 7, z: 330, round: 60, colors: [p('#2f7f7c', '#4a50c4', 0.3), hex('#1f4a63'), hex('#152450'), deep] });
    // a cottage with its lights on
    const hx = 420, hy = 440; const wall = (a, b) => [hx - 66 + a * 15, hy + b * 13, 420]; for (let b = 0; b < 9; b++) for (let a = 0; a < 9; a++) { const win = b > 2 && b < 6 && ((a > 0 && a < 4) || (a > 4 && a < 8)); sc(S, wall, a, b, 3.6, win ? hex('#ffd05a').map((v, i) => v * [4.6, 3.6, 1.6][i]) : hex('#d8c3d6')); }
    for (let b = 0; b < 6; b++) { const w = 10 + b * 1.1, roof = (a, bb) => [hx - 6 + (a - w / 2 + 0.5) * 15, hy - 72 + bb * 13, 445]; for (let a = 0; a < w; a++) sc(S, roof, a, b, 3.7, hex('#d6527a')); }
    for (let i = 0; i < 26; i++) { const x = rnd() < 0.5 ? lerp(-20, 640, rnd()) : lerp(1500, 2420, rnd()), y = lerp(620, 780, rnd()), q = lerp(12, 22, rnd()); flower(S, x, y, 460, q, { color: rnd() < 0.6 ? C.cream : C.lilac, heart: C.butter, petals: 6, squash: 0.65, r: q * 0.13 }); }
    S.render(OUT + 'night.webp', { ao: 8, reach: 30, quality: 76, ...lit, fade: { color: deep, from: 600, to: 880 } });
  },
  moon() {
    reseed(19); const S = new Scene(560, 560, 2);
    roundV(S, 280, 280, 60, 3, 8, 34, (b) => [C.cream, C.cream, mix(C.cream, C.butter, 0.25), C.cream, mix(C.cream, C.butter, 0.35), C.cream, C.cream, mix(C.cream, C.butter, 0.2)][b], 70);
    const mid = Array.from({ length: 40 }, (_, i) => i); for (const i of mid) { const a = (i / 40) * TAU; S.strand([[280, 280, -34], [280 + Math.cos(a) * 226, 280 + Math.sin(a) * 226, -60]], { r: 22, color: hex('#d9c08e'), smooth: true }); }
    S.render(OUT + 'moon.webp', { ao: 10, quality: 84, hair: 0.7 });
  },
  // option 5: one tree, leaf by leaf
  tree() {
    reseed(43); const W = 1700, H = 1300, S = new Scene(W, H, 2), tips = [], bark = [hex('#8a5a3c'), hex('#a5714d'), hex('#6d4630')];
    const grow = (x, y, z, an, len, r, d) => {
      const bend = jit(0.45), x1 = x + Math.cos(an) * len * 0.5, y1 = y + Math.sin(an) * len * 0.5, x2 = x1 + Math.cos(an + bend) * len * 0.5, y2 = y1 + Math.sin(an + bend) * len * 0.5;
      cord(S, [[x, y, z], [x1, y1, z + 5], [x2, y2, z + 6]], r, bark[d % 3]); if (d >= 2) for (let i = 1; i <= 4; i++) tips.push([lerp(x1, x2, i / 4), lerp(y1, y2, i / 4), z + 6, an + bend]);
      if (d < 6 && x2 > 90 && x2 < 1610 && y2 < 900) for (const s of [-1, 1]) grow(x2, y2, z + jit(16), an + bend * 0.6 + s * lerp(0.28, 0.62, rnd()) * (d ? 1 : 1.3), len * lerp(0.72, 0.86, rnd()), Math.max(2.6, r * 0.7), d + 1);
    };
    for (const o of [-34, -12, 12, 34]) cord(S, [[850 + o * 2.6, 1210, 0], [850 + o * 0.9, 1080, 14], [850 + o * 0.7, 960, 18], [850 + o * 1.3, 850, 12]], 15, bark[(o + 34) % 3]);
    grow(822, 870, 0, -2.42, 196, 14, 0); grow(850, 860, 6, -1.6, 186, 14, 0); grow(880, 870, 0, -0.72, 196, 14, 0);
    const greens = [hex('#a9b86a'), hex('#7f9a5a'), hex('#d8c56a'), hex('#c9cf8a'), hex('#5f8566')];
    for (const [x, y, z, an] of tips) for (let k = 0; k < 3; k++) { const a = an + (k % 2 ? 1 : -1) * lerp(0.35, 1.1, rnd()), l = lerp(30, 48, rnd()), w = l * 0.3, c = greens[Math.floor(rnd() * 5)], ca = Math.cos(a), sa = Math.sin(a), zz = z + 10 + rnd() * 46;
      for (let q = 0; q < 2; q++) { const P = []; for (let i = 0; i < 10; i++) { const t = (i / 10) * TAU, u = (1 - Math.cos(t)) / 2, v = Math.sin(t) * w * (1 - q * 0.5) * (1 - u * 0.3); P.push([x + ca * u * l - sa * v, y + sa * u * l + ca * v, zz + 3 + q * 2]); } S.strand(P, { r: 3.5, color: c, closed: true }); } }
    for (let i = 0; i < 46; i++) { const [x, y, z] = tips[Math.floor(rnd() * tips.length)]; flower(S, x + jit(14), y + jit(14), z + 74, lerp(17, 27, rnd()), { color: rnd() < 0.7 ? C.blush : C.cream, heart: C.butter, petals: 5, squash: 0.9, r: 2.9 }); }
    const g = (x) => 1190 - 60 * Math.exp(-Math.pow((x - 850) / 330, 2)) + 170 * Math.pow(Math.abs(x - 850) / 740, 5);
    hill(S, { top: g, base: 1200, x0: 60, x1: 1640, bottom: H, st: 26, row: 22, r: 6.1, z: 60, round: 60, colors: [hex('#dfe0a4'), hex('#b9c78c'), hex('#a9b9a4'), hex('#c3bfe0')] });
    for (const [x, y, q, c] of [[640, 1190, 24, C.cream], [1010, 1180, 28, C.blush], [1130, 1222, 22, C.cream], [520, 1236, 22, C.blush], [740, 1238, 18, C.butter]]) flower(S, x, y, 130, q, { color: c, heart: C.marigold, petals: 6, squash: 0.7, r: q * 0.12 });
    S.render(OUT + 'tree.webp', { ao: 8, reach: 30, quality: 78, sun: [1.2, 1.06, 0.9], sky: [0.36, 0.36, 0.5] });
  },
  // a scalloped edging that tiles sideways: ten shells, each drawn alike either side of the seam
  edge() {
    const W = 1200, S = new Scene(W, 190, 2), st = 20, y = mix(C.cream, C.blush, 0.3), f = (a, b) => [a * st, 62 + b * 66, b * 6];
    for (let b = 0; b < 2; b++) for (let i = -1; i <= 10; i++) { reseed(100 + b * 50 + ((i + 10) % 10)); shell(S, f, i * 6 + (b ? 0 : 3), b, 6, 7.4, y); }
    S.render(OUT + 'edge.webp', { ao: 9, quality: 84, hair: 0.8, fade: { color: hex('#f9e8ea'), from: 95, to: 175 } });
  },
  granny() {
    const cols = [C.butter, C.rose, C.cream, C.indigo];
    for (let k = 0; k < 5; k++) { reseed(33); const S = new Scene(820, 820, 2), n = [1, 2, 3, 4, 4][k]; granny(S, 410, 400, 129, n, cols, k === 4 ? C.marigold : null); S.render(OUT + `granny-${k + 1}.webp`, { ao: 10, quality: 82, shadow: { dx: 8, dy: 18, blur: 14, a: 0.5 } }); }
  },
  pieces() {
    const sh = { ao: 10, quality: 82, shadow: { dx: 8, dy: 18, blur: 14, a: 0.45 } };
    { reseed(3); const S = new Scene(720, 720, 2), R = roundV(S, 360, 352, 0, 6, 7, 36, (b) => [C.cream, C.cream, C.rose, C.rose, C.cream, C.rose, C.rose][b]);
      const n = 14, f = (a, b) => { const an = (a / (n * 6)) * TAU, q = R + 44 - b * 50; return [360 + Math.cos(an) * q, 352 + Math.sin(an) * q, 0]; };
      for (let i = 0; i < n; i++) shell(S, f, i * 6, 0, 6, 8, C.cream); S.render(OUT + 'coaster.webp', sh); }
    { reseed(4); const S = new Scene(720, 720, 2); flower(S, 360, 350, 0, 300, { color: C.butter, heart: C.brown, petals: 13, layers: 2, squash: 1, r: 12.5, heartR: 0.34 }); S.render(OUT + 'sunflower.webp', sh); }
    { reseed(6); const S = new Scene(720, 720, 2), cx = 360, top = 150, H = 330, W = 250;
      const rows = 12; for (let b = 0; b < rows; b++) { const f = (a, bb) => { const t = clamp((bb + 0.8) / rows, 0.02, 1), rad = W * Math.pow(Math.sin(t * Math.PI / 2), 0.72), n = Math.round((TAU * W * Math.pow(Math.sin(clamp((b + 0.8) / rows) * Math.PI / 2), 0.72)) / 34), an = (a / n) * TAU; return [cx + Math.sin(an) * rad, top + H * Math.pow(t, 1.25) + Math.cos(an) * rad * 0.08, Math.cos(an) * rad * 0.8]; };
        const n = Math.round((TAU * W * Math.pow(Math.sin(clamp((b + 0.8) / rows) * Math.PI / 2), 0.72)) / 34); for (let a = -Math.ceil(n / 4); a <= n / 4; a++) sc(S, f, a, b, 8.2, b > 6 && b < 9 ? C.cream : C.indigo); }
      const g = (a, b) => { const an = (a / 46) * Math.PI - Math.PI / 2; return [cx + Math.sin(an) * (W + 14), top + H - 8 + b * 92 + Math.cos(an) * 26, 26 + Math.cos(an) * W * 0.8]; };
      for (let a = 0; a <= 46; a += 2) post(S, g, a, 0, a, 1, 10.5, C.marigold, 1); chain(S, g, 0, 45, 1, 6, C.marigold, 0.5); chain(S, g, 0, 45, 0, 6, C.marigold, 0.5);
      for (let i = 0; i < 520; i++) { const u = rnd() * TAU, v = Math.acos(lerp(-0.35, 1, rnd())), q = 78 * lerp(0.86, 1.05, rnd()), d = [Math.sin(v) * Math.cos(u), Math.sin(v) * Math.sin(u), Math.cos(v)]; S.strand([0.3, 0.7, 1].map((k) => [cx + d[0] * q * k + jit(3), 122 + d[1] * q * k + jit(3), 30 + d[2] * q * k]), { r: 5, color: C.cream, fuzz: 2 }); }
      S.render(OUT + 'beanie.webp', sh); }
    { reseed(8); const S = new Scene(720, 720, 2), body = mix(C.blush, C.cream, 0.45), st = 23;
      for (const s of [-1, 1]) { ovoid(S, [360 + s * 62, 142, -20], [38, 122, 26], st, body, { tilt: s * 0.16 }); ovoid(S, [360 + s * 62, 152, 8], [17, 86, 14], 17, C.rose, { tilt: s * 0.16 }); }
      ovoid(S, [360, 520, 0], [122, 128, 110], st, C.sky); ovoid(S, [360, 320, 60], [142, 122, 120], st, body);
      for (const s of [-1, 1]) { ovoid(S, [360 + s * 124, 494, 70], [34, 76, 34], 20, body, { tilt: s * 0.5 * -1 }); ovoid(S, [360 + s * 68, 636, 100], [54, 38, 60], 20, body);
        S.strand([[360 + s * 58, 312, 172], [360 + s * 58, 313, 173]], { r: 14, color: C.ink, smooth: true, gloss: 1.2 }); ovoid(S, [360 + s * 94, 352, 118], [21, 14, 10], 12, C.rose); }
      S.strand([[346, 344, 184], [360, 350, 188], [374, 344, 184], [360, 340, 188]], { r: 5, color: C.rose, closed: true }); S.strand([[360, 352, 184], [360, 366, 183], [344, 376, 178]], { r: 3.2, color: C.rose }); S.strand([[360, 366, 183], [376, 376, 178]], { r: 3.2, color: C.rose });
      S.render(OUT + 'bunny.webp', sh); }
    { reseed(12); const S = new Scene(720, 720, 2), cl = [C.lilac, C.grape, C.lilac, C.cream];
      const f = (a, b) => { const t = b / 11, sway = Math.sin(t * 5) * 9; return [360 + sway + (a - 9) * 17.5, 104 + b * 45 + 5 * Math.sin(a * 0.35), 16 * Math.sin(a * 0.35 + b * 0.3)]; };
      for (let b = 0; b < 11; b++) for (let a = b % 2 ? 3 : 0; a <= 18; a += 6) shell(S, f, clamp(a, 1.6, 16.4), b, 6, 6.6, cl[Math.floor(b / 2) % 4]);
      for (let i = 0; i <= 18; i++) for (let q = 0; q < 2; q++) { const p = f(i, 10.9), d = jit(9); S.strand([[p[0], p[1] - 6, p[2]], [p[0] + d * 0.4, p[1] + 30, p[2] + 8], [p[0] + d, p[1] + 74 + jit(9), p[2]]], { r: 4.6, color: C.cream }); }
      S.render(OUT + 'scarf.webp', sh); }
  },
};

const pick = process.argv.slice(2);
for (const [k, fn] of Object.entries(jobs)) if (!pick.length || pick.includes(k)) { console.time(k); fn(); console.timeEnd(k); }
