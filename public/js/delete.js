// Delete button on the article page, admins only (US6).
import { api, el, go, state, toast } from './core.js';
import { detailActions, loadLookups } from './browse.js';

function confirmDelete(article) {
  return new Promise((resolve) => {
    const dialog = el('dialog', { 'aria-labelledby': 'delete-title' },
      el('h2', { id: 'delete-title' }, 'Delete this article?'),
      el('p', {}, `"${article.title}" will be removed for everyone. This cannot be undone.`),
      el('form', { method: 'dialog', class: 'actions' },
        el('button', { value: 'cancel', class: 'secondary', autofocus: true }, 'Keep it'),
        el('button', { value: 'delete', class: 'danger' }, 'Delete'),
      ),
    );
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'delete');
      dialog.remove();
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

detailActions.push((article) => {
  if (state.user?.role !== 'admin') return null;
  return el('button', {
    type: 'button',
    class: 'danger',
    onclick: async () => {
      if (!(await confirmDelete(article))) return;
      try {
        await api(`/articles/${article.id}`, { method: 'DELETE' });
        await loadLookups(true);
        toast(`Deleted "${article.title}"`);
        go(`#/?subject=${article.subjectId}`);
      } catch (err) {
        toast(err.message, 'error');
      }
    },
  }, 'Delete article');
});
