// Piezas de interfaz reutilizables.
import { html, raw, L, timeAgo, fmtDate, thumbOf } from './util.js';
import { compat, LEVEL, levelOf } from './match.js';

const I = {
  home: '<path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  paw: '<circle cx="5.5" cy="11" r="2"/><circle cx="9.5" cy="6" r="2"/><circle cx="14.5" cy="6" r="2"/><circle cx="18.5" cy="11" r="2"/><path d="M12 11c-2.6 0-5.5 3.2-5.5 5.9 0 1.6 1.2 2.6 2.7 2.6 1.1 0 1.9-.5 2.8-.5s1.7.5 2.8.5c1.500 0 2.700-1 2.700-2.600 0-2.700-2.900-5.900-5.500-5.900z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.500-3.500"/>',
  heart: '<path d="M12 20.500s-7.500-4.600-9.300-9.200C1.500 8 3.400 4.500 7 4.500c2 0 3.600 1 5 2.800 1.400-1.800 3-2.800 5-2.800 3.600 0 5.500 3.500 4.300 6.800-1.800 4.600-9.300 9.200-9.300 9.200z"/>',
  chat: '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.600-7 8-7s8 3 8 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pin: '<path d="M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  share: '<circle cx="6" cy="12" r="2.500"/><circle cx="18" cy="6" r="2.500"/><circle cx="18" cy="18" r="2.500"/><path d="m8.200 10.900 7.600-3.800M8.200 13.100l7.600 3.800"/>',
  flag: '<path d="M5 21V4h12l-2 4 2 4H5"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  shield: '<path d="M12 3l8 3v6c0 4.500-3.300 8-8 9-4.700-1-8-4.500-8-9V6z"/><path d="m8.500 12 2.500 2.500 4.500-4.500"/>',
  download: '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/>',
  phone: '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
  send: '<path d="M4 12 20 4l-6 16-3-7z"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  map: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  cards: '<rect x="7" y="3" width="13" height="16" rx="2"/><path d="M4 7v12a2 2 0 0 0 2 2h9"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.500"/>',
  book: '<path d="M5 4h9a4 4 0 0 1 4 4v12H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>',
  match: '<circle cx="9" cy="12" r="5.5"/><circle cx="15" cy="12" r="5.5"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
};
export const icon = (n, cls = '') => raw(`<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(I[n] || '').replace(/(\d\.\d)00\b/g, '$1')}</svg>`);

export const verified = (p) => p?.verified ? html`<span class="badge ok" title="Organización revisada por Mascoticas">${icon('shield')}Verificado</span>` : '';

export const avatar = (p, cls = '') => p?.avatar_url
  ? html`<img class="avatar ${cls}" src="${p.avatar_url}" alt="">`
  : html`<span class="avatar ${cls}" aria-hidden="true">${(p?.name || '?').trim().charAt(0).toUpperCase()}</span>`;

export const petTags = (p) => html`<span class="chip">${L.age[p.age_group]}</span><span class="chip">${L.size[p.size]}</span><span class="chip">${L.sex[p.sex]}</span>`;

// Anillo de compatibilidad: el porcentaje dibujado como un círculo que se llena.
const ringSvg = (score) => raw(`<svg viewBox="0 0 36 36" aria-hidden="true"><circle class="track" cx="18" cy="18" r="15.5" pathLength="100"/><circle class="fill" cx="18" cy="18" r="15.5" pathLength="100" stroke-dasharray="${Math.round(score)} 100"/></svg>`);
export const ring = (score, size = '') => html`<span class="ring ${size} ${levelOf(score)}" role="img" aria-label="${score} % de compatibilidad">${ringSvg(score)}<b aria-hidden="true">${score}<i>%</i></b></span>`;
export const matchPill = (c) => html`<span class="match-pill ${c.level}" role="img" aria-label="${c.score} % de compatibilidad: ${LEVEL[c.level]}">${ringSvg(c.score)}<b aria-hidden="true">${c.score} %</b></span>`;
const WHY_ICON = { ok: 'check', warn: 'alert', no: 'x' };
export const whyList = (why, max = 5) => why.length
  ? html`<ul class="why">${why.slice(0, max).map((w) => html`<li class="${w.kind}">${icon(WHY_ICON[w.kind])}<span>${w.text}</span></li>`)}</ul>`
  : html`<p class="muted">Con lo que usted respondió, no vemos nada en contra.</p>`;

