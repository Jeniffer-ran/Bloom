// US7 add an article and US8 edit an article. Owner: Varinderjit.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { freshApp, loginAs, closePool } = require('./helpers');

let tutor;
let student;
let ids;

before(async () => {
  const app = await freshApp();
  tutor = await loginAs(app, 'tutor');
  student = await loginAs(app, 'student');
  const subjects = (await tutor.get('/api/subjects')).body.subjects;
  const types = (await tutor.get('/api/types')).body.types;
  ids = {
    arts: subjects.find((s) => s.name === 'Arts').id,
    maths: subjects.find((s) => s.name === 'Mathematics').id,
    painting: types.find((t) => t.name === 'Painting').id,
    theorem: types.find((t) => t.name === 'Theorem').id,
    biography: types.find((t) => t.name === 'Biography').id,
  };
});

after(closePool);

function painting(overrides = {}) {
  return {
    subjectId: ids.arts,
    typeId: ids.painting,
    title: 'The Starry Night',
    about: 'Oil painting by Vincent van Gogh showing the view from his asylum window at Saint-Remy.',
    details: { year_made: '1889', medium: 'Oil on canvas', dimensions: '73.7 cm x 92.1 cm', location: 'MoMA, New York' },
    ...overrides,
  };
}

test('tutor adds a painting with its facts', async () => {
  const res = await tutor.post('/api/articles').send(painting());
  assert.equal(res.status, 201, res.text);
  assert.equal(res.body.article.title, 'The Starry Night');
  assert.equal(res.body.article.details.medium, 'Oil on canvas');

  const list = await student.get(`/api/articles?subject=${ids.arts}`);
  assert.ok(list.body.articles.some((a) => a.title === 'The Starry Night'), 'student can see it');
});

test('text is trimmed before saving', async () => {
  const res = await tutor.post('/api/articles').send(painting({ title: '  Sunflowers  ' }));
  assert.equal(res.status, 201, res.text);
  assert.equal(res.body.article.title, 'Sunflowers');
});

test('missing title and short text are reported per field', async () => {
  const res = await tutor.post('/api/articles').send(painting({ title: '   ', about: 'too short' }));
  assert.equal(res.status, 400);
  assert.ok(res.body.fields.title);
  assert.ok(res.body.fields.about);
});

test('subject and type must be chosen', async () => {
  const res = await tutor.post('/api/articles').send(painting({ subjectId: '', typeId: 'x' }));
  assert.equal(res.status, 400);
  assert.ok(res.body.fields.subjectId);
  assert.ok(res.body.fields.typeId);
});

test('unknown type or subject is refused', async () => {
  await tutor.post('/api/articles').send(painting({ title: 'A', typeId: 999 })).expect(400);
  await tutor.post('/api/articles').send(painting({ title: 'B', subjectId: 200 })).expect(400);
});

test('a fact longer than its column is a 400, not a server error (code review)', async () => {
  const res = await tutor.post('/api/articles').send(painting({
    title: 'Long dimensions',
    details: { dimensions: '9'.repeat(41) },
  }));
  assert.equal(res.status, 400);
  assert.ok(res.body.fields.dimensions);
});

test('same title twice in one subject gives 409', async () => {
  const res = await tutor.post('/api/articles').send(painting({ title: 'Mona Lisa' }));
  assert.equal(res.status, 409);
  assert.ok(res.body.fields.title);
});

test('students cannot add or edit', async () => {
  await student.post('/api/articles').send(painting({ title: 'Student try' })).expect(403);
  await student.put('/api/articles/1').send(painting({ title: 'Student try' })).expect(403);
});

test('tutor edits title, text and facts', async () => {
  const created = (await tutor.post('/api/articles').send(painting({ title: 'Irises' }))).body.article;
  const res = await tutor.put(`/api/articles/${created.id}`).send(painting({
    title: 'Irises (1889)',
    details: { year_made: '1889', medium: 'Oil on canvas', dimensions: '74.3 cm x 94.3 cm', location: 'Getty Center' },
  }));
  assert.equal(res.status, 200, res.text);
  assert.equal(res.body.article.title, 'Irises (1889)');
  assert.equal(res.body.article.details.location, 'Getty Center');
});

test('changing the type removes facts from the old type (BUG-02)', async () => {
  const pool = require('../server/db');
  const created = (await tutor.post('/api/articles').send(painting({ title: 'Wheatfield' }))).body.article;
  const res = await tutor.put(`/api/articles/${created.id}`).send(painting({
    title: 'Wheatfield', subjectId: ids.maths, typeId: ids.theorem, details: {},
  }));
  assert.equal(res.status, 200, res.text);
  assert.deepEqual(res.body.article.details, {});
  const [rows] = await pool.execute('SELECT 1 FROM artwork_details WHERE article_id = ?', [created.id]);
  assert.equal(rows.length, 0, 'old artwork_details row should be gone');
});

test('editing a missing article gives 404', async () => {
  await tutor.put('/api/articles/99999').send(painting({ title: 'Ghost' })).expect(404);
});

test('a failed save leaves nothing half written', async () => {
  const before = (await tutor.get('/api/articles')).body.articles.length;
  await tutor.post('/api/articles').send(painting({ title: 'Ghost', typeId: 999 })).expect(400);
  const after = (await tutor.get('/api/articles')).body.articles.length;
  assert.equal(after, before);
});
