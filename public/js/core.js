// Shared helpers used by every view: DOM builder, API wrapper and hash router.

export const state = { user: null, subjects: [], types: [] };

const routes = new Map();

// Builds elements without innerHTML so text from the database is never parsed as HTML.
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status})`);
    error.status = res.status;
    error.fields = data.fields || {};
    throw error;
  }
  return data;
}

export function addRoute(name, renderView) {
  routes.set(name, renderView);
}

export function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

export function parseHash() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [name = '', id] = path.split('/');
  return { name, id, params: new URLSearchParams(query) };
}

export async function render() {
  const view = document.getElementById('view');
  const { name, id, params } = parseHash();
  const renderView = routes.get(name) || routes.get('');
  document.title = 'School Reference Library'; // views may set their own title after this
  view.replaceChildren(el('p', { class: 'muted' }, 'Loading...'));
  try {
    await renderView(view, { id, params });
  } catch (err) {
    if (err.status === 401) {
      state.user = null;
      go('#/login');
      return;
    }
    view.replaceChildren(el('div', { class: 'notice error', role: 'alert' }, err.message));
  }
}

let toastTimer;
export function toast(message, kind = 'ok') {
  const box = document.getElementById('toast');
  box.textContent = message;
  box.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.className = 'toast'; }, 3500);
}
