// Mazo deslizable: arrastrar a la derecha guarda en favoritos, a la izquierda pasa.
// Si la persona hizo el test de match, cada tarjeta muestra su compatibilidad.
import { html, L } from './util.js';
import { icon, verified, ring } from './ui.js';
import { compat } from './match.js';
import { go } from './state.js';

const card = (p, k, c) => html`<article class="deck-card" data-k="${k}" style="--k:${k}">
  <img src="${p.photos?.[0] || ''}" alt="Foto de ${p.name}" draggable="false">
  <span class="stamp like">Me gusta</span><span class="stamp pass">Paso</span>
  <div class="deck-info">
    <div class="deck-title">
      <h3><span class="tag-ring"></span>${p.name}</h3>
      ${c ? html`<span class="deck-ring">${ring(c.score)}<small>compatible</small></span>` : ''}
    </div>
    <p>${L.age[p.age_group]}, ${L.size[p.size].toLowerCase()}, ${L.sex[p.sex].toLowerCase()}</p>
    <p class="where">${icon('pin')}${p.canton ? p.canton + ', ' : ''}${p.province} ${verified(p.owner)}</p>
  </div>
</article>`;

export function mountDeck(root, pets, { onLike, emptyTpl, prefs = null } = {}) {
  let i = 0;
  let lock = false;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scores = new Map();
  const cOf = (p) => { if (!scores.has(p.id)) scores.set(p.id, compat(p, prefs)); return scores.get(p.id); };

  function render() {
    const stack = pets.slice(i, i + 3);
    if (!stack.length) { root.innerHTML = (emptyTpl || html`<div class="deck-empty"><p>Ya vio todas las mascotas de esta búsqueda.</p><a class="btn primary" href="#/adoptar">Ver el catálogo completo</a></div>`).__raw; return; }
    root.innerHTML = html`
      <div class="deck-stack" tabindex="0" role="group" aria-label="Mascotas en adopción. Flecha derecha guarda, flecha izquierda pasa, Enter abre el perfil.">${stack.map((p, k) => card(p, k, cOf(p))).reverse()}</div>
      <div class="deck-actions">
        <button class="round pass" data-act="pass" aria-label="Pasar a la siguiente">${icon('x')}</button>
        <button class="btn sun" data-act="open">Ver perfil de ${stack[0].name}</button>
        <button class="round like" data-act="like" aria-label="Guardar en favoritos">${icon('heart')}</button>
      </div>`.__raw;
    const top = root.querySelector('.deck-card[data-k="0"]');
    drag(top);
    root.querySelector('.deck-stack').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') decide('like'); else if (e.key === 'ArrowLeft') decide('pass'); else if (e.key === 'Enter') go('/mascota/' + pets[i].id);
    });
    root.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.act === 'open') go('/mascota/' + pets[i].id); else decide(b.dataset.act);
    }));
  }

  function decide(dir, focusBack = true) {
    if (lock || !pets[i]) return;
    lock = true;
    const p = pets[i];
    const top = root.querySelector('.deck-card[data-k="0"]');
    const done = () => { i++; lock = false; if (dir === 'like') onLike?.(p, cOf(p)); render(); if (focusBack) root.querySelector('.deck-stack')?.focus({ preventScroll: true }); };
    if (reduce || !top) return done();
    top.classList.add('fly', dir);
    top.style.transform = `translateX(${dir === 'like' ? 130 : -130}%) rotate(${dir === 'like' ? 18 : -18}deg)`;
    setTimeout(done, 240);
  }

  function drag(cardEl) {
    let sx = 0, sy = 0, dx = 0, moved = false, active = false;
    cardEl.addEventListener('pointerdown', (e) => { if (lock) return; active = true; moved = false; sx = e.clientX; sy = e.clientY; dx = 0; cardEl.setPointerCapture(e.pointerId); cardEl.classList.add('dragging'); });
    cardEl.addEventListener('pointermove', (e) => {
      if (!active) return;
      dx = e.clientX - sx;
      if (Math.abs(dx) > 6 || Math.abs(e.clientY - sy) > 6) moved = true;
      cardEl.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
      cardEl.style.setProperty('--like', Math.max(0, Math.min(1, dx / 90)));
      cardEl.style.setProperty('--pass', Math.max(0, Math.min(1, -dx / 90)));
    });
    const end = () => {
      if (!active) return; active = false;
      cardEl.classList.remove('dragging');
      if (!moved) { go('/mascota/' + pets[i].id); return; }
      if (Math.abs(dx) > 90) decide(dx > 0 ? 'like' : 'pass', false);
      else { cardEl.style.transform = ''; cardEl.style.setProperty('--like', 0); cardEl.style.setProperty('--pass', 0); }
    };
    cardEl.addEventListener('pointerup', end);
    cardEl.addEventListener('pointercancel', () => { moved = true; dx = 0; end(); });
  }

  render();
}
