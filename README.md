# SocialConnect – Mini Social Media Platform
Node.js, Express, SQLite (built into Node as `node:sqlite`), HTML, CSS, JavaScript.

## Run (needs Node.js 22.13 or newer)
    node -v
    npm install
    npm test      # automated end-to-end check
    npm start     # open http://localhost:3000

Set `PORT` to use another port. Tables are created automatically in `database/social.db`.
Delete that file to reset all data. An "ExperimentalWarning" about SQLite is harmless.

## Freebuff
Unzip, open the folder as your project, and run the commands above in its terminal.
CLI: `npm install -g freebuff`, then `cd socialconnect` and `freebuff`.
If a hosted workspace has an older Node or no persistent disk, run it locally instead:
data in the SQLite file is lost when a temporary disk is wiped.

## Test each feature by hand
Use a normal window (user A) and a private window (user B).
1. Register A and B. Registering A's email again shows an error.
2. Log out and back in. While logged out, opening `/` redirects to `/login`.
3. Profile > Edit profile: set a bio and a picture URL (e.g. https://picsum.photos/200).
4. Home: share a text post, then one with image URL https://picsum.photos/600.
5. Explore: open B, Follow (counts change, B's posts appear on A's Home), then Unfollow.
6. Like and unlike a post. Add a comment and delete it. B sees no Delete on A's comments.
7. Your own profile has no Follow button, and the API also rejects self-follow.

## Structure
    server.js            app setup, page protection, error handling
    database/db.js       schema (users, posts, comments, followers, likes, sessions)
    middleware/auth.js   sessions, auth guard, input validation
    routes/              auth.js, users.js, posts.js
    public/              login.html, register.html, app.html
    public/css/style.css
    public/js/           auth.js, app.js
    test.js              end-to-end test

## API
    POST /api/auth/register | login | logout     GET /api/auth/me
    GET /api/users?q=   GET /api/users/:id   PUT /api/users/me
    POST, DELETE /api/users/:id/follow
    GET /api/posts[?scope=all]   POST /api/posts
    POST, DELETE /api/posts/:id/like
    POST /api/posts/:id/comments   DELETE /api/posts/comments/:id

## Security and limits
Passwords are salted and hashed with scrypt; sessions use HttpOnly cookies; SQL is parameterised
and output is escaped. For a public deployment add HTTPS, secure cookies and rate limiting.
Images are linked by URL (no uploads). Feeds show the latest 50 posts.
