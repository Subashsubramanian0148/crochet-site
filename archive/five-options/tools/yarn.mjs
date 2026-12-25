// A small yarn renderer. Every image on the site is drawn here, one strand at a
// time: strands are stamped into a depth buffer, then lit, shadowed and fuzzed.
import { deflateSync } from 'node:zlib';
import { writeFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

let seed = 7;
export const reseed = (n) => { seed = n; };
export const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
export const jit = (a) => (rnd() - 0.5) * 2 * a;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const hex = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
export const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const ramp = (stops, t) => {
  const x = clamp(t) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x));
  return mix(stops[i], stops[i + 1], x - i);
};

const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi;
  const u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
};

export class Scene {
  constructor(w, h, ss = 2) {
    this.ow = w; this.oh = h; this.ss = ss;
    this.w = w * ss; this.h = h * ss;
    const n = this.w * this.h;
    this.z = new Float32Array(n).fill(-1e9);
    this.nx = new Float32Array(n); this.ny = new Float32Array(n);
    this.col = new Float32Array(n * 3);
    this.gr = new Float32Array(n);           // groove darkening
    this.sp = new Float32Array(n);           // gloss
    this.hairs = [];
  }

  // pts: [[x,y,z],...] in output pixels. r: number or fn(t 0..1).
  strand(pts, { r, color, ply = 3, twist = 0.85, smooth = false, closed = false, fuzz = 1, gloss = 0 }) {
    const ss = this.ss, W = this.w, H = this.h, n = pts.length;
    const rf = typeof r === 'function' ? r : () => r;
    const seg = closed ? n : n - 1;
    const at = (i) => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
    const S = [];
    for (let i = 0; i < seg; i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1], (p2[2] - p1[2]) * 0.6);
      const k = Math.max(2, Math.ceil(len / (rf(i / seg) * 0.28)));
      for (let j = 0; j < k; j++) {
        const t = j / k, t2 = t * t, t3 = t2 * t, q = [0, 0, 0];
        for (let c = 0; c < 3; c++) q[c] = 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3);
        S.push([q[0], q[1], q[2], rf((i + t) / seg)]);
      }
    }
    if (!closed) { const e = pts[n - 1]; S.push([e[0], e[1], e[2], rf(1)]); }
    const tone = smooth ? 1 : 1 + jit(0.06), ph0 = rnd() * 6.28, id = Math.floor(rnd() * 9999);
    let s = 0;
    for (let i = 0; i < S.length; i++) {
      const p = S[i], a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      if (i) s += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
      const R = p[3] * ss, cx = p[0] * ss, cy = p[1] * ss, cz = p[2] * ss;
      const x0 = Math.max(0, Math.ceil(cx - R)), x1 = Math.min(W - 1, Math.floor(cx + R));
      const y0 = Math.max(0, Math.ceil(cy - R)), y1 = Math.min(H - 1, Math.floor(cy + R));
      const end = !closed && (i === 0 || i === S.length - 1);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy;
        if (d2 >= R * R) continue;
        const al = dx * tx + dy * ty, u = clamp((dy * tx - dx * ty) / R, -0.999, 0.999);
        let zz = cz + Math.sqrt(R * R - d2);
        const o = y * W + x;
        let nx = -ty * u, ny = tx * u, g = 1, f = 1;
        if (end) { nx = dx / R; ny = dy / R; }
        if (!smooth) {
          const th = Math.asin(u), phase = th * (ply / 2) + ((s * ss + al) / R) * twist + ph0;
          const c = Math.cos(phase), sn = Math.sin(phase);          // one ply per half turn
          const bump = Math.abs(c);
          zz += (bump - 0.6) * R * 0.16;
          const k = 0.5 * sn * Math.sign(c) * (0.35 + 0.65 * (1 - bump));
          nx += (-ty * 0.8 + tx * 0.6) * k; ny += (tx * 0.8 + ty * 0.6) * k;
          g = 0.5 + 0.5 * Math.min(1, bump * 2.1);
          f = 0.88 + 0.24 * noise(phase * 5 + id, ((s * ss + al) / R) * 1.1 - th * 2);
        }
        if (zz <= this.z[o]) continue;
        this.z[o] = zz; this.nx[o] = nx; this.ny[o] = ny; this.gr[o] = g; this.sp[o] = gloss;
        this.col[o * 3] = color[0] * f * tone; this.col[o * 3 + 1] = color[1] * f * tone; this.col[o * 3 + 2] = color[2] * f * tone;
      }
      if (!smooth && fuzz && rnd() < 0.34 * fuzz) this.hairs.push([p[0], p[1], p[2], p[3], tx, ty, color]);
    }
  }

  blur(src, rad) {
    const { w, h } = this, tmp = new Float32Array(src.length), out = new Float32Array(src.length), n = rad * 2 + 1;
    for (let y = 0; y < h; y++) { let a = 0; const o = y * w; for (let x = -rad; x <= rad; x++) a += src[o + clamp(x, 0, w - 1)];
      for (let x = 0; x < w; x++) { tmp[o + x] = a / n; a += src[o + Math.min(w - 1, x + rad + 1)] - src[o + Math.max(0, x - rad)]; } }
    for (let x = 0; x < w; x++) { let a = 0; for (let y = -rad; y <= rad; y++) a += tmp[clamp(y, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) { out[y * w + x] = a / n; a += tmp[Math.min(h - 1, y + rad + 1) * w + x] - tmp[Math.max(0, y - rad) * w + x]; } }
    return out;
  }

  // ao: radius in output px of the creases. shadow: drop shadow {dx,dy,blur,a}
  render(file, { ao = 8, reach = 26, shadow = null, quality = 82, hair = 1, sun = [1.16, 1.08, 0.96], sky: skyc = [0.34, 0.36, 0.46], fade = null } = {}) {
    const { w, h, ss } = this, n = w * h, mask = new Float32Array(n), zf = new Float32Array(n);
    let lo = 1e9; for (let i = 0; i < n; i++) if (this.z[i] > -1e8) { mask[i] = 1; lo = Math.min(lo, this.z[i]); }
    for (let i = 0; i < n; i++) zf[i] = mask[i] ? this.z[i] - lo : 0;
    const R1 = Math.round(ao * ss * 0.35), R2 = Math.round(ao * ss * 1.3);
    const m1 = this.blur(mask, R1), b1 = this.blur(zf, R1), m2 = this.blur(mask, R2), b2 = this.blur(zf, R2);
    const L = [-0.42, -0.62, 0.66], out = new Float32Array(n * 4);
    const step = Math.max(1, (reach * ss) / 22);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!mask[i]) continue;
      let nx = this.nx[i], ny = this.ny[i], q = nx * nx + ny * ny;
      if (q > 0.98) { const k = Math.sqrt(0.98 / q); nx *= k; ny *= k; q = 0.98; }
      const nz = Math.sqrt(1 - q), zz = zf[i];
      const d1 = (b1[i] / Math.max(m1[i], 0.05) - zz) / (ao * ss), d2 = (b2[i] / Math.max(m2[i], 0.05) - zz) / (ao * ss * 2);
      const occ = clamp(1 - Math.max(0, d1) * 0.75, 0.3, 1) * clamp(1 - Math.max(0, d2) * 0.5, 0.62, 1);
      let sh = 1;
      for (let k = 1; k <= 22; k++) {
        const t = k * step, X = Math.round(x + L[0] * t), Y = Math.round(y + L[1] * t);
        if (X < 0 || Y < 0 || X >= w) break; if (Y >= h) break;
        const o = Y * w + X, over = zf[o] - (zz + L[2] * t + ss);
        if (mask[o] && over > 0) sh = Math.min(sh, 1 - clamp(over / (3 * ss)) * 0.75);
        if (sh < 0.27) break;
      }
      const lam = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
      const sky = 0.5 - ny * 0.5, g = this.gr[i];
      const dif = Math.pow(lam * 0.85 + 0.15, 1.15) * sh;
      const spec = this.sp[i] ? Math.pow(Math.max(0, 2 * (nx * L[0] + ny * L[1] + nz * L[2]) * nz - L[2]), 24) * this.sp[i] * sh : 0;
      const rim = Math.pow(1 - nz, 3) * 0.1;
      for (let c = 0; c < 3; c++) {
        const a = this.col[i * 3 + c], amb = skyc[c] * (0.55 + 0.45 * sky), sn = sun[c];
        const lit = (amb + dif * sn) * occ * g;
        // light bounces between fibres, so shade keeps its saturation
        out[i * 4 + c] = lerp(Math.pow(a, 1.25) * lit * 1.05, a * lit, clamp(lit)) + rim * a * occ + spec;
        if (fade) out[i * 4 + c] = lerp(out[i * 4 + c], fade.color[c], Math.pow(clamp((y / ss - fade.from) / (fade.to - fade.from)), 1.4));
      }
      out[i * 4 + 3] = 1;
    }
    // loose fibres
    for (const [hx, hy, hz, hr, tx, ty, color] of this.hairs) {
      if (rnd() > hair) continue;
      const side = rnd() < 0.5 ? -1 : 1, dir = rnd() < 0.5 ? -1 : 1;
      let x = (hx - ty * side * hr * 0.8) * ss, y = (hy + tx * side * hr * 0.8) * ss, a = Math.atan2(ty * dir + tx * side * 0.7, tx * dir - ty * side * 0.7);
      const len = hr * ss * lerp(0.6, 1.9, rnd()), bend = jit(0.09) / ss, al = lerp(0.1, 0.34, rnd()), zt = hz * ss - lo;
      for (let k = 0; k < len; k++) {
        a += bend; x += Math.cos(a); y += Math.sin(a);
        const X = Math.round(x), Y = Math.round(y); if (X < 0 || Y < 0 || X >= w || Y >= h) break;
        const o = Y * w + X; if (mask[o] && zf[o] > zt + hr * ss * 1.4) continue;
        const f = al * (1 - k / len), i4 = o * 4, pa = out[i4 + 3], na = f + pa * (1 - f);
        for (let c = 0; c < 3; c++) out[i4 + c] = ((color[c] * 1.05 + 0.06) * f + out[i4 + c] * pa * (1 - f)) / na;
        out[i4 + 3] = na;
      }
    }
    // resolve to output size
    const { ow, oh } = this, px = new Float32Array(ow * oh * 4);
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let j = 0; j < ss; j++) for (let k = 0; k < ss; k++) { const o = ((y * ss + j) * w + x * ss + k) * 4, q = out[o + 3]; r += out[o] * q; g += out[o + 1] * q; b += out[o + 2] * q; a += q; }
      const o = (y * ow + x) * 4; if (a) { px[o] = r / a; px[o + 1] = g / a; px[o + 2] = b / a; } px[o + 3] = a / (ss * ss);
    }
    let shd = null;
    if (shadow) {
      const s0 = new Float32Array(ow * oh);
      for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) { const X = x - shadow.dx, Y = y - shadow.dy; if (X >= 0 && Y >= 0 && X < ow && Y < oh) s0[y * ow + x] = px[(Y * ow + X) * 4 + 3]; }
      const me = { w: ow, h: oh }; shd = this.blur.call(me, this.blur.call(me, s0, shadow.blur), shadow.blur);
    }
    const raw = Buffer.alloc((ow * 4 + 1) * oh), tone = (v) => { v = Math.max(0, v); v = v < 0.7 ? v : 0.7 + (1 - Math.exp(-(v - 0.7) / 0.3)) * 0.3; return Math.round(255 * Math.pow(Math.min(1, v), 1 / 2.2)); };
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
      const i = (y * ow + x) * 4, o = y * (ow * 4 + 1) + 1 + x * 4; let a = px[i + 3], c = [tone(px[i]), tone(px[i + 1]), tone(px[i + 2])];
      if (shd) { const s = shd[y * ow + x] * shadow.a, na = a + s * (1 - a); if (na > 0) c = c.map((v, k) => Math.round((v * a + [38, 32, 74][k] * s * (1 - a)) / na)); a = na; }
      raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2]; raw[o + 3] = Math.round(a * 255);
    }
    writePng(file.replace(/\.webp$/, '.png'), ow, oh, raw);
    if (file.endsWith('.webp')) { const p = file.replace(/\.webp$/, '.png'); execFileSync('cwebp', ['-quiet', '-q', String(quality), '-alpha_q', '90', '-m', '6', p, '-o', file]); unlinkSync(p); }
  }
}

