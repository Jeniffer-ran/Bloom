// Browse by subject and type (US1) and the article page (US2).
import { addRoute, api, el, state } from './core.js';

// Other features add buttons to the article page by pushing a function here.
// Each function gets the article and returns an element or null.
export const detailActions = [];
// Same idea for buttons in the browse toolbar.
export const toolbarActions = [];

export const FIELD_LABELS = {
  born: 'Born', died: 'Died', nationality: 'Nationality', known_for: 'Known for', notable_work: 'Notable work',
  year_made: 'Year', medium: 'Medium', dimensions: 'Dimensions', location: 'Location',
  year_released: 'Year', designed_by: 'Designed by', developer: 'Developer',
};

export async function loadLookups(force = false) {
  if (force || !state.subjects.length) {
    const [{ subjects }, { types }] = await Promise.all([api('/subjects'), api('/types')]);
    state.subjects = subjects;
    state.types = types;
  }
}

export function articleCard(article) {
  return el('article', { class: 'card' },
    el('span', { class: `tag ${article.subject.toLowerCase()}` }, `${article.subject} · ${article.type}`),
    el('h3', {}, el('a', { href: `#/article/${article.id}` }, article.title)),
    el('p', {}, article.summary.length >= 160 ? `${article.summary}...` : article.summary),
  );
}

function subjectLink(subject, active, typeId) {
  const query = new URLSearchParams();
  if (subject) query.set('subject', subject.id);
  if (typeId) query.set('type', typeId);
  const total = state.subjects.reduce((sum, s) => sum + s.articleCount, 0);
  return el('li', {},
    el('a', { href: `#/?${query}`, 'aria-current': active ? 'true' : 'false' },
      el('span', {}, subject ? subject.name : 'All subjects'),
      el('span', { class: 'count' }, subject ? subject.articleCount : total),
    ),
  );
}

addRoute('', async (view, { params }) => {
  await loadLookups(true);
  const subjectId = params.get('subject') || '';
  const typeId = params.get('type') || '';

  const query = new URLSearchParams();
  if (subjectId) query.set('subject', subjectId);
  if (typeId) query.set('type', typeId);
  const { articles } = await api(`/articles?${query}`);

  const typeSelect = el('select', {
    id: 'type-filter',
    onchange: (event) => {
      const next = new URLSearchParams();
      if (subjectId) next.set('subject', subjectId);
      if (event.target.value) next.set('type', event.target.value);
      location.hash = `#/?${next}`;
    },
  },
  el('option', { value: '' }, 'All types'),
  state.types.map((t) => el('option', { value: t.id, selected: String(t.id) === typeId }, t.name)));

  const subject = state.subjects.find((s) => String(s.id) === subjectId);
  const heading = subject ? subject.name : 'All articles';
  document.title = `${heading} | School Reference Library`;

  // Same subject without the type, so an empty filter is one click to get out of.
  const clearType = new URLSearchParams();
  if (subjectId) clearType.set('subject', subjectId);

  view.replaceChildren(
    el('div', { class: 'layout' },
      el('nav', { class: 'sidebar', 'aria-label': 'Subjects' },
        el('h2', {}, 'Subjects'),
        el('ul', { class: 'subject-list' },
          subjectLink(null, !subjectId, typeId),
          state.subjects.map((s) => subjectLink(s, String(s.id) === subjectId, typeId)),
        ),
      ),
      el('section', { 'aria-live': 'polite' },
        el('div', { class: 'toolbar' },
          el('h1', {}, heading, ' ', el('span', { class: 'count' }, `(${articles.length})`)),
          el('div', {}, el('label', { for: 'type-filter', class: 'hint' }, 'Article type'), typeSelect),
          toolbarActions.map((make) => make()),
        ),
        articles.length
          ? el('div', { class: 'cards' }, articles.map(articleCard))
          : el('p', { class: 'notice' }, 'No articles match this filter yet. ',
            typeId ? el('a', { href: `#/?${clearType}` }, 'Show all types') : null),
      ),
    ),
  );
});

addRoute('article', async (view, { id }) => {
  const { article } = await api(`/articles/${encodeURIComponent(id)}`);
  // Built with el() so titles and text typed by tutors are shown as text, never run as HTML.
  const facts = Object.entries(article.details)
    .filter(([, value]) => value)
    .flatMap(([field, value]) => [el('dt', {}, FIELD_LABELS[field] || field), el('dd', {}, value)]);

  const box = el('article', { class: 'article' },
    el('a', { href: `#/?subject=${article.subjectId}` }, `← Back to ${article.subject}`),
    el('p', { class: `tag ${article.subject.toLowerCase()}` }, `${article.subject} · ${article.type}`),
    el('h1', {}, article.title),
    facts.length ? el('dl', { class: 'facts' }, facts) : null,
    el('div', { class: 'about' }, article.about),
  );

  const actions = detailActions.map((make) => make(article)).filter(Boolean);
  if (actions.length) box.append(el('div', { class: 'actions' }, actions));
  view.replaceChildren(box);
  document.title = `${article.title} | School Reference Library`;
});
