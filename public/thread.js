// One strand of yarn, from the ball in the headline to the ball above the footer. It is drawn with a
// strip of real photographed yarn and grows as you scroll. The page reads the same without it.
// In a guide it runs from the photo down the margin, with a small loop at every section.
const main = document.querySelector('main'), word = main.querySelector('.loop-word'), ball = word?.querySelector('.loop-ball'), photo = main.querySelector('.g-photo');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const TILE = 600, STEP = 2, YARN = 46 / 120; // yarn width within the strip
const layer = document.createElement('div'); layer.className = 'thread'; layer.setAttribute('aria-hidden', 'true'); main.prepend(layer);
const strip = new Image(); strip.src = '/img/thread.webp';
const shade = document.createElement('canvas'); shade.width = shade.height = 64; // a soft dab, laid just ahead of the yarn so it falls on strands underneath
{ const g = shade.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, 'rgb(60 30 14 / .11)'); f.addColorStop(.55, 'rgb(60 30 14 / .07)'); f.addColorStop(1, 'rgb(60 30 14 / 0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); }

const turn = Math.PI * 2, range = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1), i));
const SHAPES = {
  // the yarn laid round once, crossing over itself
  loop(w, h) {
    const r = Math.min(w, h) * .4, cx = w / 2, cy = h * .5;
    return [[cx - r * .25, 0], [cx - r * .62, cy - r * .62], ...range(60, (t) => { const a = Math.PI - t * turn, k = r * (.94 + .12 * t); return [cx + Math.cos(a) * k, cy + Math.sin(a) * k]; }), [cx - r * 1.03, cy + r * .4], [cx - r * .92, cy + r * .85], [cx - r * .9, h]];
  },
  // each loop lies over one side of the last and under the other, so they really link
  chain(w, h) {
    const b = h * .32, a = b * 1.4, n = Math.max(3, Math.round((w - b * 2) / (a * 1.2))), lean = w - b * 1.1 - a, p = lean / (n + .25);
    const out = range(n * 32 + 9, (t) => { const f = Math.PI / 2 + t * (n + .25) * turn, y = h / 2 - Math.cos(f) * b; return [a + p * (f / turn - .25) - Math.sin(f) * a, y, t > .3 / n && t < 1 - .12 / n && y > h / 2 ? 1 : 0]; });
    const [x, y] = out[out.length - 1]; return [...out, [x + b * .6, y + b * .16], [x + b * .94, y + b * .55], [x + b * 1.05, y + b]];
  },
  // always turning, so there is never a sharp corner
  tangle(w, h) {
    const rx = w * .5, ry = h * .5;
    return [[w * .5, 0], ...range(300, (t) => { const a = turn * 8.25 * t - Math.PI / 2, k = .52 + .24 * Math.sin(turn * 2.3 * t + .6); return [w / 2 + rx * (k * Math.cos(a) + .24 * Math.sin(turn * 1.7 * t + .4)), h / 2 + ry * (k * Math.sin(a) + .22 * Math.cos(turn * 2.9 * t))]; }), [w * .42, h]];
  },
  rows(w, h, lose = 0) {
    const n = 11, g = h / (n - 1), out = [], half = (k) => (w / 2 - g / 2) * (1 - lose * k / (n - 1));
    for (let k = 0; k < n; k++) {
      const dir = k % 2 ? -1 : 1, y = k * g, from = k ? half(k) : half(0);
      out.push(...range(9, (t, i) => [w / 2 + dir * from * (t * 2 - 1), y + Math.sin(i * 2.1 + k * 1.7) * (i % 8 ? 1.4 : 0)]));
      if (k < n - 1) for (const t of [.2, .4, .6, .8]) { const a = Math.PI * (t - .5); out.push([w / 2 + dir * (half(k) + (half(k + 1) - half(k)) * t + Math.cos(a) * g / 2), y + g / 2 + Math.sin(a) * g / 2]); }
    }
    // round off the way in and the way out
    const r = g / 2, [ax, ay] = out[0], [zx, zy] = out[out.length - 1], s = Math.sign(zx - out[out.length - 4][0]) || 1;
    return [[ax - r, ay - r], [ax - r * .7, ay - r * .3], ...out, [zx + s * r * .7, zy + r * .3], [zx + s * r, zy + r]];
  },
  shrinking: (w, h) => SHAPES.rows(w, h, .84),
  through: (w, h) => [[w / 2, 0], [w / 2, h / 2], [w / 2, h]],
};

let X, Y, A, T, V, U, tiles = [], knots = [], chapters = [], now = 0, total = 0;

