const express = require('express');
const path = require('node:path');
const { currentUser, requireAuth } = require('./middleware/auth');
const app = express();
const pub = path.join(__dirname, 'public');

app.use(express.json({ limit: '20kb' }));
app.use((req, res, next) => { req.body ??= {}; next(); });
app.use('/css', express.static(path.join(pub, 'css')));
app.use('/js', express.static(path.join(pub, 'js')));

app.get('/', (req, res) => currentUser(req) ? res.sendFile(path.join(pub, 'app.html')) : res.redirect('/login'));
for (const page of ['login', 'register'])
  app.get(`/${page}`, (req, res) => currentUser(req) ? res.redirect('/') : res.sendFile(path.join(pub, `${page}.html`)));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', requireAuth, require('./routes/users'));
app.use('/api/posts', requireAuth, require('./routes/posts').router);

app.use((req, res) => res.status(404).json({ error: 'Not found.' }));
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Something went wrong.' : err.message });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`SocialConnect running at http://localhost:${PORT}`));
