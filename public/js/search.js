// Search box in the top bar and the results page (US3).
import { addRoute, api, el, state } from './core.js';
import { articleCard, loadLookups } from './browse.js';

function renderSearchBox() {
  const slot = document.getElementById('search-slot');
  if (!state.user) {
    slot.replaceChildren();
    return;
  }
  const input = el('input', {
    id: 'search-input', type: 'search', name: 'q', maxlength: 100,
    placeholder: 'Search titles, e.g. Mona or theorem', 'aria-label': 'Search article titles',
  });
  slot.replaceChildren(
    el('form', {
      role: 'search',
      onsubmit: (event) => {
        event.preventDefault();
        location.hash = `#/search?${new URLSearchParams({ q: input.value })}`;
      },
    }, input),
  );
}

// main.js and auth.js fire this after login, logout and the first session check.
document.addEventListener('auth-changed', renderSearchBox);

addRoute('search', async (view, { params }) => {
  await loadLookups();
  const q = params.get('q') || '';
  const subjectId = params.get('subject') || '';
  const input = document.getElementById('search-input');
  if (input) input.value = q;

  const query = new URLSearchParams({ q });
  if (subjectId) query.set('subject', subjectId);
  const { articles } = await api(`/articles?${query}`);

  const subjectSelect = el('select', {
    id: 'search-subject',
    onchange: (event) => {
      const next = new URLSearchParams({ q });
      if (event.target.value) next.set('subject', event.target.value);
      location.hash = `#/search?${next}`;
    },
  },
  el('option', { value: '' }, 'All subjects'),
  state.subjects.map((s) => el('option', { value: s.id, selected: String(s.id) === subjectId }, s.name)));

  view.replaceChildren(
    el('section', { 'aria-live': 'polite' },
      el('div', { class: 'toolbar' },
        el('h1', {}, q ? `Results for "${q}"` : 'All articles'),
        el('div', {}, el('label', { for: 'search-subject', class: 'hint' }, 'Only in'), subjectSelect),
      ),
      el('p', { class: 'muted' }, `${articles.length} article${articles.length === 1 ? '' : 's'} found`),
      articles.length
        ? el('div', { class: 'cards' }, articles.map(articleCard))
        : el('p', { class: 'notice' }, 'Nothing matched. Try fewer letters, or browse by subject instead.'),
    ),
  );
});
