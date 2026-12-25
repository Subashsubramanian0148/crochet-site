// A guide shows one round at a time and remembers where you stopped. Without this script every round is simply listed.
import { chart, symbol } from '/chart.js';

const PATTERNS = {
  coaster: [{ colour: 'Mustard', stitches: 12 }, { colour: 'Rose', stitches: 24 }, { colour: 'Cream', stitches: 36 }, { colour: 'Rose', stitches: 48 }, { colour: 'Cream', shells: 12, size: 5, over: 4 }],
  granny: [{ colour: 'Mustard', square: 1 }, { colour: 'Mustard', square: 2, travel: true }, { colour: 'Rose', square: 3 }, { colour: 'Cream', square: 4 }, { colour: 'Blue', square: 5 }, { colour: 'Rust', square: 6 }, { colour: 'Rust', border: true }],
  sunflower: [{ colour: 'Brown', spiral: 6 }, { colour: 'Brown', spiral: 12, grow: 0 }, { colour: 'Brown', spiral: 18, grow: 0 }, { colour: 'Brown', spiral: 24, grow: 1 }, { colour: 'Brown', spiral: 30, grow: 0 }, { colour: 'Brown', spiral: 36, grow: 2, close: true },
    { colour: 'Yellow', petals: 12, first: 3, over: 3, loop: 'front', inner: 56, pitch: 5.2, work: ['sc', 'half', 'double', 'double', 'double', 'double'] },
    { colour: 'Yellow', petals: 12, first: 5, over: 3, loop: 'back', travel: 4, inner: 100, pitch: 5.4, work: ['sc', 'half', 'double', 'treble', 'treble', 'treble', 'double', 'double'] }],
};
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const { piece, noun, photos } = document.body.dataset, pattern = PATTERNS[piece], LAST = pattern.length, MADE = LAST + 1;
const still = matchMedia('(prefers-reduced-motion: reduce)');
let step = Number(document.body.dataset.step) || 0; // rounds finished, or MADE once the whole piece is
let open = Math.min(step, LAST - 1) + 1;

$$('[data-sym]').forEach((el) => el.append(symbol(el.dataset.sym)));

// your own photos: any file in /img/<piece>/ named after its slot takes its place
const files = Object.fromEntries((photos || '').split(' ').filter(Boolean).map((n) => [n.replace(/\.\w+$/, '').toLowerCase(), n]));
$$('[data-photo]').forEach((slot) => {
  const file = files[slot.dataset.photo]; slot.classList.toggle('has-photo', !!file);
  if (!file) { if (!slot.children.length) { const p = document.createElement('p'); p.textContent = slot.dataset.photo === 'finished' ? `The photo of the finished ${noun} goes here` : `The photo of ${slot.dataset.photo.replace('-', ' ')} goes here`; slot.append(p); } return; }
  const img = $('img', slot) || new Image(); img.src = `/img/${piece}/${file}`; img.alt = slot.dataset.alt || `The finished ${noun}`; img.width = img.height = 900;
  if (slot.classList.contains('g-photo')) $('figcaption', slot).remove(); else slot.prepend(img);
});
$$('.pair').forEach((p) => { p.hidden = !(files[`round-${LAST}`] && files.finished); });

const rounds = $$('.round'), nav = $('.steps'), back = $('[data-back]'), done = $('[data-done]'), start = $('[data-start]'), finish = $('[data-finish]');
rounds.forEach((r, i) => {
  $('.chart', r).append(chart(pattern, i + 1));
  const pick = document.createElement('div'); pick.className = 'pick'; pick.setAttribute('role', 'group'); pick.setAttribute('aria-label', 'Show');
  const look = $('.look', r), set = (photo) => { look.classList.toggle('is-photo', photo); pick.children[0].setAttribute('aria-pressed', String(!photo)); pick.children[1].setAttribute('aria-pressed', String(photo)); };
  for (const [name, photo] of [['Chart', false], ['Photo', true]]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.addEventListener('click', () => set(photo)); pick.append(b); }
  look.append(pick); set(false);

  const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<b></b><span></span>'; b.children[0].textContent = i + 1; b.children[1].textContent = r.dataset.colour;
  b.addEventListener('click', () => show(i + 1)); nav.append(b);
});
document.body.classList.add('one-by-one'); nav.hidden = false; $('.move').hidden = false;

const play = (r) => { const svg = $('svg', r); svg.classList.remove('play'); void svg.getBoundingClientRect(); svg.classList.add('play'); };
const glide = (el) => el.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'start' });

function paint() {
  rounds.forEach((r, i) => { r.hidden = i + 1 !== open; });
  [...nav.children].forEach((b, i) => {
    const n = i + 1, did = n <= step; b.classList.toggle('did', did); n === open ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current');
    b.setAttribute('aria-label', `Round ${n}, ${pattern[i].colour.toLowerCase()}${did ? ', done' : ''}`);
  });
  back.disabled = open === 1;
  done.textContent = open === LAST ? (step >= LAST ? 'On to finishing' : 'Done, on to finishing') : open <= step ? 'Next round' : 'Done, next round';
  start.textContent = step === 0 ? 'Start round 1' : step < LAST ? `Carry on with round ${step + 1}` : step === LAST ? 'Finish it off' : 'See the rounds again';
  start.href = step === LAST ? '#finish' : '#rounds';
  finish.textContent = step === MADE ? 'Make another' : 'Mark it finished';
  $('#made h2').textContent = step === MADE ? 'You made it' : 'Nearly yours';
  $('#made .g-intro').textContent = step === MADE ? 'It’s on your pieces page. The next one will go faster.' : 'When it’s dry and the ends are hidden, mark it here and it will show on your pieces page.';
}
function show(n, move) {
  open = n; paint(); play(rounds[n - 1]);
  if (move) { glide($('#rounds')); $('h3', rounds[n - 1]).focus({ preventScroll: true }); }
}
// one message, always in view, because the page has usually moved on by the time the answer comes back
const note = $('.saved'); let hush;
function tell(text, out) {
  clearTimeout(hush); note.textContent = text; note.classList.toggle('is-bad', !!out);
  if (out?.status === 401) { const a = document.createElement('a'); a.href = '/signin'; a.textContent = 'Sign in'; note.append(' ', a); }
  if (!out) hush = setTimeout(() => { note.textContent = ''; }, 2600);
}
async function save(to) {
  const was = step; step = to; paint();
  const out = await send('/api/progress', { piece, step: to });
  if (out.ok) { tell(to === MADE || to === 0 ? '' : 'Your place is saved'); return true; }
  if (step === to) step = was; paint(); tell(out.status ? out.message : 'Your place wasn’t saved. Check your connection, then press the button again.', out); return false;
}

back.addEventListener('click', () => show(open - 1, true));
done.addEventListener('click', () => {
  const n = open; if (n > step) save(n);
  if (n < LAST) show(n + 1, true); else { glide($('#finish')); $('#finish').focus({ preventScroll: true }); }
});
finish.addEventListener('click', async () => {
  finish.disabled = true; const again = step === MADE, ok = await save(again ? 0 : MADE); finish.disabled = false;
  if (ok && again) show(1, true); else if (ok) $('#made h2').focus({ preventScroll: true });
});

paint();
new IntersectionObserver((seen, eye) => { if (seen.some((e) => e.isIntersecting)) { play(rounds[open - 1]); eye.disconnect(); } }, { threshold: .4 }).observe($('#rounds .steps'));