export function petCard(p, favs = [], prefs = null) {
  const fav = favs.includes(p.id);
  const c = prefs && p.status !== 'adoptado' ? compat(p, prefs) : null;
  return html`<article class="pet-card">
    <a href="#/mascota/${p.id}" class="pet-photo">
      <img src="${thumbOf(p.photos?.[0])}" data-full="${p.photos?.[0] || ''}" alt="Foto de ${p.name}" loading="lazy">
      ${c ? matchPill(c) : ''}
      ${p.status !== 'disponible' ? html`<span class="badge ${p.status === 'adoptado' ? 'ok' : 'warn'} over">${L.petStatus[p.status]}</span>` : ''}
    </a>
    <button class="fav ${fav ? 'on' : ''}" data-fav="${p.id}" aria-pressed="${fav}" aria-label="${fav ? 'Quitar de favoritos' : 'Guardar en favoritos'}: ${p.name}">${icon('heart')}</button>
    <div class="pet-body">
      <h3><a href="#/mascota/${p.id}">${p.name}</a></h3>
      <p class="where">${icon('pin')}${p.canton ? p.canton + ', ' : ''}${p.province}</p>
      <div class="chips">${petTags(p)}</div>
      ${p.source_name ? html`<p class="via">Con permiso de ${p.source_name}</p>` : ''}
    </div>
  </article>`;
}

export const lostTitle = (r) => r.pet_name || (r.species === 'gato' ? 'Gato' : r.species === 'perro' ? 'Perro' : 'Mascota') + ' sin nombre';
export const fmtKm = (d) => (d < 1 ? `${Math.max(50, Math.round(d * 20) * 50)} m` : `${d.toFixed(d < 10 ? 1 : 0).replace('.', ',')} km`);

// similar: cuántos avisos del otro tipo se le parecen. dist: km desde la persona, si compartió su ubicación.
export function lostCard(r, { similar = 0, dist = null } = {}) {
  return html`<a class="lost-card ${r.kind} ${r.status === 'resuelta' ? 'done' : ''}" href="#/perdidas/${r.id}">
    <img src="${thumbOf(r.photo)}" data-full="${r.photo || ''}" alt="" loading="lazy">
    <div>
      <span class="row tight"><span class="badge ${r.status === 'resuelta' ? 'ok' : r.kind === 'perdida' ? 'alert' : 'info'}">${r.status === 'resuelta' ? 'De vuelta en casa' : L.kind[r.kind]}</span>${similar ? html`<span class="badge sun">${similar === 1 ? '1 coincidencia' : `${similar} coincidencias`}</span>` : ''}</span>
      <h3>${lostTitle(r)}</h3>
      <p class="where">${icon('pin')}${r.canton ? r.canton + ', ' : ''}${r.province}</p>
      <p class="muted small">${dist != null ? html`<b class="dist">A ${fmtKm(dist)} de usted.</b> ` : ''}${r.kind === 'perdida' ? 'Se perdió' : 'Se encontró'} el ${fmtDate(r.event_date)}</p>
    </div>
  </a>`;
}

export const empty = (title, text, action) => html`<div class="empty">${icon('paw', 'big')}<h2>${title}</h2><p>${text}</p>${action || ''}</div>`;

export const pageHead = (title, sub, actions) => html`<header class="page-head"><div><h1>${title}</h1>${sub ? html`<p class="lead">${sub}</p>` : ''}</div>${actions ? html`<div class="row">${actions}</div>` : ''}</header>`;

export const field = (label, control, hint) => html`<label class="field"><span class="label">${label}</span>${control}${hint ? html`<span class="hint">${hint}</span>` : ''}</label>`;
export const check = (name, label, checked, required) => html`<label class="check"><input type="checkbox" name="${name}" ${checked ? raw('checked') : ''} ${required ? raw('required') : ''}><span>${label}</span></label>`;

export { timeAgo };
