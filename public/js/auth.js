// Login view and the signed-in user area in the top bar.
import { addRoute, api, el, go, state, toast } from './core.js';

export function renderUserSlot() {
  const slot = document.getElementById('user-slot');
  if (!state.user) {
    slot.replaceChildren();
    return;
  }
  slot.replaceChildren(
    el('span', {}, state.user.name),
    el('span', { class: 'role-badge' }, state.user.role),
    el('button', { class: 'link', type: 'button', onclick: logout }, 'Log out'),
  );
}

async function logout() {
  await api('/auth/logout', { method: 'POST' }).catch(() => {});
  state.user = null;
  renderUserSlot();
  document.dispatchEvent(new CustomEvent('auth-changed'));
  go('#/login');
}

addRoute('login', (view) => {
  if (state.user) return go('#/');

  const error = el('div', { class: 'notice error', role: 'alert', hidden: true });
  const username = el('input', { id: 'username', name: 'username', autocomplete: 'username', required: true });
  const password = el('input', {
    id: 'password', name: 'password', type: 'password', autocomplete: 'current-password', required: true,
  });
  const submit = el('button', { type: 'submit' }, 'Log in');

  async function onsubmit(event) {
    event.preventDefault();
    error.hidden = true;
    submit.disabled = true;
    try {
      const { user } = await api('/auth/login', {
        method: 'POST',
        body: { username: username.value, password: password.value },
      });
      state.user = user;
      renderUserSlot();
      document.dispatchEvent(new CustomEvent('auth-changed'));
      toast(`Welcome, ${user.name}`);
      go('#/');
    } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
      password.value = '';
      password.focus();
    } finally {
      submit.disabled = false;
    }
  }

  view.replaceChildren(
    el('form', { class: 'login-card', onsubmit, novalidate: true },
      el('h1', {}, 'Log in'),
      el('p', { class: 'muted' }, 'Students, tutors and administrators use the same login.'),
      error,
      el('div', { class: 'field' }, el('label', { for: 'username' }, 'Username'), username),
      el('div', { class: 'field' }, el('label', { for: 'password' }, 'Password'), password),
      submit,
    ),
  );
  username.focus();
});
