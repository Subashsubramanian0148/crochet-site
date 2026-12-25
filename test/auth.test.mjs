import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.mjs';

let server, base;
before(async () => { server = await createApp({ dbPath: ':memory:' }); await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`; });
after(() => { server.closeAllConnections(); server.close(); });

const post = (path, body, headers = {}) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const get = (path, cookie) => fetch(base + path, { redirect: 'manual', headers: cookie ? { cookie } : {} });
const jar = (res) => res.headers.get('set-cookie').split(';')[0];
const person = { name: 'Test <b>Maker</b>', email: 'Maker@Example.com', password: 'a-long-test-phrase' };

test('pieces needs a sign-in', async () => { const r = await get('/pieces'); assert.equal(r.status, 302); assert.equal(r.headers.get('location'), '/signin'); });

test('sign up, use the site, sign out, sign back in', async () => {
  const up = await post('/api/signup', person); assert.equal(up.status, 201);
  assert.match(up.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/);
  const c = jar(up), page = await get('/pieces', c); assert.equal(page.status, 200);
  const html = await page.text(); assert.ok(html.includes('Test &#60;b&#62;Maker')); assert.ok(!html.includes('<b>Maker')); assert.ok(html.includes('data-auth="in"'));
  assert.equal((await get('/signin', c)).headers.get('location'), '/pieces');
  assert.equal((await post('/api/signout', {}, { cookie: c })).status, 200);
  assert.equal((await get('/pieces', c)).status, 302, 'the old cookie must stop working');
  const back = await post('/api/signin', { email: 'maker@example.com', password: person.password }); assert.equal(back.status, 200);
  assert.equal((await get('/pieces', jar(back))).status, 200);
});

test('bad details are refused with a reason', async () => {
  const r = await post('/api/signup', { name: '', email: 'nope', password: 'short' }); assert.equal(r.status, 422);
  assert.deepEqual(Object.keys((await r.json()).errors), ['name', 'email', 'password']);
  assert.equal((await post('/api/signup', person)).status, 409);
  const a = await post('/api/signin', { email: 'maker@example.com', password: 'wrong-one' }), b = await post('/api/signin', { email: 'nobody@example.com', password: 'wrong-one' });
  assert.equal(a.status, 401); assert.equal(b.status, 401); assert.equal(await a.text(), await b.text());
});

test('repeated guesses are locked out', async () => {
  let last; for (let i = 0; i < 9; i++) last = await post('/api/signin', { email: 'guess@example.com', password: 'x' }); assert.equal(last.status, 429);
});

test('guesses sent all at once are locked out too', async () => {
  const all = await Promise.all(Array.from({ length: 24 }, () => post('/api/signin', { email: 'burst@example.com', password: 'x' }).then((r) => r.status)));
  assert.equal(all.filter((s) => s === 401).length, 8); assert.equal(all.filter((s) => s === 429).length, 16);
});

test('a name with dollar signs is shown as typed', async () => {
  const r = await post('/api/signup', { name: 'Cash$$ A$`B', email: 'cash@example.com', password: person.password });
  assert.ok((await (await get('/pieces', jar(r))).text()).includes('Hello, Cash$$ A$`B.'));
});

test('other sites, odd bodies and stray paths are turned away', async () => {
  assert.equal((await post('/api/signin', {}, { Origin: 'https://elsewhere.example' })).status, 403);
  assert.equal((await fetch(base + '/api/signin', { method: 'POST', body: 'email=a' })).status, 415);
  assert.equal((await fetch(base + '/api/signin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' })).status, 400);
  assert.equal((await post('/api/signup', null)).status, 422);
  assert.equal((await get('/api/constructor')).status, 404);
  for (const p of ['/..%2fserver.mjs', '/%2e%2e/data/magic-ring.db', '/nothing', '/pieces.html', '/pieces.HTML', '/option-1']) assert.equal((await get(p)).status, 404, p);
});

test('a guide needs a sign-in and remembers the round you reached', async () => {
  assert.equal((await get('/pieces/coaster')).headers.get('location'), '/signin');
  assert.equal((await post('/api/progress', { piece: 'coaster', step: 1 })).status, 401);
  const c = jar(await post('/api/signup', { ...person, name: '{{step}}', email: 'rounds@example.com' })), other = jar(await post('/api/signup', { ...person, email: 'other@example.com' }));
  const text = async (path, who = c) => (await get(path, who)).text();
  assert.ok((await text('/pieces')).includes('Start the guide')); assert.ok((await text('/pieces')).includes('Hello, {{step}}.'), 'a name is never filled in as a slot');
  assert.equal((await post('/api/progress', { piece: 'coaster', step: 2 }, { cookie: c })).status, 200);
  assert.ok((await text('/pieces/coaster')).includes('data-step="2"')); assert.ok((await text('/pieces')).includes('Carry on with round 3'));
  assert.ok((await text('/pieces/coaster', other)).includes('data-step="0"'), 'one person\'s place is not another\'s');
  await post('/api/progress', { piece: 'coaster', step: 6 }, { cookie: c }); assert.ok((await text('/pieces')).includes('>Finished<'));
  for (const bad of [{ piece: 'coaster', step: 7 }, { piece: 'coaster', step: -1 }, { piece: 'coaster', step: '2' }, { piece: 'constructor', step: 1 }, {}]) assert.equal((await post('/api/progress', bad, { cookie: c })).status, 422);
});

test('every guide opens, and each keeps its own place', async () => {
  const c = jar(await post('/api/signup', { ...person, email: 'two@example.com' })), text = async (path) => (await get(path, c)).text();
  assert.equal((await get('/pieces/granny')).headers.get('location'), '/signin');
  await post('/api/progress', { piece: 'granny', step: 6 }, { cookie: c }); await post('/api/progress', { piece: 'coaster', step: 1 }, { cookie: c });
  assert.ok((await text('/pieces/granny')).includes('data-step="6"')); assert.ok((await text('/pieces/coaster')).includes('data-step="1"'));
  const list = await text('/pieces'); assert.ok(list.includes('Carry on with round 7')); assert.ok(list.includes('Carry on with round 2')); assert.ok(!list.includes('{{'));
  assert.equal((await post('/api/progress', { piece: 'granny', step: 8 }, { cookie: c })).status, 200); assert.equal((await post('/api/progress', { piece: 'granny', step: 9 }, { cookie: c })).status, 422);
  for (const g of ['coaster', 'granny', 'sunflower']) { const html = await text(`/pieces/${g}`); assert.equal((html.match(/<article/g) || []).length, { coaster: 5, granny: 7, sunflower: 8 }[g]); assert.ok(!html.includes('{{')); }
});
