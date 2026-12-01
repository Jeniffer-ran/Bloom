// US6: admins remove articles, nobody else can. Owner: Ran.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { request, freshApp, loginAs, closePool } = require('./helpers');
const pool = require('../server/db');

let app;
let admin;
let tutor;
let student;

before(async () => {
  app = await freshApp();
  [admin, tutor, student] = await Promise.all(['admin', 'tutor', 'student'].map((r) => loginAs(app, r)));
});

after(closePool);

async function idOf(title) {
  const { articles } = (await admin.get(`/api/articles?${new URLSearchParams({ q: title })}`)).body;
  return articles.find((a) => a.title === title).id;
}

test('not logged in: 401', async () => {
  await request(app).delete(`/api/articles/${await idOf('Java')}`).expect(401);
});

test('student and tutor get 403 and the article stays', async () => {
  const id = await idOf('Java');
  await student.delete(`/api/articles/${id}`).expect(403);
  await tutor.delete(`/api/articles/${id}`).expect(403);
  await admin.get(`/api/articles/${id}`).expect(200);
});

test('admin deletes an article and its facts', async () => {
  const id = await idOf('Mona Lisa');
  await admin.delete(`/api/articles/${id}`).expect(200);
  await admin.get(`/api/articles/${id}`).expect(404);
  const [rows] = await pool.execute('SELECT 1 FROM artwork_details WHERE article_id = ?', [id]);
  assert.equal(rows.length, 0);
});

test('subject count drops after a delete', async () => {
  const subjects = (await student.get('/api/subjects')).body.subjects;
  assert.equal(subjects.find((s) => s.name === 'Arts').articleCount, 2);
});

test('deleting something that is not there gives 404 (BUG-01)', async () => {
  await admin.delete('/api/articles/99999').expect(404);
  const id = await idOf('Euclid');
  await admin.delete(`/api/articles/${id}`).expect(200);
  await admin.delete(`/api/articles/${id}`).expect(404);
});

test('bad id gives 400', async () => {
  await admin.delete('/api/articles/abc').expect(400);
});