function plan() {
  const o = main.getBoundingClientRect(), wide = innerWidth > 760;
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height, r: r.right - o.left, b: r.bottom - o.top }; };
  const pts = [], marks = [];
  const end = () => pts[pts.length - 1];
  const go = (x, y) => { const [px, py] = end(), d = y - py; if (d > 40) for (const t of [.14, .28, .42, .56, .7, .86]) pts.push([px + (x - px) * t * t * (3 - 2 * t), py + d * t]); };
  const rail = (t, right) => { const x = right ? o.width - 10 : t.x + 8, bend = right ? -2 : 3; pts.push([x, t.y - 6], [x + bend, t.y + t.h * .5], [x, t.b - 4]); };
  const mark = (y0, i0, y1, el) => marks.push({ y0, i0, y1, i1: pts.length - 1, el });

  // out of the ball, behind the coil and the p, then down past the words
  const r = box(word ? word.querySelector('.loop-coil').parentElement : photo);
  if (word) {
    const b = box(ball.parentElement), s = r.w, lede = box(main.querySelector('.lede')), low = box(main.querySelector('.home-more')).b, p = box(word.lastElementChild);
    const mid = r.b + s * .2, right = Math.max(p.r, lede.r), x = Math.min(o.width - 12, right + Math.max(16, Math.min(80, s * .42))), soft = Math.min(46, x - right + 8);
    pts.push([b.x + s * .62, b.b - s * .12], [b.x + s * .7, b.b + s * .01], [b.r + s * .02, b.b + s * .17], [r.x + s * .3, r.b], [r.x + s * .38, r.b - s * .1], [r.x + s * .6, r.b - s * .1], [r.x + s * .72, r.b - s * .02], [r.r - s * .02, mid - 2], [r.r + s * .35, mid + 3]);
    pts.push([x - soft, mid], [x - soft * .3, mid + soft * .3], [x, mid + soft], [x + 2, lede.y], [x - 3, (lede.y + low) / 2], [x, low]); mark(b.b, 0, low, null);
  } else { const im = box(photo.querySelector('img')), x = im.r - 44; pts.push([x, im.b - 40], [x + 1, im.b], [x + 4, (im.b + r.b) / 2 + 4], [x, r.b + 14]); mark(im.y + im.h * .7, 0, r.b + 14, null); }

  main.querySelectorAll('[data-shape]').forEach((el) => {
    if (el.dataset.shape === 'knot') {
      const b = box(el), k = b.w / 2, x = b.x + k * .35, cx = b.x + k * 1.25, cy = b.y + k, [, py] = end();
      if (pts.length < 5) go(x, cy - k * 2.2); else for (let y = py + 150, s = 1; y < cy - k * 3.4; y += 150, s = -s) pts.push([x + s * k * .16, y]);
      const i0 = pts.length; pts.push([x, cy - k * 2], ...range(16, (t) => { const a = Math.PI * .9 - t * turn * .98; return [cx + Math.cos(a) * k * .82, cy + Math.sin(a) * k * .82]; }), [x + k * .12, cy + k * 1.7], [x, cy + k * 2.6]);
      mark(b.y - k, i0, b.b + k, null); return;
    }
    if (el.dataset.shape === 'tuck') {
      const b = box(el), i0 = pts.length, [px, py] = end();
      if (b.x > px + 200) pts.push([px + 2, b.b - 70], [px + 50, b.b + 6], [px + 150, b.b + 16], [(px + b.x) / 2 + 60, b.b + 10], [b.x - 40, b.b - 34], [b.x + 60, b.b - 60]);
      else pts.push([px, b.y - 30], [px + 6, b.y + b.h * .3], [b.x + 50, b.y + b.h * .45]);
      mark(py, i0 - 1, b.y + b.h * .7, null); return;
    }
    if (el.dataset.shape === 'lap') { // once and a half round the photo, in at the top and out at the foot, facing the next one
      const img = el.querySelector('img'), b = box(img), cx = b.x + b.w / 2, cy = b.y + b.h / 2, R = img.offsetWidth / 2, top = cy - R, d = cx < o.width / 2 ? -1 : 1, last = !el.nextElementSibling, // the photo may still be growing, so its size comes from the layout
        near = Math.max(7, R * .06), rounds = last ? 1.25 : 1.5;
      if (!el.previousElementSibling) { // past the end of the heading, then back underneath it
        const span = document.createRange(); span.selectNodeContents(el.closest('.laps').querySelector('h2')); const h = box(span), x = Math.min(o.width - 14, h.r + 60), y = (h.b + top - near) / 2 + 6;
        go(x, h.y - 30); pts.push([x + 4, h.y + h.h * .5], [x - 16, h.b + 14], [Math.min(x - 70, h.r - 20), y - 4], [(h.r + cx) / 2, y + 2]);
      }
      const i0 = pts.length; pts.push(...range(Math.round(rounds * 28), (t) => { const a = -Math.PI / 2 + d * t * rounds * turn, k = R + near * (1 + 1.5 * t); return [cx + Math.cos(a) * k, cy + Math.sin(a) * k]; }));
      if (last && wide) { const k = (R + near * 3) * Math.SQRT1_2; pts.push([cx + d * k, cy + k]); } // stay clear of the photo on the way to the ball
      mark(top - near, i0, cy + R + near, el); return;
    }
    const chapter = el.closest('.ch'), text = chapter.querySelector('.ch-text');
    if (el.dataset.shape === 'ball') {
      const b = box(el), i0 = pts.length;
      if (wide) { go(b.x + b.w * .5, b.y); pts.push([b.x + b.w * .5, b.y + 4], [b.x + b.w * .46, b.y + b.h * .3]); }
      else { rail(box(text), true); pts.push([o.width - 12, b.y + b.h * .1], [b.r - b.w * .16, b.y + b.h * .42]); }
      mark(b.y - 200, i0, b.y + b.h * .3, chapter); return;
    }
    const b = box(el), flip = end()[0] > b.x + b.w * .5 && el.dataset.shape !== 'tangle', shape = SHAPES[el.dataset.shape](b.w, b.h).map(([x, y, under]) => [b.x + (flip ? b.w - x : x), b.y + y, under]);
    go(...shape[0]); const i0 = pts.length; pts.push(...shape); mark(b.y, i0, b.b, chapter);
    if (!wide && text) { const t = box(text); if (t.y >= b.b - 5) rail(t, el.dataset.shape !== 'through' && end()[0] > b.x + b.w / 2); }
  });

  // a smooth curve through all of it, cut into even steps
  const dense = [], owner = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2, d = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || .01;
    const s = (a, b, c) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || .01, m = Math.hypot(c[0] - b[0], c[1] - b[1]) || .01; return [0, 1].map((k) => ((b[k] - a[k]) / l * m + (c[k] - b[k]) / m * l) / (l + m)); };
    const m1 = s(p0, p1, p2), m2 = s(p1, p2, p3), n = Math.max(2, Math.ceil(d / 5)); owner[i] = dense.length;
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; dense.push([0, 1].map((c) => (2 * t3 - 3 * t2 + 1) * p1[c] + (t3 - 2 * t2 + t) * m1[c] * d + (3 * t2 - 2 * t3) * p2[c] + (t3 - t2) * m2[c] * d).concat(p1[2] && p2[2] ? 1 : 0)); }
  }
  dense.push(end()); owner[pts.length - 1] = dense.length - 1;
  const len = [0]; for (let i = 1; i < dense.length; i++) len[i] = len[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]);
  total = Math.floor(len[len.length - 1] / STEP);
  X = new Float32Array(total + 1); Y = new Float32Array(total + 1); A = new Float32Array(total + 1); T = new Float32Array(total + 1); V = new Float32Array(total + 1); U = new Uint8Array(total + 1);
  const to = Math.max(6, Math.min(11, innerWidth * .0082)), from = word ? r.w * .052 : to;
  for (let i = 0, j = 0; i <= total; i++) {
    const s = i * STEP; while (j < len.length - 2 && len[j + 1] < s) j++;
    const f = (s - len[j]) / (len[j + 1] - len[j] || 1); X[i] = Math.min(o.width - 5, Math.max(5, dense[j][0] + (dense[j + 1][0] - dense[j][0]) * f)); U[i] = dense[j][2] || 0; Y[i] = dense[j][1] + (dense[j + 1][1] - dense[j][1]) * f;
    T[i] = from + (to - from) * Math.min(1, s / (r.w * 2)); V[i] = i ? V[i - 1] + STEP * 46 / T[i] : 0;
  }
  for (let i = 0; i <= total; i++) { const a = Math.max(0, i - 2), b = Math.min(total, i + 2); A[i] = Math.atan2(Y[b] - Y[a], X[b] - X[a]) - Math.PI / 2; }

  // which length should be out when the reading line reaches a given height
  const n = (i) => Math.round(len[owner[i]] / STEP); knots = []; chapters = [];
  for (const m of marks) { knots.push([m.y0, n(m.i0)], [m.y1, n(m.i1)]); if (m.el) chapters.push([m.el, n(m.i0)]); }
  for (let i = 1; i < knots.length; i++) knots[i][0] = Math.max(knots[i][0], knots[i - 1][0] + 1);
  knots[knots.length - 1][1] = total;

  layer.replaceChildren(); tiles = [];
  for (let k = 0; k * TILE < o.height; k++) { const c = document.createElement('canvas'); c.style.top = `${k * TILE}px`; c.width = c.height = 0; layer.append(c); tiles.push({ c, list: [], k: 0, live: false }); }
  for (let i = 0; i <= total; i++) { const m = T[i] * 1.4, a = Math.max(0, Math.floor((Y[i] - m) / TILE)), b = Math.min(tiles.length - 1, Math.floor((Y[i] + m) / TILE)); for (let k = a; k <= b; k++) tiles[k].list.push(i); }
}

