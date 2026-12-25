async function send(url, body = {}) {
  let res;
  try { res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { return { ok: false, message: 'Can’t reach the site. Check your connection and try again.' }; }
  const data = await res.json().catch(() => ({ message: 'Something went wrong on our side. Try again in a moment.' }));
  return { ok: res.ok, status: res.status, ...data };
}
const banner = document.querySelector('.form-error');
const say = (text) => { if (banner) { banner.textContent = text || ''; banner.hidden = !text; } };

const form = document.querySelector('form[data-api]');
if (form) {
  const button = form.querySelector('[type=submit]');
  const mark = (input, text) => { document.getElementById(`${input.id}-error`).textContent = text || ''; text ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid'); };
  const inputs = [...form.querySelectorAll('input')];
  inputs.forEach((i) => i.addEventListener('input', () => mark(i, '')));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    say(''); inputs.forEach((i) => mark(i, '')); button.disabled = true;
    const out = await send(form.dataset.api, Object.fromEntries(new FormData(form)));
    if (out.ok) { location.assign(out.next); return; }
    button.disabled = false; say(out.message);
    if (out.errors) { inputs.forEach((i) => mark(i, out.errors[i.name])); inputs.find((i) => out.errors[i.name])?.focus(); }
  });
  const toggle = form.querySelector('.toggle');
  toggle?.addEventListener('click', () => {
    const input = toggle.previousElementSibling, show = input.type === 'password';
    input.type = show ? 'text' : 'password'; toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });
}

const out = document.querySelector('[data-signout]');
out?.addEventListener('click', async () => {
  out.disabled = true; const r = await send('/api/signout');
  if (r.ok) location.assign(r.next); else { out.disabled = false; say(r.message); }
});
