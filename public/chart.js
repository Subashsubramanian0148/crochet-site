// Stitch charts, drawn from the pattern's own counts so every mark is one stitch.
// Read anticlockwise from the top, the way a right-handed round is worked.
const NS = 'http://www.w3.org/2000/svg', C = 150, turn = Math.PI * 2;
const make = (tag, attrs, parent) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); parent?.append(el); return el; };
const f = (v) => v.toFixed(2);

// the marks themselves, from one point to another
const line = ([x, y], [X, Y], u = 1, ...ups) => { // one slash for a double, two for a treble, none for a half double
  const l = Math.hypot(X - x, Y - y), nx = -(Y - y) / l * 3.4 * u, ny = (X - x) / l * 3.4 * u, sx = (X - x) / l * 1.6 * u, sy = (Y - y) / l * 1.6 * u;
  const slash = (up) => { const mx = x + (X - x) * up, my = y + (Y - y) * up; return `M${f(mx - nx * .8 - sx)} ${f(my - ny * .8 - sy)}L${f(mx + nx * .8 + sx)} ${f(my + ny * .8 + sy)}`; };
  return `M${f(x)} ${f(y)}L${f(X)} ${f(Y)}M${f(X - nx)} ${f(Y - ny)}L${f(X + nx)} ${f(Y + ny)}${ups.map(slash).join('')}`;
};
const cross = ([x, y], [X, Y], u = 1) => { const l = Math.hypot(X - x, Y - y), nx = -(Y - y) / l * 2.6 * u, ny = (X - x) / l * 2.6 * u, mx = (x + X) / 2, my = (y + Y) / 2; return `M${f(x)} ${f(y)}L${f(X)} ${f(Y)}M${f(mx - nx)} ${f(my - ny)}L${f(mx + nx)} ${f(my + ny)}`; };
const chain = ([x, y], [X, Y], parent, attrs = {}) => {
  const g = make('g', attrs, parent), a = Math.atan2(Y - y, X - x) * 180 / Math.PI, l = Math.hypot(X - x, Y - y) / 3;
  for (const t of [1, 3, 5]) { const cx = f(x + (X - x) * t / 6), cy = f(y + (Y - y) * t / 6); make('ellipse', { cx, cy, rx: f(l * .44), ry: f(l * .27), transform: `rotate(${f(a)} ${cx} ${cy})` }, g); }
  return g;
};

