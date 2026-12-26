const router = require('express').Router();
const db = require('../database/db');
const { text, url } = require('../middleware/auth');
const { listPosts } = require('./posts');

const profile = (id, me) => db.prepare(`SELECT id, username, bio, avatar,
  (SELECT COUNT(*) FROM followers WHERE following_id = u.id) AS followers,
  (SELECT COUNT(*) FROM followers WHERE follower_id = u.id) AS following,
  EXISTS(SELECT 1 FROM followers WHERE follower_id = ? AND following_id = u.id) AS isFollowing
  FROM users u WHERE id = ?`).get(me, id);

// Find people (?q=name)
router.get('/', (req, res) => {
  res.json(db.prepare(`SELECT id, username, avatar FROM users
    WHERE id <> ? AND instr(lower(username), lower(?)) > 0 ORDER BY id DESC LIMIT 20`)
    .all(req.user.id, String(req.query.q || '')));
});

router.put('/me', (req, res) => {
  const bio = text(req.body.bio, 'Bio', 160, false);
  const avatar = url(req.body.avatar, 'Profile picture URL');
  db.prepare('UPDATE users SET bio = ?, avatar = ? WHERE id = ?').run(bio, avatar, req.user.id);
  res.json({ ok: true });
});

router.get('/:id', (req, res) => {
  const user = profile(req.params.id, req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({ ...user, posts: listPosts(req.user.id, 'p.user_id = ?', user.id) });
});

// POST follows, DELETE unfollows
router.route('/:id/follow').all((req, res, next) => {
  if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'You cannot follow yourself.' });
  if (!profile(req.params.id, req.user.id)) return res.status(404).json({ error: 'User not found.' });
  next();
}).post((req, res) => {
  db.prepare('INSERT OR IGNORE INTO followers(follower_id,following_id) VALUES (?,?)').run(req.user.id, Number(req.params.id));
  res.json(profile(req.params.id, req.user.id));
}).delete((req, res) => {
  db.prepare('DELETE FROM followers WHERE follower_id = ? AND following_id = ?').run(req.user.id, Number(req.params.id));
  res.json(profile(req.params.id, req.user.id));
});
module.exports = router;
