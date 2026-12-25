// The landing page opening. The ball rolls in and knocks the l, its yarn winds itself into the second o, the coil is
// pulled tight against the p, and then thread.js lets the yarn run on down the page.
const turn = Math.PI * 2, STEP = 2, TURNS = 7, LAND = 1.05, WIND = .9, TIGHT = 2.15, END = 3, PACE = 1.45;
const clamp = (v) => Math.min(1, Math.max(0, v)), swing = (t) => (t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
const land = (t) => 1 + 1.9 * (t - 1) ** 3 + .9 * (t - 1) ** 2; // rolls a touch too far, then back
const spring = (t, stiff, soft) => (t < 0 ? 0 : Math.exp(-soft * t) * Math.sin(stiff * t));

export function open(word, strip, shade) {
  const ball = word.querySelector('.loop-ball'), coil = word.querySelector('.loop-coil'), [l, p] = word.querySelectorAll('b');
  const dpr = Math.min(2, devicePixelRatio || 1), size = coil.offsetWidth, from = ball.getBoundingClientRect(), run = from.right + 30, wide = size * .052;
  const c = document.createElement('canvas'); c.className = 'open-coil'; c.width = c.height = size * dpr; coil.after(c); const g = c.getContext('2d');

  // the strand wanders in and out as it goes round, so the turns cross each other the way wound yarn does
  const path = [], n = Math.round(TURNS * turn * size * .39 / STEP);
  for (let i = 0; i <= n; i++) { const a = i / n * TURNS * turn, r = size * (.387 + .073 * Math.sin(a * .83 - 1.2)); path.push([size / 2 + Math.cos(Math.PI - a) * r, size / 2 + Math.sin(Math.PI - a) * r]); }
  const across = wide * 120 / 46, slice = (STEP + .9) * 46 / wide; let laid = 0;
  const lay = (to) => { for (; laid < to; laid++) {
    const [x, y] = path[laid], [X, Y] = path[Math.min(n, laid + 2)], [u, v] = path[Math.max(0, laid - 2)], a = Math.atan2(Y - v, X - u) - Math.PI / 2, cos = Math.cos(a) * dpr, sin = Math.sin(a) * dpr;
    if (laid % 3 === 0) { const [sx, sy] = path[Math.min(n, laid + 4)], d = wide * 2.3; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.drawImage(shade, sx - d / 2, sy - d / 2 + wide * .12, d, d); }
    g.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr); g.drawImage(strip, 0, laid * STEP * 46 / wide % (strip.naturalHeight - slice), 120, slice, -across / 2, -STEP / 2 - .45, across, STEP + .9);
  } };

  return new Promise((tell) => {
    let t = 0, last = 0, over = false;
    const finish = () => { if (over) return; over = true; for (const el of [ball, coil, l, p]) { el.style.transform = ''; el.style.opacity = ''; } word.classList.add('is-on'); c.remove(); removeEventListener('scroll', early); removeEventListener('resize', finish); tell(); };
    const early = () => { if (scrollY > 40) finish(); };
    addEventListener('scroll', early, { passive: true }); addEventListener('resize', finish);
    const pose = () => {
      const x = run * (land(clamp(t / LAND)) - 1), wound = swing(clamp((t - WIND) / (TIGHT - WIND)));
      ball.style.transform = `translateX(${x}px) rotate(${x / (size * .48) - wound * 5}rad)`;
      l.style.transform = `rotate(${spring(t - .34, 15, 5) * 7}deg)`;
      lay(Math.round(n * wound));
      const s = t - TIGHT, pull = s < 0 ? 0 : Math.exp(-7 * s) * Math.cos(15 * s);
      coil.style.opacity = s < 0 ? 0 : 1; coil.style.transform = `rotate(${-pull * .22}rad) scale(${1 + pull * .1})`; c.style.opacity = 1 - clamp(s / .12);
      p.style.transform = `translateX(${spring(s, 15, 6) * size * .09}px)`;
      if (s >= 0) tell();
    };
    pose(); word.classList.add('is-on');
    requestAnimationFrame(function frame(now) {
      if (over) return; t += Math.min(120, now - (last || now)) / 1000 * PACE; last = now; pose();
      if (t > END) finish(); else requestAnimationFrame(frame);
    });
  });
}