// on the landing page the yarn waits for the loop to be wound, unless you scroll first
let held = false, opening = false;
const release = () => { if (held) { held = false; opening = scrollY < 40; wake(); } };

function wanted() {
  if (still.matches) return total;
  if (held) return 0;
  const room = document.documentElement.scrollHeight - innerHeight, p = room > 0 ? Math.min(1, Math.max(0, scrollY / room)) : 1;
  const y = innerHeight * (.74 + .26 * p) - main.getBoundingClientRect().top;
  if (p > .995) return total;
  let i = knots.findIndex((k) => k[0] > y); if (i < 0) return total; if (!i) return 0;
  const [ya, sa] = knots[i - 1], [yb, sb] = knots[i]; return sa + (sb - sa) * (y - ya) / (yb - ya);
}

function draw() {
  const top = -main.getBoundingClientRect().top, dpr = Math.min(2, devicePixelRatio || 1), w = layer.clientWidth, n = Math.round(now);
  tiles.forEach((t, k) => {
    const live = (k + 1) * TILE > top - 300 && k * TILE < top + innerHeight + 300;
    if (!live) { if (t.live) { t.c.width = t.c.height = 0; t.live = false; t.k = 0; } return; }
    if (!t.live) { t.c.width = w * dpr; t.c.height = TILE * dpr; t.live = true; t.k = 0; t.g = t.c.getContext('2d'); }
    const g = t.g; if (t.k && t.list[t.k - 1] > n) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, t.c.width, t.c.height); t.k = 0; }
    for (; n && t.k < t.list.length && t.list[t.k] <= n; t.k++) {
      const i = t.list[t.k], ahead = i + 3;
      g.globalCompositeOperation = U[i] ? 'destination-over' : 'source-over';
      if (i % 3 === 0 && ahead <= total && !U[i]) { const d = T[i] * 2.3; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.drawImage(shade, X[ahead] - d / 2, Y[ahead] - k * TILE - d / 2 + T[i] * .12, d, d); }
      const width = T[i] / YARN, c = Math.cos(A[i]) * dpr, s = Math.sin(A[i]) * dpr, sh = (STEP + .7) * 46 / T[i];
      g.setTransform(c, s, -s, c, X[i] * dpr, (Y[i] - k * TILE) * dpr); g.drawImage(strip, 0, V[i] % (strip.naturalHeight - sh), 120, sh, -width / 2, -STEP / 2 - .35, width, STEP + .7);
    }
  });
}

