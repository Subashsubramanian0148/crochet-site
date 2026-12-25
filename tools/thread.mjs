// Cuts public/img/thread.webp (a straight, repeating strip of real yarn) and public/img/ring.webp
// (the ring without its tail) out of the photo tools/ring-source.png. Needs ffmpeg and cwebp.
import { execFileSync as run } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
const at = (p) => new URL(p, import.meta.url).pathname.replaceAll('%20', ' ');
const W = 1024, H = 1536, src = at('./ring-source.png');
const px = run('ffmpeg', ['-v', 'error', '-i', src, '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], { maxBuffer: 1e8 });
const get = (x, y, c) => { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, p = (i, j) => px[(j * W + i) * 3 + c]; return (p(X, Y) * (1 - fx) + p(X + 1, Y) * fx) * (1 - fy) + (p(X, Y + 1) * (1 - fx) + p(X + 1, Y + 1) * fx) * fy; };
// white background -> transparency
const lift = (r, g, b) => { const a = Math.min(1, Math.max(0, (249 - Math.min(r, g, b)) / 150)); return a ? [r, g, b].map((v) => Math.max(0, Math.min(255, (v - (1 - a) * 255) / a))).concat(a) : [0, 0, 0, 0]; };
const save = (data, w, h, out, scale) => { const tmp = at('./tmp.png'); run('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', ...(scale ? ['-vf', `scale=${scale}:flags=lanczos`] : []), '-frames:v', '1', '-update', '1', tmp], { input: data }); run('cwebp', ['-quiet', '-q', '88', '-alpha_q', '95', tmp, '-o', at(out)]); rmSync(tmp); };

// 1. the ring: photo pixels x 200-824, y 40-664, with the tail taken out
const R = 624, ring = Buffer.alloc(R * R * 4);
for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) {
  const X = x + 200, Y = y + 40, d = Math.hypot(X - 512, Y - 348);
  let sx = X, sy = Y;
  if (d > 289 && Math.abs(X - 512) < 46 && Y > 600) { const t = Math.atan2(Y - 348, X - 512) + (X < 512 ? .19 : -.19); sx = 512 + Math.cos(t) * d; sy = 348 + Math.sin(t) * d; } // where the tail was, borrow the shadow from beside it
  const [r, g, b, a] = lift(get(sx, sy, 0), get(sx, sy, 1), get(sx, sy, 2));
  ring.set([r, g, b, a * 255].map(Math.round), (y * R + x) * 4);
}
save(ring, R, R, '../public/img/ring.webp', '760:760');

// 2. the thread: follow the strand from under the ring to just before its loop, and straighten it
const mid = [];
for (let y = 664; y < 1066; y++) { let a = 1e9, b = 0; for (let x = 380; x < 700; x++) { const i = (y * W + x) * 3; if (px[i] - px[i + 1] > 70) { a = Math.min(a, x); b = Math.max(b, x); } } mid.push([(a + b) / 2, y]); }
const soft = mid.map((_, i) => { let x = 0, n = 0; for (let k = Math.max(0, i - 9); k <= Math.min(mid.length - 1, i + 9); k++) { x += mid[k][0]; n++; } return [x / n, mid[i][1]]; });
const line = [soft[0]]; const step = 0.5; let carry = 0;
for (let i = 1; i < soft.length; i++) { const [ax, ay] = soft[i - 1], [bx, by] = soft[i], l = Math.hypot(bx - ax, by - ay); let t = step - carry; while (t <= l) { line.push([ax + (bx - ax) * t / l, ay + (by - ay) * t / l]); t += step; } carry = l - (t - step); }
const half = 30, S = half * 4, L = line.length, strip = new Float32Array(S * L * 4);
for (let v = 0; v < L; v++) {
  const p = line[Math.max(0, v - 8)], q = line[Math.min(L - 1, v + 8)], n = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / n, ny = -(q[0] - p[0]) / n;
  for (let u = 0; u < S; u++) {
    const o = (u - S / 2 + .5) / 2, x = line[v][0] + nx * o, y = line[v][1] + ny * o; let [r, g, b, a] = lift(get(x, y, 0), get(x, y, 1), get(x, y, 2));
    a *= Math.min(1, Math.max(0, (18 - Math.abs(o)) / 4)); // keep the loose fibres, leave the photo's own shadow behind
    a = Math.min(1, Math.max(0, (a - .16) / .6)); // a firm edge, so the thin slices don't show as a fringe
    if (r - g < 70) { [r, g, b] = [178, 38, 86]; a *= .45; } // grey edge pixels take the yarn's own colour
    strip.set([r, g, b, a], (v * S + u) * 4);
  }
}
// 3. make it repeat: find where the twist lines up again, then blend the seam
const F = 90; let best = [1e18, 0];
for (let len = Math.floor(L * .6); len < L - F; len++) { let e = 0; for (let v = 0; v < F; v += 3) for (let u = 30; u < S - 30; u += 3) for (let c = 0; c < 3; c++) e += (strip[(v * S + u) * 4 + c] - strip[((v + len) * S + u) * 4 + c]) ** 2; if (e < best[0]) best = [e, len]; }
const len = best[1], out = Buffer.alloc(S * len * 4);
for (let v = 0; v < len; v++) for (let u = 0; u < S; u++) for (let c = 0; c < 4; c++) { const i = (v * S + u) * 4 + c, m = v < F ? v / F : 1, val = strip[i] * m + (m < 1 ? strip[((v + len) * S + u) * 4 + c] * (1 - m) : 0); out[i] = Math.round(c === 3 ? val * 255 : val); }
save(out, S, len, '../public/img/thread.webp');
console.log(`thread strip ${S}x${len}, yarn about ${27 * 2}px of ${S}px`);
