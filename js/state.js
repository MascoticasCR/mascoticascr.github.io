// Estado de sesión compartido entre vistas.
import { db } from './db.js';

export const state = { profile: null, favs: [] };

export async function refreshSession() {
  const id = db.userId();
  try { state.profile = id ? await db.getProfile(id) : null; } catch { state.profile = null; }
  try { state.favs = await db.listFavorites(); } catch { state.favs = []; }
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
