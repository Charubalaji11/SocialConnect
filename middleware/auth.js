const crypto = require('node:crypto');
const db = require('../database/db');
const WEEK = 7 * 864e5;
const token = req => (req.headers.cookie || '').match(/(?:^|; )sid=([a-f0-9]{64})/)?.[1] || '';

function currentUser(req) {
  return db.prepare(`SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND s.expires > ?`).get(token(req), Date.now());
}
function requireAuth(req, res, next) {
  req.user = currentUser(req);
  if (!req.user) return res.status(401).json({ error: 'Please log in.' });
  next();
}
function startSession(res, userId) {
  const t = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(t, userId, Date.now() + WEEK);
  res.cookie('sid', t, { httpOnly: true, sameSite: 'lax', maxAge: WEEK });
}
function endSession(req, res) {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token(req));
  res.clearCookie('sid');
}
// Trimmed string input; throws 400 when invalid
function text(value, name, max, required = true) {
  const v = typeof value === 'string' ? value.trim() : '';
  if ((required && !v) || v.length > max)
    throw Object.assign(new Error(`${name} must be ${required ? '1' : '0'}-${max} characters.`), { status: 400 });
  return v;
}
function url(value, name) {
  const v = text(value, name, 1000, false);
  if (v && !/^https?:\/\/\S+$/i.test(v))
    throw Object.assign(new Error(`${name} must start with http:// or https://`), { status: 400 });
  return v;
}
module.exports = { currentUser, requireAuth, startSession, endSession, text, url };
