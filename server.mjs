// Magic Ring: pages, accounts and sessions. No packages to install.
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { readFile, readdir, stat } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const scrypt = promisify(scryptCb);
const ROOT = dirname(fileURLToPath(import.meta.url)), PUBLIC = join(ROOT, 'public');
const SESSION_DAYS = 30, SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
const PAGES = { '/': 'index.html', '/signin': 'signin.html', '/signup': 'signup.html', '/pieces': 'pieces.html', '/pieces/coaster': 'coaster.html', '/pieces/granny': 'granny.html', '/pieces/sunflower': 'sunflower.html' };
// guides by name, with how many rounds each has; one step more means the piece is finished
const GUIDES = { coaster: 5, granny: 7, sunflower: 8 };
const CSP = "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";

const sha = (v) => createHash('sha256').update(v).digest('hex');
const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await scrypt(password, salt, 64, SCRYPT)).toString('hex')}`;
}
async function checkPassword(password, stored) {
  const [salt, key] = stored.split(':').map((h) => Buffer.from(h, 'hex'));
  return timingSafeEqual(key, await scrypt(password, salt, 64, SCRYPT));
}

export async function createApp({ dbPath = join(ROOT, 'data', 'magic-ring.db'), secure = process.env.NODE_ENV === 'production' } = {}) {
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS progress (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, piece TEXT NOT NULL, step INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, piece));`);
  const q = {
    byEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
    addUser: db.prepare('INSERT INTO users (name, email, password, created_at) VALUES (?, ?, ?, ?)'),
    addSession: db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)'),
    session: db.prepare('SELECT u.id, u.name, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?'),
    endSession: db.prepare('DELETE FROM sessions WHERE token = ?'),
    step: db.prepare('SELECT step FROM progress WHERE user_id = ? AND piece = ?'),
    setStep: db.prepare('INSERT INTO progress (user_id, piece, step, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (user_id, piece) DO UPDATE SET step = excluded.step, updated_at = excluded.updated_at'),
    sweep: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
  };
  // compared against when the email is unknown, so both answers take as long
  const decoy = await hashPassword(randomBytes(12).toString('hex'));

  const attempts = new Map(), WINDOW = 15 * 60e3;
  const recent = (key) => { const list = (attempts.get(key) || []).filter((t) => t > Date.now() - WINDOW); list.length ? attempts.set(key, list) : attempts.delete(key); return list; };
  const strike = (key) => { if (attempts.size > 5000) for (const k of [...attempts.keys()]) recent(k); attempts.set(key, [...recent(key), Date.now()]); };

  const cookie = (token, age) => `mr_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure ? '; Secure' : ''}`;
  const tokenOf = (req) => /(?:^|;\s*)mr_session=([\w-]+)/.exec(req.headers.cookie || '')?.[1];
  const userOf = (req) => { const t = tokenOf(req); return t ? q.session.get(sha(t), Date.now()) : undefined; };
  const open = (userId) => { q.sweep.run(Date.now()); const t = randomBytes(32).toString('base64url'); q.addSession.run(sha(t), userId, Date.now() + SESSION_DAYS * 864e5); return cookie(t, SESSION_DAYS * 86400); };

  const json = (res, code, body, headers = {}) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }); res.end(JSON.stringify(body)); };
  const readBody = async (req) => {
    let size = 0; const parts = [];
    for await (const c of req) { size += c.length; if (size > 10_000) throw Object.assign(new Error('too large'), { status: 413 }); parts.push(c); }
    try { const v = JSON.parse(Buffer.concat(parts).toString() || '{}'); return v && typeof v === 'object' ? v : {}; } catch { throw Object.assign(new Error('bad json'), { status: 400 }); }
  };
  const str = (v) => (typeof v === 'string' ? v : '');

  const api = {
    async signup(req, res) {
      const body = await readBody(req), name = str(body.name).trim().replace(/\s+/g, ' '), email = str(body.email).trim().toLowerCase(), password = str(body.password), errors = {};
      if (!name) errors.name = 'Enter your name.'; else if (name.length > 60) errors.name = 'Use 60 characters or fewer.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) errors.email = 'Enter an email address, like name@example.com.';
      if (password.length < 8) errors.password = 'Use at least 8 characters.'; else if (password.length > 200) errors.password = 'Use 200 characters or fewer.';
      if (Object.keys(errors).length) return json(res, 422, { errors });
      const key = `up:${req.socket.remoteAddress}`;
      if (recent(key).length >= 20) return json(res, 429, { message: 'Too many new accounts from here. Try again in 15 minutes.' });
      const taken = { errors: { email: 'That email already has an account. Sign in instead.' } };
      if (q.byEmail.get(email)) return json(res, 409, taken);
      const hash = await hashPassword(password); let id;
      try { id = q.addUser.run(name, email, hash, Date.now()).lastInsertRowid; } catch (e) { if (/UNIQUE/.test(e.message)) return json(res, 409, taken); throw e; }
      strike(key); json(res, 201, { next: '/pieces' }, { 'Set-Cookie': open(id) });
    },
    async signin(req, res) {
      const body = await readBody(req), email = str(body.email).trim().toLowerCase(), password = str(body.password), errors = {};
      if (!email) errors.email = 'Enter your email.'; if (!password) errors.password = 'Enter your password.';
      if (Object.keys(errors).length) return json(res, 422, { errors });
      const key = `in:${req.socket.remoteAddress}:${email.slice(0, 254)}`;
      const from = `ip:${req.socket.remoteAddress}`;
      if (recent(key).length >= 8 || recent(from).length >= 40) return json(res, 429, { message: 'Too many tries. Wait 15 minutes, then try again.' });
      strike(key); strike(from);   // counted before the slow check, so guesses sent together can't slip past
      const user = q.byEmail.get(email), ok = await checkPassword(password.slice(0, 200), user?.password || decoy);
      if (!user || !ok) return json(res, 401, { message: 'That email and password don’t match. Check both and try again.' });
      attempts.delete(key); attempts.get(from)?.pop(); json(res, 200, { next: '/pieces' }, { 'Set-Cookie': open(user.id) });
    },
    async progress(req, res) {
      const user = userOf(req); if (!user) return json(res, 401, { message: 'You’re signed out, so your place wasn’t saved.' });
      const { piece, step } = await readBody(req);
      if (typeof piece !== 'string' || !Object.hasOwn(GUIDES, piece) || !Number.isInteger(step) || step < 0 || step > GUIDES[piece] + 1) return json(res, 422, { message: 'That place in the guide doesn’t exist.' });
      q.setStep.run(user.id, piece, step, Date.now()); json(res, 200, { step });
    },
    async signout(req, res) { const t = tokenOf(req); if (t) q.endSession.run(sha(t)); json(res, 200, { next: '/' }, { 'Set-Cookie': cookie('', 0) }); },
  };

  const stepOf = (user, piece) => (user && q.step.get(user.id, piece)?.step) || 0;
  // what the pieces page says under a guide
  const placeIn = (user, piece) => { const n = stepOf(user, piece), rounds = GUIDES[piece]; return !n ? 'Start the guide' : n < rounds ? `Carry on with round ${n + 1}` : n === rounds ? 'Ready to finish off' : 'Finished'; };
  async function page(res, file, user, code = 200, path = '') {
    const piece = /^\/pieces\/(\w+)$/.exec(path)?.[1], words = { name: user ? user.name : '' };
    if (path === '/pieces') for (const g in GUIDES) words[g] = placeIn(user, g);
    if (piece) { words.step = String(stepOf(user, piece)); words.photos = (await readdir(join(PUBLIC, 'img', piece)).catch(() => [])).filter((n) => /^[\w-]+\.(jpe?g|png|webp)$/i.test(n)).join(' '); }
    const html = (await readFile(join(PUBLIC, file), 'utf8')).replace('data-auth="out"', `data-auth="${user ? 'in' : 'out'}"`).replace(/\{\{(\w+)\}\}/g, (_, w) => esc(words[w] ?? ''));
    res.writeHead(code, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' }); res.end(html);
  }
  const go = (res, to) => { res.writeHead(302, { Location: to, 'Cache-Control': 'no-store' }); res.end(); };

  const server = createServer(async (req, res) => {
    res.setHeader('Content-Security-Policy', CSP); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'same-origin');
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (path.startsWith('/api/')) {
        const name = path.slice(5), fn = Object.hasOwn(api, name) ? api[name] : null;
        if (!fn) return json(res, 404, { message: 'Not found.' });
        if (req.method !== 'POST') return json(res, 405, { message: 'Use POST.' }, { Allow: 'POST' });
        // only this site's own pages may post here
        const origin = req.headers.origin;
        if (origin && URL.parse(origin)?.host !== req.headers.host) return json(res, 403, { message: 'Blocked.' });
        if (!/^application\/json\b/.test(req.headers['content-type'] || '')) return json(res, 415, { message: 'Send JSON.' });
        return await fn(req, res);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end(); }
      if (Object.hasOwn(PAGES, path)) {
        const user = userOf(req);
        if (path.startsWith('/pieces') && !user) return go(res, '/signin');
        if ((path === '/signin' || path === '/signup') && user) return go(res, '/pieces');
        return await page(res, PAGES[path], user, 200, path);
      }
      const file = normalize(join(PUBLIC, path)), ext = extname(file).toLowerCase(), type = TYPES[ext];
      if (file.startsWith(PUBLIC + sep) && type && ext !== '.html') {
        const info = await stat(file).catch(() => null);
        if (info?.isFile()) {
          const tag = `"${info.size}-${Math.round(info.mtimeMs)}"`, h = { 'Content-Type': type, 'Cache-Control': 'no-cache', ETag: tag };
          if (req.headers['if-none-match'] === tag) { res.writeHead(304, h); return res.end(); }
          res.writeHead(200, { ...h, 'Content-Length': info.size }); return res.end(req.method === 'HEAD' ? undefined : await readFile(file));
        }
      }
      return await page(res, '404.html', userOf(req), 404);
    } catch (e) {
      const code = e.status || (e instanceof URIError ? 400 : 500);
      if (code === 500) console.error(e);
      if (!res.headersSent) json(res, code, { message: code === 500 ? 'Something went wrong on our side. Try again in a moment.' : 'That request couldn’t be read.' }); else res.end();
    }
  });
  server.on('close', () => db.close());
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // this computer only, unless HOST says otherwise (a hosting service will want HOST=0.0.0.0)
  const port = Number(process.env.PORT) || 5180, host = process.env.HOST || 'localhost';
  (await createApp()).listen(port, host, () => console.log(`Magic Ring is at http://localhost:${port}`));
}
