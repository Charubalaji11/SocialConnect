const view = document.getElementById('view');
let me;

async function api(path, method = 'GET', body) {
  const res = await fetch('/api' + path, {
    method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body)
  });
  if (res.status === 401) location.href = '/login';
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const avatar = u => u.avatar
  ? `<img class="avatar" src="${esc(u.avatar)}" alt="">`
  : `<span class="avatar">${esc(u.username[0].toUpperCase())}</span>`;
const userLink = (u, id) => `<a class="user" href="#user/${id}">${avatar(u)}<b>${esc(u.username)}</b></a>`;

const card = p => `<article id="post-${p.id}">
  <header>${userLink(p, p.user_id)}<time>${new Date(p.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}</time></header>
  ${p.image_url ? `<img class="photo" src="${esc(p.image_url)}" alt="Image shared by ${esc(p.username)}">` : ''}
  <div class="body">
    <button class="like ${p.liked ? 'on' : ''}" data-like="${p.id}" data-on="${p.liked}" aria-label="Like">${p.liked ? '♥' : '♡'}</button>
    <b>${p.likes} ${p.likes === 1 ? 'like' : 'likes'}</b>
    ${p.content ? `<p class="content">${esc(p.content)}</p>` : ''}
    ${p.comments.map(c => `<p><a href="#user/${c.user_id}"><b>${esc(c.username)}</b></a> ${esc(c.text)}
      ${c.user_id === me.id ? `<button class="link" data-del="${c.id}">Delete</button>` : ''}</p>`).join('')}
    <form data-comment="${p.id}" class="row"><input name="text" placeholder="Add a comment" aria-label="Comment" maxlength="500" required><button class="link">Post</button></form>
  </div></article>`;

const composer = `<form id="compose" class="box">
  <textarea name="content" placeholder="What's new?" aria-label="Post text" maxlength="2000"></textarea>
  <div class="row"><input name="image_url" type="url" placeholder="Image URL (optional)" aria-label="Image URL"><button>Share</button></div></form>`;

async function render() {
  const [route, param] = location.hash.slice(1).split('/');
  const hash = location.hash;
  let html;
  if (route === 'me' || route === 'user') {
    const u = await api(`/users/${route === 'me' ? me.id : Number(param)}`);
    const own = u.id === me.id;
    html = `<section class="profile">${avatar(u)}<div>
      <h2>${esc(u.username)}</h2>
      <p><b>${u.posts.length}</b> posts <b>${u.followers}</b> followers <b>${u.following}</b> following</p>
      <p>${esc(u.bio)}</p>
      ${own ? '' : `<button data-follow="${u.id}" data-on="${u.isFollowing}" class="${u.isFollowing ? 'ghost' : ''}">${u.isFollowing ? 'Unfollow' : 'Follow'}</button>`}
      </div></section>
      ${own ? `<details class="box"><summary>Edit profile</summary><form id="edit">
        <input name="avatar" type="url" value="${esc(u.avatar)}" placeholder="Profile picture URL" aria-label="Profile picture URL">
        <textarea name="bio" maxlength="160" placeholder="Bio" aria-label="Bio">${esc(u.bio)}</textarea><button>Save profile</button></form></details>` : ''}
      <div class="grid">${u.posts.map(p => `<button data-open="${p.id}" aria-label="Open post">${p.image_url
        ? `<img src="${esc(p.image_url)}" alt="">` : `<span>${esc(p.content.slice(0, 80))}</span>`}</button>`).join('')}</div>
      <p class="empty">${u.posts.length ? 'Select a tile to like or comment.' : 'No posts yet.'}</p>
      ${u.posts.map(p => `<div class="detail" hidden>${card(p)}</div>`).join('')}`;
  } else {
    const all = route === 'explore';
    const [posts, people] = await Promise.all([api(`/posts${all ? '?scope=all' : ''}`), all ? api('/users') : []]);
    html = (all ? `<input id="search" class="box" placeholder="Search people" aria-label="Search people">
      <div id="people" class="people">${people.map(u => userLink(u, u.id)).join('')}</div>` : composer)
      + (posts.map(card).join('') || '<p class="empty">Your feed is empty. Share a post or follow people in <a href="#explore">Explore</a>.</p>');
  }
  if (hash === location.hash) view.innerHTML = html;
}

// Re-render while keeping the scroll position and any opened profile post
async function refresh() {
  const open = view.querySelector('.detail:not([hidden]) article')?.id, y = scrollY;
  await render();
  if (open) document.getElementById(open)?.parentElement.removeAttribute('hidden');
  scrollTo(0, y);
}
const toast = document.getElementById('toast');
const run = async fn => {
  try { toast.textContent = ''; await fn(); }
  catch (e) { toast.textContent = e.message; setTimeout(() => toast.textContent = '', 4000); }
};

view.onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  const { like, del, follow, open, on } = b.dataset;
  const method = Number(on) || on === 'true' ? 'DELETE' : 'POST';
  if (open) view.querySelectorAll('.detail').forEach(d => d.hidden = !d.querySelector(`#post-${open}`));
  if (open) return document.getElementById(`post-${open}`).scrollIntoView();
  if (like) run(async () => { await api(`/posts/${like}/like`, method); await refresh(); });
  if (follow) run(async () => { await api(`/users/${follow}/follow`, method); await refresh(); });
  if (del) run(async () => { await api(`/posts/comments/${del}`, 'DELETE'); await refresh(); });
};
view.onsubmit = e => {
  e.preventDefault();
  const f = e.target, data = Object.fromEntries(new FormData(f));
  run(async () => {
    if (f.id === 'compose') await api('/posts', 'POST', data);
    else if (f.id === 'edit') await api('/users/me', 'PUT', data);
    else await api(`/posts/${f.dataset.comment}/comments`, 'POST', data);
    await refresh();
  });
};
view.oninput = e => {
  if (e.target.id !== 'search') return;
  run(async () => {
    const people = await api(`/users?q=${encodeURIComponent(e.target.value)}`);
    document.getElementById('people').innerHTML = people.map(u => userLink(u, u.id)).join('') || 'No one found.';
  });
};
document.getElementById('logout').onclick = () => run(async () => { await api('/auth/logout', 'POST'); location.href = '/login'; });
window.onhashchange = () => run(async () => { await render(); scrollTo(0, 0); });
run(async () => { me = await api('/auth/me'); await render(); });
