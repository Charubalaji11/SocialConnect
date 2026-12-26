const router = require('express').Router();
const db = require('../database/db');
const { text, url } = require('../middleware/auth');

// `where` is always a fixed string written in this codebase, never user input
function listPosts(me, where, ...args) {
  const posts = db.prepare(`SELECT p.*, u.username, u.avatar,
    (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes,
    EXISTS(SELECT 1 FROM likes WHERE post_id = p.id AND user_id = ?) AS liked
    FROM posts p JOIN users u ON u.id = p.user_id WHERE ${where}
    ORDER BY p.id DESC LIMIT 50`).all(me, ...args);
  const comments = db.prepare(`SELECT c.*, u.username FROM comments c
    JOIN users u ON u.id = c.user_id WHERE post_id = ? ORDER BY c.id`);
  return posts.map(p => ({ ...p, comments: comments.all(p.id) }));
}
const exists = id => db.prepare('SELECT 1 FROM posts WHERE id = ?').get(id);

router.get('/', (req, res) => {
  const me = req.user.id;
  res.json(req.query.scope === 'all'
    ? listPosts(me, '1')
    : listPosts(me, 'p.user_id = ? OR p.user_id IN (SELECT following_id FROM followers WHERE follower_id = ?)', me, me));
});

router.post('/', (req, res) => {
  const content = text(req.body.content, 'Post text', 2000, false);
  const image = url(req.body.image_url, 'Image URL');
  if (!content && !image) return res.status(400).json({ error: 'Write something or add an image URL.' });
  const r = db.prepare('INSERT INTO posts(user_id,content,image_url) VALUES (?,?,?)').run(req.user.id, content, image);
  res.status(201).json({ id: Number(r.lastInsertRowid) });
});

router.route('/:id/like').all((req, res, next) =>
  exists(req.params.id) ? next() : res.status(404).json({ error: 'Post not found.' })
).post((req, res) => {
  db.prepare('INSERT OR IGNORE INTO likes(post_id,user_id) VALUES (?,?)').run(Number(req.params.id), req.user.id);
  res.json({ ok: true });
}).delete((req, res) => {
  db.prepare('DELETE FROM likes WHERE post_id = ? AND user_id = ?').run(Number(req.params.id), req.user.id);
  res.json({ ok: true });
});

router.post('/:id/comments', (req, res) => {
  if (!exists(req.params.id)) return res.status(404).json({ error: 'Post not found.' });
  const body = text(req.body.text, 'Comment', 500);
  const r = db.prepare('INSERT INTO comments(post_id,user_id,text) VALUES (?,?,?)').run(Number(req.params.id), req.user.id, body);
  res.status(201).json({ id: Number(r.lastInsertRowid) });
});

router.delete('/comments/:id', (req, res) => {
  const r = db.prepare('DELETE FROM comments WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user.id);
  if (!r.changes) return res.status(403).json({ error: 'You can delete only your own comments.' });
  res.json({ ok: true });
});
module.exports = { router, listPosts };
