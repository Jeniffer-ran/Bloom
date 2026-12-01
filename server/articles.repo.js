// All SQL for articles lives here. Every value from a request goes in as a ? placeholder.
const pool = require('./db');

// Fields shown for each detail kind, in display order. Table names come from this
// fixed list, never from user input.
const DETAIL_FIELDS = {
  person: ['born', 'died', 'nationality', 'known_for', 'notable_work'],
  artwork: ['year_made', 'medium', 'dimensions', 'location'],
  technology: ['year_released', 'designed_by', 'developer'],
};
const DETAIL_TABLES = { person: 'person_details', artwork: 'artwork_details', technology: 'technology_details' };

function escapeLike(text) {
  return text.replace(/[!%_]/g, (ch) => `!${ch}`);
}

async function listSubjects() {
  const [rows] = await pool.query(
    `SELECT s.subject_id AS id, s.subject_name AS name, COUNT(a.article_id) AS articleCount
       FROM subjects s
       LEFT JOIN articles a ON a.subject_id = s.subject_id
      GROUP BY s.subject_id, s.subject_name
      ORDER BY s.subject_name`,
  );
  return rows;
}

async function listTypes() {
  const [rows] = await pool.query(
    `SELECT type_id AS id, type_name AS name, detail_kind AS detailKind
       FROM article_types ORDER BY type_name`,
  );
  return rows;
}

// Browse and search list. Filters are optional and combine with AND.
async function listArticles({ subjectId, typeId, keyword } = {}) {
  const where = [];
  const params = [];
  if (subjectId) {
    where.push('a.subject_id = ?');
    params.push(subjectId);
  }
  if (typeId) {
    where.push('a.type_id = ?');
    params.push(typeId);
  }
  if (keyword) {
    // US3: keyword anywhere in the title. The collation makes it case and accent insensitive.
    // % and _ are wildcards in LIKE, so escape them to search for the characters themselves.
    where.push("a.title LIKE ? ESCAPE '!'");
    params.push(`%${escapeLike(keyword)}%`);
  }
  const [rows] = await pool.execute(
    `SELECT a.article_id AS id, a.title, s.subject_name AS subject, t.type_name AS type,
            LEFT(a.about, 160) AS summary
       FROM articles a
       JOIN subjects s ON s.subject_id = a.subject_id
       JOIN article_types t ON t.type_id = a.type_id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY a.title`,
    params,
  );
  return rows;
}

// One article with its extra facts. LEFT JOINs fetch every detail table in one round
// trip; only the table matching the type can have a row.
async function getArticle(id) {
  const [rows] = await pool.execute(
    `SELECT a.article_id AS id, a.title, a.about,
            a.subject_id AS subjectId, s.subject_name AS subject,
            a.type_id AS typeId, t.type_name AS type, t.detail_kind AS detailKind,
            a.created_at AS createdAt, a.updated_at AS updatedAt,
            p.born, p.died, p.nationality, p.known_for, p.notable_work,
            w.year_made, w.medium, w.dimensions, w.location,
            d.year_released, d.designed_by, d.developer
       FROM articles a
       JOIN subjects s ON s.subject_id = a.subject_id
       JOIN article_types t ON t.type_id = a.type_id
       LEFT JOIN person_details p ON p.article_id = a.article_id
       LEFT JOIN artwork_details w ON w.article_id = a.article_id
       LEFT JOIN technology_details d ON d.article_id = a.article_id
      WHERE a.article_id = ?`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;

  const article = {
    id: row.id, title: row.title, about: row.about,
    subjectId: row.subjectId, subject: row.subject,
    typeId: row.typeId, type: row.type, detailKind: row.detailKind,
    createdAt: row.createdAt, updatedAt: row.updatedAt,
    details: {},
  };
  for (const field of DETAIL_FIELDS[row.detailKind] || []) {
    article.details[field] = row[field];
  }
  return article;
}

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

async function detailKindOf(conn, typeId) {
  const [rows] = await conn.execute('SELECT detail_kind FROM article_types WHERE type_id = ?', [typeId]);
  if (!rows[0]) throw badRequest('Unknown article type');
  return rows[0].detail_kind;
}

// Insert or update the one detail row that matches the article's type.
// Rows in the other detail tables are removed first, so changing the type
// (for example Painting to Theorem) does not leave old facts behind.
async function saveDetails(conn, articleId, kind, details) {
  for (const [otherKind, table] of Object.entries(DETAIL_TABLES)) {
    if (otherKind !== kind) await conn.execute(`DELETE FROM ${table} WHERE article_id = ?`, [articleId]);
  }
  const fields = DETAIL_FIELDS[kind];
  if (!fields) return;
  await conn.execute(
    `INSERT INTO ${DETAIL_TABLES[kind]} (article_id, ${fields.join(', ')})
     VALUES (?, ${fields.map(() => '?').join(', ')}) AS incoming
     ON DUPLICATE KEY UPDATE ${fields.map((f) => `${f} = incoming.${f}`).join(', ')}`,
    [articleId, ...fields.map((f) => details[f] ?? null)],
  );
}

// US7: the article row and its detail row are saved together or not at all.
async function createArticle(input, userId) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const kind = await detailKindOf(conn, input.typeId);
    const [result] = await conn.execute(
      `INSERT INTO articles (subject_id, type_id, title, about, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [input.subjectId, input.typeId, input.title, input.about, userId, userId],
    );
    await saveDetails(conn, result.insertId, kind, input.details);
    await conn.commit();
    return result.insertId;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// US8: returns false when there is no article with this id.
async function updateArticle(id, input, userId) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const kind = await detailKindOf(conn, input.typeId);
    const [result] = await conn.execute(
      `UPDATE articles SET subject_id = ?, type_id = ?, title = ?, about = ?, updated_by = ?
        WHERE article_id = ?`,
      [input.subjectId, input.typeId, input.title, input.about, userId, id],
    );
    if (result.affectedRows === 0) {
      await conn.rollback();
      return false;
    }
    await saveDetails(conn, id, kind, input.details);
    await conn.commit();
    return true;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// US6: admins remove an article. ON DELETE CASCADE removes its detail row.
async function deleteArticle(id) {
  const [result] = await pool.execute('DELETE FROM articles WHERE article_id = ?', [id]);
  return result.affectedRows;
}

module.exports = {
  DETAIL_FIELDS, escapeLike, listSubjects, listTypes, listArticles, getArticle, createArticle, updateArticle,
  deleteArticle,
};
