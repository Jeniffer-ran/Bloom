// US1 browse by category and US2 read an article. Owner: Himani.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { request, freshApp, loginAs, closePool } = require('./helpers');

let app;
let student;

before(async () => {
  app = await freshApp();
  student = await loginAs(app, 'student');
});

after(closePool);

async function subjectId(name) {
  const res = await student.get('/api/subjects');
  return res.body.subjects.find((s) => s.name === name).id;
}

test('browsing needs a login', async () => {
  await request(app).get('/api/articles').expect(401);
  await request(app).get('/api/subjects').expect(401);
});

test('subjects come with article counts', async () => {
  const res = await student.get('/api/subjects').expect(200);
  assert.deepEqual(
    res.body.subjects.map((s) => [s.name, s.articleCount]),
    [['Arts', 3], ['Mathematics', 3], ['Technology', 3]],
  );
});

test('all articles are listed in title order', async () => {
  const res = await student.get('/api/articles').expect(200);
  const titles = res.body.articles.map((a) => a.title);
  assert.equal(titles.length, 9);
  assert.deepEqual(titles, [...titles].sort((a, b) => a.localeCompare(b)));
});

test('filter by subject', async () => {
  const id = await subjectId('Mathematics');
  const res = await student.get(`/api/articles?subject=${id}`).expect(200);
  assert.deepEqual(res.body.articles.map((a) => a.title).sort(), ['Euclid', 'Pythagorean theorem', 'Quicksort']);
});

test('filter by subject and type together', async () => {
  const types = (await student.get('/api/types')).body.types;
  const biography = types.find((t) => t.name === 'Biography').id;
  const res = await student.get(`/api/articles?subject=${await subjectId('Technology')}&type=${biography}`);
  assert.deepEqual(res.body.articles.map((a) => a.title).sort(), ['Bill Gates', 'Steve Jobs']);
});

test('filter by type only', async () => {
  const types = (await student.get('/api/types')).body.types;
  const biography = types.find((t) => t.name === 'Biography').id;
  const res = await student.get(`/api/articles?type=${biography}`).expect(200);
  assert.equal(res.body.articles.length, 5);
  assert.deepEqual([...new Set(res.body.articles.map((a) => a.subject))].sort(), ['Arts', 'Mathematics', 'Technology']);
});

test('a subject with none of that type gives an empty list', async () => {
  const types = (await student.get('/api/types')).body.types;
  const painting = types.find((t) => t.name === 'Painting').id;
  const res = await student.get(`/api/articles?subject=${await subjectId('Mathematics')}&type=${painting}`).expect(200);
  assert.deepEqual(res.body.articles, []);
});

test('list rows carry a short summary, not the whole text', async () => {
  const res = await student.get('/api/articles');
  for (const article of res.body.articles) assert.ok(article.summary.length <= 160);
});

test('junk filter values are refused', async () => {
  await student.get('/api/articles?subject=abc').expect(400);
  await student.get('/api/articles?type=-1').expect(400);
});

test('article page includes the facts for its type', async () => {
  const list = (await student.get('/api/articles')).body.articles;
  const mona = list.find((a) => a.title === 'Mona Lisa');
  const res = await student.get(`/api/articles/${mona.id}`).expect(200);
  assert.equal(res.body.article.detailKind, 'artwork');
  assert.equal(res.body.article.details.medium, 'Oil on poplar panel');
  assert.equal(res.body.article.details.born, undefined);
});

test('a theorem has no extra facts', async () => {
  const list = (await student.get('/api/articles')).body.articles;
  const theorem = list.find((a) => a.title === 'Pythagorean theorem');
  const res = await student.get(`/api/articles/${theorem.id}`).expect(200);
  assert.deepEqual(res.body.article.details, {});
});

test('ids with letters are refused, not cut down to a number (BUG-04)', async () => {
  await student.get('/api/articles/1abc').expect(400);
  await student.get('/api/articles/abc').expect(400);
  await student.get('/api/articles/0').expect(400);
});

test('missing article gives 404', async () => {
  await student.get('/api/articles/99999').expect(404);
});
