// Estado de sesión compartido entre vistas.
import { db } from './db.js';
import { PREF_KEYS, hasPrefs } from './match.js';

// prefs: las respuestas que usa el match. Salen del test rápido (guardado solo en este
// dispositivo) y del cuestionario de adopción, que manda cuando existen los dos.
export const state = { profile: null, favs: [], form: null, prefs: null, local: null };

const TEST_KEY = 'mascoticas-test';
export function localPrefs() {
  try { return JSON.parse(localStorage.getItem(TEST_KEY)) || state.local; } catch { return state.local; }
}
function mergePrefs(local, form) {
  const out = {};
  for (const k of PREF_KEYS) { const v = form?.[k] || local?.[k]; if (v) out[k] = v; }
  return hasPrefs(out) ? out : null;
}
export function setLocalPrefs(answers) {
  state.local = answers;
  try { localStorage.setItem(TEST_KEY, JSON.stringify(answers)); } catch { /* sin almacenamiento: queda en memoria */ }
  state.prefs = mergePrefs(answers, state.form);
}
export function setForm(form) {
  state.form = form;
  state.prefs = mergePrefs(localPrefs(), form);
}

export async function refreshSession() {
  const id = db.userId();
  // Las tres a la vez: antes iban en fila y cada una esperaba a la anterior.
  [state.profile, state.favs, state.form] = await Promise.all([
    id ? db.getProfile(id).catch(() => null) : null,
    db.listFavorites().catch(() => []),
    id ? db.getForm().catch(() => null) : null,
  ]);
  state.prefs = mergePrefs(localPrefs(), state.form);
}
export const currentPath = () => location.hash.slice(1) || '/';
export function go(path) {
  if (location.hash === '#' + path) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = path;
}
// Devuelve true si hay sesión; si no, lleva a "Entrar" y vuelve aquí después.
export function needLogin(next) {
  if (db.userId()) return true;
  go('/entrar?next=' + encodeURIComponent(next || currentPath()));
  return false;
}