let busy = false, last = 0;
function frame(t) {
  const goal = wanted(), dt = Math.min(250, t - last || 16); last = t;
  const pull = (goal - now) * (1 - Math.exp(-dt / 130)); now += opening ? Math.min(pull, goal * dt / 800) : pull; if (Math.abs(goal - now) < 1.5 || still.matches) now = goal;
  if (ball && !still.matches) ball.style.rotate = `${-now * STEP / ball.offsetWidth}rad`; // it turns as the yarn runs out
  draw(); for (const [el, s] of chapters) el.classList.toggle('is-lit', goal >= s - 4);
  if (now !== goal) requestAnimationFrame(frame); else { busy = false; if (!held) opening = false; }
}
const wake = () => { if (!busy) { busy = true; last = 0; requestAnimationFrame(frame); } };
const rebuild = () => { const part = total ? now / total : 0; plan(); now = part * total; wake(); };

await Promise.all([strip.decode(), document.fonts.ready]);
document.documentElement.classList.add('has-thread');
if (word && !still.matches && scrollY < 40) {
  held = true; Promise.all([...word.querySelectorAll('img')].map((i) => i.decode())).then(() => import('/opening.js')).then((m) => m.open(word, strip, shade)).catch(() => word.classList.add('is-on')).then(release);
} else word?.classList.add('is-on');
rebuild(); addEventListener('scroll', () => { if (scrollY > 40) { release(); opening = false; } wake(); }, { passive: true }); still.addEventListener('change', wake);
let size = '', wait; new ResizeObserver(() => { const s = `${main.clientWidth}x${main.clientHeight}`; if (s === size) return; size = s; clearTimeout(wait); wait = setTimeout(rebuild, 120); }).observe(main);
