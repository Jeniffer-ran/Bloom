// US3: search articles by a keyword in the title. Owner: Jyoti.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { freshApp, loginAs, closePool } = require('./helpers');

let student;

before(async () => {
  const app = await freshApp();
  student = await loginAs(app, 'student');
});

after(closePool);

async function titles(query) {
  const res = await student.get(`/api/articles?${new URLSearchParams(query)}`);
  assert.equal(res.status, 200, res.text);
  return res.body.articles.map((a) => a.title).sort();
}

test('a whole word finds the article', async () => {
  assert.deepEqual(await titles({ q: 'Mona' }), ['Mona Lisa']);
});

test('case does not matter', async () => {
  assert.deepEqual(await titles({ q: 'JAVA' }), ['Java']);
});

test('part of a word is enough', async () => {
  assert.deepEqual(await titles({ q: 'pyth' }), ['Pythagorean theorem']);
});

test('keyword can match several titles', async () => {
  assert.deepEqual(await titles({ q: 'st' }), ['Steve Jobs']);
  assert.equal((await titles({ q: 'e' })).length, 6);
});

test('keyword and subject combine', async () => {
  const subjects = (await student.get('/api/subjects')).body.subjects;
  const arts = subjects.find((s) => s.name === 'Arts').id;
  assert.deepEqual(await titles({ q: 'l', subject: arts }), ['Claude Monet', 'Leonardo da Vinci', 'Mona Lisa']);
});

test('spaces around the keyword are ignored (BUG-03)', async () => {
  assert.deepEqual(await titles({ q: '  mona  ' }), ['Mona Lisa']);
  assert.equal((await titles({ q: '   ' })).length, 9);
});

test('no match gives an empty list, not an error', async () => {
  assert.deepEqual(await titles({ q: 'zebra' }), []);
});

test('SQL typed into the box is treated as text', async () => {
  assert.deepEqual(await titles({ q: "' OR 1=1 -- " }), []);
  assert.deepEqual(await titles({ q: "Java'; DROP TABLE articles; --" }), []);
  assert.equal((await titles({})).length, 9, 'articles table still there');
});

test('% and _ are searched as plain characters (code review)', async () => {
  assert.deepEqual(await titles({ q: '%' }), []);
  assert.deepEqual(await titles({ q: '_' }), []);
  assert.deepEqual(await titles({ q: 'a_a' }), []);
});

test('very long keyword is refused', async () => {
  await student.get(`/api/articles?q=${'a'.repeat(101)}`).expect(400);
});
