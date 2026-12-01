// US5: users log in and get a role. Owner: Ran.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { request, freshApp, loginAs, closePool, PASSWORDS } = require('./helpers');

let app;

before(async () => {
  app = await freshApp();
});

after(closePool);

test('correct password logs in and sets an httpOnly cookie', async () => {
  const res = await request(app).post('/api/auth/login').send({ username: 'tutor', password: PASSWORDS.tutor });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.role, 'tutor');
  assert.equal(res.body.user.password_hash, undefined);
  const cookie = res.headers['set-cookie'].join(';');
  assert.match(cookie, /sr_token=/);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Strict/i);
});

test('wrong password and unknown user give the same answer', async () => {
  const wrong = await request(app).post('/api/auth/login').send({ username: 'tutor', password: 'nope' });
  const unknown = await request(app).post('/api/auth/login').send({ username: 'nobody', password: 'nope' });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.body.error, unknown.body.error);
});

test('unknown user takes about as long as a wrong password (code review)', async () => {
  const time = async (username) => {
    const start = process.hrtime.bigint();
    await request(app).post('/api/auth/login').send({ username, password: 'nope' });
    return Number(process.hrtime.bigint() - start) / 1e6;
  };
  const wrongMs = await time('tutor');
  const unknownMs = await time('nobody');
  // Before the fix the unknown user answered in a few ms while bcrypt took about 200 ms.
  assert.ok(unknownMs > wrongMs * 0.5, `unknown ${unknownMs}ms vs wrong ${wrongMs}ms`);
});

test('missing fields are rejected before touching the database', async () => {
  const res = await request(app).post('/api/auth/login').send({ username: 'tutor' });
  assert.equal(res.status, 400);
});

test('a non-string password does not crash the server', async () => {
  const res = await request(app).post('/api/auth/login').send({ username: 'tutor', password: { $ne: '' } });
  assert.equal(res.status, 400);
});

test('/me needs a cookie', async () => {
  const res = await request(app).get('/api/auth/me');
  assert.equal(res.status, 401);
});

test('/me returns the logged in user', async () => {
  const agent = await loginAs(app, 'student');
  const res = await agent.get('/api/auth/me');
  assert.equal(res.status, 200);
  assert.equal(res.body.user.username, 'student');
  assert.equal(res.body.user.role, 'student');
});

test('a token signed with another secret is refused', async () => {
  const forged = jwt.sign({ id: 1, username: 'admin', name: 'x', role: 'admin' }, 'not-the-secret');
  const res = await request(app).get('/api/auth/me').set('Cookie', `sr_token=${forged}`);
  assert.equal(res.status, 401);
});

test('logout clears the cookie', async () => {
  const agent = await loginAs(app, 'admin');
  await agent.post('/api/auth/logout').expect(200);
  const res = await agent.get('/api/auth/me');
  assert.equal(res.status, 401);
});
