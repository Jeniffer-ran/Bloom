// Iteration 2 checks: the sample data lands in the right tables with the right values.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mysql = require('mysql2/promise');
const { resetDatabase } = require('../scripts/reset_db');
const { cellText, subjectName } = require('../scripts/import_sample');

let conn;

before(async () => {
  await resetDatabase();
  conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_ADMIN_USER || 'root',
    password: process.env.DB_ADMIN_PASSWORD || '',
    database: process.env.DB_NAME || 'school_reference',
  });
});

after(async () => {
  await conn.end();
});

async function one(sql, params = []) {
  const [rows] = await conn.execute(sql, params);
  return rows[0];
}

test('every spreadsheet row becomes one article', async () => {
  const { n } = await one('SELECT COUNT(*) AS n FROM articles');
  assert.equal(n, 9);
});

test('three subjects with three articles each', async () => {
  const [rows] = await conn.query(
    `SELECT s.subject_name AS name, COUNT(*) AS n
       FROM articles a JOIN subjects s ON s.subject_id = a.subject_id
      GROUP BY s.subject_name ORDER BY s.subject_name`,
  );
  assert.deepEqual(rows.map((r) => [r.name, r.n]), [['Arts', 3], ['Mathematics', 3], ['Technology', 3]]);
});

test('biography facts go to person_details', async () => {
  const row = await one(
    `SELECT p.born, p.died, p.nationality, p.notable_work
       FROM person_details p JOIN articles a ON a.article_id = p.article_id
      WHERE a.title = 'Claude Monet'`,
  );
  assert.deepEqual({ ...row }, { born: '1840', died: '1926', nationality: 'French', notable_work: 'Water Lilies' });
});

test('dates that are not real dates are kept as written', async () => {
  const row = await one(
    `SELECT p.born, p.died FROM person_details p JOIN articles a USING (article_id) WHERE a.title = 'Euclid'`,
  );
  assert.equal(row.born, '4th century BC');
  assert.equal(row.died, '3rd century BC');
});

test('painting facts go to artwork_details', async () => {
  const row = await one(
    `SELECT w.year_made, w.medium, w.location FROM artwork_details w JOIN articles a USING (article_id)
      WHERE a.title = 'Mona Lisa'`,
  );
  assert.equal(row.year_made, '1503-1506');
  assert.equal(row.medium, 'Oil on poplar panel');
  assert.match(row.location, /Louvre/);
});

test('programming language facts go to technology_details', async () => {
  const row = await one(
    `SELECT t.designed_by, t.developer FROM technology_details t JOIN articles a USING (article_id)
      WHERE a.title = 'Java'`,
  );
  assert.ok(row, 'Java should have a technology_details row');
  assert.ok(row.designed_by || row.developer);
});

test('types without extra facts get no detail row', async () => {
  const { n } = await one(
    `SELECT COUNT(*) AS n FROM articles a JOIN article_types t USING (type_id)
      LEFT JOIN person_details p USING (article_id)
      LEFT JOIN artwork_details w USING (article_id)
      LEFT JOIN technology_details d USING (article_id)
     WHERE t.detail_kind = 'none' AND (p.article_id OR w.article_id OR d.article_id)`,
  );
  assert.equal(n, 0);
});

test('deleting an article removes its detail row too', async () => {
  const { article_id: id } = await one(`SELECT article_id FROM articles WHERE title = 'Claude Monet'`);
  await conn.execute('DELETE FROM articles WHERE article_id = ?', [id]);
  const { n } = await one('SELECT COUNT(*) AS n FROM person_details WHERE article_id = ?', [id]);
  assert.equal(n, 0);
});

test('the same title cannot appear twice in one subject', async () => {
  await assert.rejects(
    conn.execute(
      `INSERT INTO articles (subject_id, type_id, title, about)
       SELECT subject_id, type_id, title, 'copy' FROM articles WHERE title = 'Java'`,
    ),
    { code: 'ER_DUP_ENTRY' },
  );
});

test('import helpers clean spreadsheet values', () => {
  assert.equal(cellText('  Founder of the Microsoft Corporation '), 'Founder of the Microsoft Corporation');
  assert.equal(cellText(1955), '1955');
  assert.equal(cellText('   '), null);
  assert.equal(subjectName('Arts'), 'Arts');
  assert.equal(subjectName('art'), 'Arts');
  assert.equal(subjectName('Maths'), 'Mathematics');
});