function writePng(file, w, h, raw) {
  const T = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
  const crc = (b) => { let c = -1; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 6;
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]));
}

/* ---------- stitches, laid on any surface f(a, b) -> [x, y, z] ---------- */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export function place(f, a, b, lift) {
  const e = 0.05, p = f(a, b), u = sub(f(a + e, b), f(a - e, b)), v = sub(f(a, b + e), f(a, b - e));
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1; if (n[2] < 0 && f.flip !== false) n = n.map((q) => -q);
  return [p[0] + (n[0] / l) * lift, p[1] + (n[1] / l) * lift, p[2] + (n[2] / l) * lift, n[2] / l];
}

// single crochet: the little V
export function sc(S, f, a, b, r, color) {
  if (place(f, a, b, 0)[3] < 0.02) return;
  for (const s of [-1, 1]) {
    const j = jit(0.03);
    S.strand([[s * 0.4, -0.78, -0.5], [s * 0.44, -0.4, 0.75], [s * 0.3 + j, 0.05, 1.05], [s * 0.1, 0.42, 0.55], [s * 0.02, 0.66, -0.7]].map(([x, y, l]) => place(f, a + x, b + y, l * r)), { r, color });
  }
}
// chain worked sideways: the braid along an edge
export function chain(S, f, a0, a1, b, r, color, sz = 0.42) {
  for (let a = a0; a < a1; a++) for (const s of [-1, 1])
    S.strand([[-0.35, 0, 0.1], [0.05, s * sz * 0.9, 0.9], [0.55, s * sz, 1.2], [0.95, s * sz * 0.35, 0.9], [1.15, 0, 0.1]].map(([x, y, l]) => place(f, a + x, b + y, l * r)), { r, color });
}
// double crochet: a tall twisted post
export function post(S, f, a0, b0, a1, b1, r, color, lift = 0.9) {
  const N = 9;
  for (const s of [0, Math.PI]) {
    const P = [];
    for (let i = 0; i <= N; i++) { const t = i / N, w = Math.cos(t * 5.4 + s) * 0.62 * r, z = Math.sin(t * 5.4 + s) * 0.45 * r;
      const p = place(f, lerp(a0, a1, t), lerp(b0, b1, t), lift * r + z), q = place(f, lerp(a0, a1, t + 0.02), lerp(b0, b1, t + 0.02), lift * r + z);
      const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; P.push([p[0] - (dy / l) * w, p[1] + (dx / l) * w, p[2]]); }
    S.strand(P, { r: r * 0.92, color });
  }
}
export function bobble(S, x, y, z, R, r, color) {
  const f = (a, b) => { const th = b * 0.42, ph = a; return [x + Math.sin(th) * Math.cos(ph) * R, y + Math.sin(th) * Math.sin(ph) * R, z + Math.cos(th) * R * 0.8]; };
  for (let k = 0; k < 5; k++) { const a = (k / 5 - 0.5) * 2; const P = []; for (let i = 0; i <= 8; i++) { const t = (i / 8) * 2 - 1; P.push([x + a * R * 0.8 * Math.sqrt(1 - t * t * 0.75), y + t * R, z + Math.sqrt(Math.max(0, 1 - t * t * 0.95 - a * a * 0.5)) * R * 0.75]); } S.strand(P, { r, color }); }
  return f;
}
export function ball(S, cx, cy, cz, R, r, color, bundles = 9, wraps = 9) {
  for (let k = 0; k < bundles; k++) {
    const az = k * 2.4 + 0.3, tl = k === bundles - 1 ? 1.15 : 0.35 + rnd() * 1.05;
    const n = [Math.sin(tl) * Math.cos(az), Math.sin(tl) * Math.sin(az), Math.cos(tl)];
    let u = Math.abs(n[2]) < 0.9 ? [-n[1], n[0], 0] : [1, 0, 0]; const l = Math.hypot(...u); u = u.map((v) => v / l);
    const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    const Rk = R - r - (bundles - 1 - k) * r * 0.32;
    for (let q = 0; q < wraps; q++) {
      const off = (q - (wraps - 1) / 2) * r * 1.78 / Rk, c = Math.cos(off) * Rk, d = Math.sin(off) * Rk, P = [];
      for (let i = 0; i < 40; i++) { const t = (i / 40) * Math.PI * 2, w = 1 + jit(0.004); P.push([0, 1, 2].map((m) => [cx, cy, cz][m] + (u[m] * Math.cos(t) * c + v[m] * Math.sin(t) * c) * w + n[m] * d)); }
      S.strand(P, { r, color, closed: true });
    }
  }
}
