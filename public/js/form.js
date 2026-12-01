// Add article (US7) and edit article (US8) for tutors and admins.
import { addRoute, api, el, go, state, toast } from './core.js';
import { FIELD_LABELS, detailActions, loadLookups, toolbarActions } from './browse.js';

const KIND_FIELDS = {
  person: ['born', 'died', 'nationality', 'known_for', 'notable_work'],
  artwork: ['year_made', 'medium', 'dimensions', 'location'],
  technology: ['year_released', 'designed_by', 'developer'],
};

// Matches DETAIL_LIMITS in server/validate.js
const FACT_LIMITS = {
  born: 30, died: 30, nationality: 40, known_for: 200, notable_work: 200,
  year_made: 20, medium: 80, dimensions: 40, location: 120,
  year_released: 20, designed_by: 120, developer: 120,
};

const canEdit = () => ['tutor', 'admin'].includes(state.user?.role);

detailActions.push((article) =>
  canEdit() ? el('a', { class: 'button', href: `#/edit/${article.id}` }, 'Edit article') : null);

toolbarActions.push(() =>
  canEdit() ? el('a', { class: 'button', href: '#/new' }, '+ New article') : null);

function field(id, label, control, hint) {
  return el('div', { class: 'field' },
    el('label', { for: id }, label),
    control,
    hint ? el('div', { class: 'hint' }, hint) : null,
    el('div', { class: 'field-error', id: `${id}-error`, 'aria-live': 'polite' }),
  );
}

function showErrors(form, fields) {
  form.querySelectorAll('.field-error').forEach((box) => { box.textContent = ''; });
  form.querySelectorAll('[aria-invalid]').forEach((input) => input.removeAttribute('aria-invalid'));
  let first;
  for (const [name, message] of Object.entries(fields)) {
    const input = form.querySelector(`#f-${name}`);
    const box = form.querySelector(`#f-${name}-error`);
    if (box) box.textContent = message;
    if (input) {
      input.setAttribute('aria-invalid', 'true');
      first ||= input;
    }
  }
  first?.focus();
}

async function renderForm(view, article) {
  if (!canEdit()) {
    view.replaceChildren(el('p', { class: 'notice error' }, 'Only tutors and administrators can add or edit articles.'));
    return;
  }
  await loadLookups();
  const editing = Boolean(article);
  const details = article?.details || {};

  const subject = el('select', { id: 'f-subjectId', required: true },
    el('option', { value: '' }, 'Choose...'),
    state.subjects.map((s) => el('option', { value: s.id, selected: s.id === article?.subjectId }, s.name)));
  const type = el('select', { id: 'f-typeId', required: true },
    el('option', { value: '' }, 'Choose...'),
    state.types.map((t) => el('option', { value: t.id, selected: t.id === article?.typeId }, t.name)));
  const title = el('input', { id: 'f-title', required: true, maxlength: 150, value: article?.title || '' });
  const about = el('textarea', { id: 'f-about', required: true, minlength: 20, maxlength: 10000 });
  about.value = article?.about || '';

  // Only the facts that belong to the chosen type are shown.
  const facts = el('fieldset', {}, el('legend', {}, 'Extra facts'));
  const factInputs = {};
  function showFacts() {
    const kind = state.types.find((t) => String(t.id) === type.value)?.detailKind;
    const names = KIND_FIELDS[kind] || [];
    facts.hidden = names.length === 0;
    facts.replaceChildren(el('legend', {}, 'Extra facts'));
    const grid = el('div', { class: 'form-grid' });
    for (const name of names) {
      factInputs[name] ||= el('input', { id: `f-${name}`, maxlength: FACT_LIMITS[name], value: details[name] || '' });
      grid.append(field(`f-${name}`, FIELD_LABELS[name], factInputs[name]));
    }
    facts.append(grid);
  }
  type.addEventListener('change', showFacts);
  showFacts();

  const save = el('button', { type: 'submit' }, editing ? 'Save changes' : 'Add article');
  const form = el('form', { class: 'article', novalidate: true },
    el('h1', {}, editing ? `Edit: ${article.title}` : 'New article'),
    el('div', { class: 'form-grid' },
      field('f-subjectId', 'Subject', subject),
      field('f-typeId', 'Article type', type),
    ),
    field('f-title', 'Title', title, 'Name of the person, artwork or idea'),
    field('f-about', 'About', about, 'At least 20 characters'),
    facts,
    el('div', { class: 'actions' },
      save,
      el('a', { class: 'button secondary', href: editing ? `#/article/${article.id}` : '#/' }, 'Cancel'),
    ),
  );

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const errors = {};

if (!subject.value) {
  errors.subjectId = 'Please select a subject.';
}

if (!type.value) {
  errors.typeId = 'Please select an article type.';
}

if (!title.value.trim()) {
  errors.title = 'Please enter an article title.';
}

if (about.value.trim().length < 20) {
  errors.about = 'Please enter at least 20 characters.';
}

showErrors(form, errors);

if (Object.keys(errors).length > 0) {
  toast('Please correct the highlighted fields.', 'error');
  return;
}
    const body = {
      subjectId: subject.value,
      typeId: type.value,
      title: title.value,
      about: about.value,
      details: Object.fromEntries(
        Object.entries(factInputs).filter(([, input]) => input.isConnected).map(([name, input]) => [name, input.value]),
      ),
    };
    save.disabled = true;
    try {
      const result = await api(editing ? `/articles/${article.id}` : '/articles', {
        method: editing ? 'PUT' : 'POST',
        body,
      });
      await loadLookups(true); // subject counts change after an add
      toast(editing ? 'Changes saved' : 'Article added');
      go(`#/article/${result.article.id}`);
    } catch (err) {
      showErrors(form, err.fields || {});
      toast(err.message, 'error');
    } finally {
      save.disabled = false;
    }
  });

  view.replaceChildren(form);
  title.focus();
}

addRoute('new', (view) => renderForm(view, null));

addRoute('edit', async (view, { id }) => {
  const { article } = await api(`/articles/${encodeURIComponent(id)}`);
  await renderForm(view, article);
});
