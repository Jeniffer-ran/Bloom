import { api, go, parseHash, render, state } from './core.js';
import { renderUserSlot } from './auth.js';
import './browse.js';
import './search.js';
import './form.js';
import './delete.js';

// Every view except login needs a signed-in user.
function guardedRender() {
  if (!state.user && parseHash().name !== 'login') return go('#/login');
  render();
}

async function start() {
  try {
    state.user = (await api('/auth/me')).user;
  } catch {
    state.user = null;
  }
  renderUserSlot();
  document.dispatchEvent(new CustomEvent('auth-changed'));
  window.addEventListener('hashchange', guardedRender);
  guardedRender();
}

start();