// a round piece: plain rounds that start with a chain 3, or an edge of shells
function circle(round, i, rounds, g, put) {
  const at = (r, part) => { const a = -Math.PI / 2 - part * turn; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
  const inner = i ? 6 + i * 26 : 7, outer = 29 + i * 26, groups = 12, before = i ? rounds[i - 1].stitches : 0;
  if (round.shells) {
    const mid = (s) => (s + .5) / before - .5 / groups;
    for (let s = 0; s < round.shells; s++) {
      const c = mid(s * round.over + round.over / 2);
      for (let j = 0; j < round.size; j++) { const o = j - (round.size - 1) / 2; put(make('path', { d: line(at(inner + 1, c), at(outer + 11 - Math.abs(o) * 2.6, c + o * .0165), .85, .7) }, g)); }
      const [cx, cy] = at(inner + 3, mid((s + 1) * round.over)); put(make('circle', { cx: f(cx), cy: f(cy), r: 2.2, class: s === round.shells - 1 ? 'dot last' : 'dot' }, g));
    }
    return;
  }
  const per = round.stitches / groups;
  for (let s = 0; s < round.stitches; s++) {
    const grp = Math.floor(s / per), j = s % per, top = (s + .5) / round.stitches - .5 / groups;
    const base = i ? (grp * (before / groups) + Math.max(0, j - 1) + .5) / before - .5 / groups : top;
    const from = at(inner, base), to = at(outer, top);
    put(s ? make('path', { d: line(from, to, 1, .52) }, g) : chain(from, to, g));
  }
}

// a granny square: groups of three, worked from the top right corner. Each side is described once, by how far
// along it a mark sits (t, in working order) and how far out (r), then turned into place.
const D = 21.5, SIDES = [(t, r) => [C - t, C - r], (t, r) => [C - r, C + t], (t, r) => [C + t, C + r], (t, r) => [C + r, C - t]], TILT = [0, 90, 0, 90];
function square(round, i, rounds, g, put) {
  const n = i + 1, out = n * D, base = i ? i * D + 1 : 5, last = SIDES[3];
  const oval = ([x, y], tilt, class_) => put(make('ellipse', { cx: f(x), cy: f(y), rx: 3.7, ry: 2.2, transform: `rotate(${tilt} ${f(x)} ${f(y)})`, class: class_ }, g));
  const dot = ([x, y]) => put(make('circle', { cx: f(x), cy: f(y), r: 2, class: 'dot' }, g));
  const corner = (s) => { oval(SIDES[s](out - 4.6, out - .6), [22, -68, 22, -68][s], 'ch2'); oval(SIDES[(s + 1) % 4](-(out - 4.6), out - .6), [68, -22, 68, -22][s], 'ch2'); };
  if (round.border) { // single crochet: 23 along each side and 3 in every corner
    const r = i * D + 8, plus = ([x, y]) => put(make('path', { d: `M${f(x - 3)} ${f(y)}h6M${f(x)} ${f(y - 3)}v6`, class: 'sc' }, g)), spots = [];
    for (let k = 0; k < i; k++) { const c = (k - (i - 1) / 2) * 2 * D; if (k) spots.push(c - D); spots.push(c - 11.5, c, c + 11.5); }
    const turnIt = (s) => { plus(SIDES[s](r - 7.5, r + 1)); plus(SIDES[s](r + 1.5, r + 1.5)); plus(SIDES[(s + 1) % 4](-(r - 7.5), r + 1)); };
    spots.slice(-3).forEach((t) => plus(last(t, r))); turnIt(3);
    for (const s of [0, 1, 2]) { spots.forEach((t) => plus(SIDES[s](t, r))); turnIt(s); }
    spots.slice(0, -3).forEach((t) => plus(last(t, r))); return;
  }
  const group = (s, j, first) => { const c = (j - (n - 1) / 2) * 2 * D; for (const o of [-1, 0, 1]) { const from = SIDES[s](c + o * 1.2, base), to = SIDES[s](c + o * 11.5, out - 3); put(first && o < 0 ? chain(from, to, g) : make('path', { d: line(from, to, .85, .62) }, g)); } };
  const gap = (s, j) => oval(SIDES[s]((j - (n - 1) / 2) * 2 * D + D, out - 3), TILT[s], 'ch1');
  if (round.travel) { const c = (i - 1 - (i - 1) / 2) * 2 * D; dot(last(c, i * D + .5)); dot(last(c + 11.5, i * D + .5)); dot(last(i * D - 2, i * D - 2)); }
  group(3, n - 1, true); corner(3);
  for (const s of [0, 1, 2]) { for (let j = 0; j < n; j++) { group(s, j); if (j < n - 1) gap(s, j); } corner(s); }
  for (let j = 0; j < n - 1; j++) { group(3, j); gap(3, j); }
  dot(last((n - 1) * D - 11.5, out + .5)); // the slip stitch that closes the round
}

// a sunflower: a spiral of single crochet, then petals that each start from a chain. The back petals are drawn
// outside the front ones, because on the real thing they sit right behind them.
const TALL = { sc: 7, half: 13, double: 20, treble: 27 }, SLASH = { half: [], double: [.55], treble: [.45, .62] };
function flower(round, i, rounds, g, put) {
  const angle = (part) => -Math.PI / 2 - part * turn, at = (r, part) => { const a = angle(part); return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
  if (round.spiral) {
    const n = round.spiral, before = i ? rounds[i - 1].spiral : n, per = n / 6;
    for (let s = 0; s < n; s++) {
      const grp = Math.floor(s / per), j = s % per, top = (s + .5) / n, base = i ? (grp * (per - 1) + (j > round.grow ? j - 1 : j) + .5) / before : top, r = 8 + 7 * (i + top);
      put(make('path', { d: cross(at(r - 2.9, base), at(r + 2.6, top)), class: 'sc' }, g));
    }
    if (round.close) { const [cx, cy] = at(49.5, .5 / n); put(make('circle', { cx: f(cx), cy: f(cy), r: 1.9, class: 'dot' }, g)); }
    return;
  }
  const around = rounds.findLast((r) => r.spiral).spiral, { inner, pitch, work } = round;
  const slip = (k) => put(loop(at(inner - 3.4, (k - .5) / around), angle((k - .5) / around), round.loop, 1.9, 3.6, g));
  if (round.travel) slip(round.travel);
  for (let p = 0; p < round.petals; p++) {
    const k = round.first + p * round.over, a = angle((k - .5) / around), deg = a * 180 / Math.PI;
    const spot = (r, ahead) => [C + r * Math.cos(a) + ahead * Math.sin(a), C + r * Math.sin(a) - ahead * Math.cos(a)];
    const oval = ([x, y], tilt) => put(make('ellipse', { cx: f(x), cy: f(y), rx: f(pitch * .45), ry: 1.6, transform: `rotate(${f(deg + tilt)} ${f(x)} ${f(y)})`, class: 'ch' }, g));
    for (let c = 0; c < work.length; c++) oval(spot(inner + (c + .5) * pitch, 0), 0);
    oval(spot(inner + work.length * pitch + 1, 2.6), -60);
    work.forEach((kind, m) => { const r = inner + (work.length - m - .5) * pitch, from = spot(r, 2.8), to = spot(r, 2.8 + TALL[kind]); put(make('path', { d: kind === 'sc' ? cross(from, to, .8) : line(from, to, .62, ...SLASH[kind]), class: kind }, g)); });
    slip(k + round.over);
  }
}
// a slip stitch in one loop only: cupped from below for the front loop, capped from above for the back
function loop([x, y], a, which, dot, r, parent) {
  const g = make('g', { class: 'one-loop' }, parent), way = which === 'front' ? a + Math.PI : a, end = (t) => `${f(x + r * Math.cos(way + t))} ${f(y + r * Math.sin(way + t))}`;
  make('circle', { cx: f(x), cy: f(y), r: dot, class: 'dot' }, g); make('path', { d: `M${end(-1.2)}A${r} ${r} 0 0 1 ${end(1.2)}` }, g); return g;
}

/** A chart of the first `upto` rounds, with the last one strong and the ones to come faint.
 *  Rounds: { colour, stitches } or { colour, shells, size, over } for a circle; { colour, square } or { colour, border } for a granny square;
 *  { colour, spiral } or { colour, petals } for a sunflower. */
export function chart(rounds, upto) {
  const svg = make('svg', { viewBox: '0 0 300 300', role: 'img', 'aria-label': `Stitch chart of round ${upto}` });
  rounds.forEach((round, i) => {
    const g = make('g', { class: `rd ${i + 1 < upto ? 'was' : i + 1 === upto ? 'now' : 'next'} y-${round.colour.toLowerCase()}` }, svg);
    if (!i) make('circle', { cx: C, cy: C, r: rounds[0].square ? 3.5 : 4.5, class: 'ring' }, g);
    let k = 0; const put = (el) => el.style.setProperty('--i', k++);
    (rounds[0].square ? square : rounds[0].spiral ? flower : circle)(round, i, rounds, g, put);
    if (i + 1 === upto) g.style.setProperty('--gap', `${Math.round(1500 / k)}ms`);
  });
  return svg;
}

/** The small mark for one kind of stitch. */
export function symbol(kind) {
  const svg = make('svg', { viewBox: '0 0 40 40', 'aria-hidden': 'true' });
  if (kind === 'ring') make('circle', { cx: 20, cy: 20, r: 9 }, svg);
  if (kind === 'chain') make('ellipse', { cx: 20, cy: 20, rx: 9, ry: 5 }, svg);
  if (kind === 'slip') make('circle', { cx: 20, cy: 20, r: 4, class: 'dot' }, svg);
  if (kind === 'double') make('path', { d: line([20, 33], [20, 8], 1.9, .52) }, svg);
  if (kind === 'half') make('path', { d: line([20, 31], [20, 12], 1.9) }, svg);
  if (kind === 'treble') make('path', { d: line([20, 36], [20, 5], 1.9, .42, .62) }, svg);
  if (kind === 'loops') { loop([10, 20], -Math.PI / 2, 'front', 3.6, 7.5, svg); loop([30, 20], -Math.PI / 2, 'back', 3.6, 7.5, svg); }
  if (kind === 'twosingle') { make('path', { d: cross([19, 32], [11, 10], 1.7) }, svg); make('path', { d: cross([21, 32], [29, 10], 1.7) }, svg); }
  if (kind === 'two') { make('path', { d: line([20, 35], [8, 9], 1.3, .62) }, svg); make('path', { d: line([20, 35], [32, 9], 1.3, .62) }, svg); }
  if (kind === 'single') make('path', { d: 'M12 20h16M20 12v16' }, svg);
  if (kind === 'group') for (const x of [8, 20, 32]) make('path', { d: line([20 + (x - 20) * .1, 34], [x, 9], 1.1, .62) }, svg);
  if (kind === 'corner') { for (const [x, y] of [[6, 25], [8, 15], [13, 7], [27, 7], [32, 15], [34, 25]]) make('path', { d: line([20, 36], [x, y], .8, .7) }, svg); for (const x of [17.2, 22.8]) make('ellipse', { cx: x, cy: 5, rx: 2.6, ry: 1.7 }, svg); }
  if (kind === 'colour') { chain([20, 20], [20, 3], svg, { class: 'y-rose' }); chain([20, 37], [20, 20], svg, { class: 'y-mustard' }); }
  return svg;
}
