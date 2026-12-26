const router = require('express').Router();
const crypto = require('node:crypto');
const db = require('../database/db');
const { requireAuth, startSession, endSession, text } = require('../middleware/auth');

const hash = (pw, salt = crypto.randomBytes(16).toString('hex')) =>
  `${salt}:${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
const verify = (pw, stored) =>
  crypto.timingSafeEqual(Buffer.from(hash(pw, stored.split(':')[0])), Buffer.from(stored));

router.post('/register', (req, res) => {
  const username = text(req.body.username, 'Username', 20);
  const email = text(req.body.email, 'Email', 100).toLowerCase();
  const pw = typeof req.body.password === 'string' ? req.body.password : '';
  const fail = (code, error) => res.status(code).json({ error });
  if (!/^\w{3,20}$/.test(username)) return fail(400, 'Username: 3-20 letters, numbers or _.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, 'Enter a valid email.');
  if (pw.length < 8 || pw.length > 100) return fail(400, 'Password must be 8-100 characters.');
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return fail(409, 'Email already registered.');
  if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) return fail(409, 'Username is taken.');
  const r = db.prepare('INSERT INTO users(username,email,password) VALUES (?,?,?)').run(username, email, hash(pw));
  startSession(res, r.lastInsertRowid);
  res.status(201).json({ ok: true });
});

router.post('/login', (req, res) => {
  const email = text(req.body.email, 'Email', 100);
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  const pw = String(req.body.password || '').slice(0, 100);
  if (!user || !verify(pw, user.password)) return res.status(401).json({ error: 'Wrong email or password.' });
  startSession(res, user.id);
  res.json({ ok: true });
});

router.post('/logout', (req, res) => { endSession(req, res); res.json({ ok: true }); });
router.get('/me', requireAuth, (req, res) => res.json(req.user));
module.exports = router;
