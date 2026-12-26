// End-to-end API test. Uses a throwaway in-memory database.
const assert = require('node:assert');
process.env.DB_FILE = ':memory:';
process.env.PORT = 3999;
require('./server');

function client() {
  let cookie = '';
  return async (method, path, body) => {
    const res = await fetch('http://localhost:3999' + path, {
      method, redirect: 'manual', headers: { 'Content-Type': 'application/json', cookie },
      body: body && JSON.stringify(body)
    });
    cookie = res.headers.get('set-cookie')?.split(';')[0] ?? cookie;
    const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
    return { status: res.status, data };
  };
}
async function expect(label, promise, status) {
  const r = await promise;
  assert.strictEqual(r.status, status, `${label}: got ${r.status}`);
  console.log('PASS', label);
  return r.data;
}
(async () => {
  const a = client(), b = client();
  const alice = { username: 'alice', email: 'a@x.com', password: 'password1' };
  await expect('home is protected', a('GET', '/'), 302);
  await expect('API is protected', a('GET', '/api/posts'), 401);
  await expect('register', a('POST', '/api/auth/register', alice), 201);
  await expect('duplicate email rejected', b('POST', '/api/auth/register', { ...alice, username: 'other', email: 'A@X.com' }), 409);
  await expect('second user', b('POST', '/api/auth/register', { ...alice, username: 'bob', email: 'b@x.com' }), 201);
  await expect('logout', a('POST', '/api/auth/logout'), 200);
  await expect('logged out is blocked', a('GET', '/api/auth/me'), 401);
  await expect('wrong password', a('POST', '/api/auth/login', { ...alice, password: 'nope-nope' }), 401);
  await expect('login', a('POST', '/api/auth/login', alice), 200);
  await expect('edit profile', a('PUT', '/api/users/me', { bio: 'Hi', avatar: '' }), 200);
  await expect('bad URL rejected', a('POST', '/api/posts', { image_url: 'javascript:alert(1)' }), 400);
  const { id } = await expect('create post', b('POST', '/api/posts', { content: 'Hello' }), 201);
  assert.strictEqual((await a('GET', '/api/posts')).data.length, 0);
  await expect('no self-follow', a('POST', '/api/users/1/follow'), 400);
  assert.strictEqual((await expect('follow', a('POST', '/api/users/2/follow'), 200)).followers, 1);
  assert.strictEqual((await a('GET', '/api/posts')).data.length, 1);
  await expect('like', a('POST', `/api/posts/${id}/like`), 200);
  await a('POST', `/api/posts/${id}/like`);
  assert.strictEqual((await a('GET', '/api/posts')).data[0].likes, 1);
  await expect('unlike', a('DELETE', `/api/posts/${id}/like`), 200);
  assert.strictEqual((await a('GET', '/api/posts')).data[0].likes, 0);
  const c = await expect('comment', a('POST', `/api/posts/${id}/comments`, { text: 'Nice' }), 201);
  await expect("cannot delete another's comment", b('DELETE', `/api/posts/comments/${c.id}`), 403);
  await expect('delete own comment', a('DELETE', `/api/posts/comments/${c.id}`), 200);
  assert.strictEqual((await expect('unfollow', a('DELETE', '/api/users/2/follow'), 200)).followers, 0);
  console.log('All tests passed');
  process.exit(0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
