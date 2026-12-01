// Checks article input from the add and edit forms before it reaches the database.
// The browser checks the same rules, but those checks can be skipped, so these are the real ones.
const { DETAIL_FIELDS } = require('./articles.repo');

const LIMITS = { title: 150, about: 10000, aboutMin: 20 };

// Same sizes as the VARCHAR columns in db/schema.sql. Longer text made MySQL
// throw "Data too long" and the user only saw a server error.
const DETAIL_LIMITS = {
  born: 30, died: 30, nationality: 40, known_for: 200, notable_work: 200,
  year_made: 20, medium: 80, dimensions: 40, location: 120,
  year_released: 20, designed_by: 120, developer: 120,
};

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function positiveInt(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function validateArticle(body) {
  const input = body && typeof body === 'object' ? body : {};
  const fields = {};
  const value = {
    subjectId: positiveInt(input.subjectId),
    typeId: positiveInt(input.typeId),
    title: text(input.title),
    about: text(input.about),
    details: {},
  };

  if (!value.subjectId) fields.subjectId = 'Choose a subject';
  if (!value.typeId) fields.typeId = 'Choose an article type';

  if (!value.title) fields.title = 'Title is required';
  else if (value.title.length > LIMITS.title) fields.title = `Title must be ${LIMITS.title} characters or fewer`;

  if (value.about.length < LIMITS.aboutMin) fields.about = `Write at least ${LIMITS.aboutMin} characters`;
  else if (value.about.length > LIMITS.about) fields.about = `Text must be ${LIMITS.about} characters or fewer`;

  const details = input.details && typeof input.details === 'object' ? input.details : {};
  for (const field of Object.values(DETAIL_FIELDS).flat()) {
    const fact = text(details[field]);
    if (fact.length > DETAIL_LIMITS[field]) fields[field] = `Must be ${DETAIL_LIMITS[field]} characters or fewer`;
    value.details[field] = fact || null;
  }

  return { ok: Object.keys(fields).length === 0, value, fields };
}

module.exports = { validateArticle, LIMITS, DETAIL_LIMITS };
