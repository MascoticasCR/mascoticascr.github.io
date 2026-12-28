// Test de match: ocho preguntas rápidas para estimar la compatibilidad con cada mascota.
// Las respuestas se guardan solo en este dispositivo; si la persona ya llenó su
// cuestionario de adopción, también lo mantienen al día.
import { db } from './db.js';
import { html, el, $, $$, toast, thumbOf } from './util.js';
import { icon, ring } from './ui.js';
import { compat, LEVEL, SHARED_KEYS } from './match.js';
import { state, localPrefs, setLocalPrefs, setForm, go } from './state.js';

export const QUIZ = [
  { k: 'species', q: '¿Qué está buscando?', opts: [['perro', 'Un perro'], ['gato', 'Un gato'], ['cualquiera', 'Me da igual', 'Que el corazón decida']] },
  { k: 'housing', q: '¿Dónde vive?', opts: [['casa', 'Casa'], ['apartamento', 'Apartamento'], ['finca', 'Finca o quinta']] },
  { k: 'outdoor', q: '¿Tiene patio o jardín?', opts: [['patio_cerrado', 'Sí, cerrado', 'Con tapia, malla o portón'], ['patio_abierto', 'Sí, pero sin cerrar'], ['sin_patio', 'No tengo']] },
  { k: 'hours_alone', q: '¿Cuántas horas al día pasaría sola su mascota?', opts: [['<4', 'Menos de 4', 'Casi siempre hay alguien en casa'], ['4-8', 'Entre 4 y 8', 'Una jornada normal'], ['>8', 'Más de 8', 'Salgo temprano y vuelvo tarde']] },
  { k: 'kids', q: '¿Hay niños en casa?', opts: [['no', 'No'], ['menores_6', 'Sí, menores de 6 años'], ['mayores_6', 'Sí, de 6 años o más']] },
  { k: 'other_pets_kind', q: '¿Tiene otras mascotas?', opts: [['ninguna', 'No'], ['perros', 'Perros'], ['gatos', 'Gatos'], ['ambos', 'Perros y gatos']] },
  { k: 'activity', q: '¿Cómo es su ritmo de vida?', opts: [['tranquila', 'Tranquilo', 'Casa, series y paseos cortos'], ['activa', 'Activo', 'Una buena caminata al día'], ['muy_activa', 'Muy activo', 'Correr, montaña o playa']] },
  { k: 'experience', q: '¿Ha tenido mascotas?', opts: [['primera', 'Sería la primera'], ['he_tenido', 'He tenido antes'], ['tengo', 'Tengo ahora']] },
];

export async function MatchTest(_p, query) {
  const answers = { ...(localPrefs() || {}), ...(state.prefs || {}) };
  const next = query.next && query.next.startsWith('/') ? query.next : null;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let step = 0;
  const v = el(html`<div class="quiz" id="quiz"></div>`, 'view quiz-view');
  const box = $('#quiz', v);

  function show(dir) {
    const Q = QUIZ[step];
    box.innerHTML = html`
      <div class="quiz-top">
        <button class="quiz-back" type="button" aria-label="${step ? 'Pregunta anterior' : 'Salir del test'}">${icon('back')}</button>
        <div class="quiz-bar" role="progressbar" aria-label="Avance del test" aria-valuemin="1" aria-valuemax="${QUIZ.length}" aria-valuenow="${step + 1}"><span style="width:${((step + 1) / QUIZ.length) * 100}%"></span></div>
        <span class="quiz-n">${step + 1} de ${QUIZ.length}</span>
      </div>
      <div class="quiz-card ${reduce || !dir ? '' : dir > 0 ? 'in-next' : 'in-prev'}">
        ${step === 0 ? html`<p class="quiz-intro">${icon('match')}Test de match: ocho preguntas para saber con quién combina su vida.</p>` : ''}
        <h1 class="quiz-q">${Q.q}</h1>
        <div class="quiz-opts" role="group" aria-label="${Q.q}">
          ${Q.opts.map(([val, label, sub]) => html`<button type="button" class="quiz-opt ${answers[Q.k] === val ? 'on' : ''}" data-v="${val}" aria-pressed="${answers[Q.k] === val}"><b>${label}</b>${sub ? html`<small>${sub}</small>` : ''}</button>`)}
        </div>
      </div>
      <p class="quiz-foot">Sus respuestas se guardan solo en este dispositivo.</p>`.__raw;
    $('.quiz-back', box).addEventListener('click', () => { if (step) { step--; show(-1); } else go(next || '/'); });
    $$('.quiz-opt', box).forEach((b) => b.addEventListener('click', () => {
      if (box.dataset.busy) return;
      answers[Q.k] = b.dataset.v;
      $$('.quiz-opt', box).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      box.dataset.busy = '1';
      setTimeout(() => { delete box.dataset.busy; if (step < QUIZ.length - 1) { step++; show(1); } else finish(); }, reduce ? 0 : 170);
    }));
    ($('.quiz-opt.on', box) || $('.quiz-opt', box)).focus({ preventScroll: true });
  }

  async function finish() {
    setLocalPrefs(answers);
    if (db.userId() && state.form) {
      const merged = { ...state.form };
      for (const k of SHARED_KEYS) if (answers[k]) merged[k] = answers[k];
      try { await db.saveForm(merged); setForm(merged); } catch { /* queda solo en este dispositivo */ }
    }
    if (next) { toast('Listo. Ya puede ver su compatibilidad.'); go(next); return; }
    results();
  }

  async function results() {
    const wanted = answers.species && answers.species !== 'cualquiera' ? answers.species : null;
    const pets = (await db.listPets({}, { limit: 500 })).filter((p) => p.status === 'disponible' && p.owner_id !== db.userId());
    const ranked = pets.map((p) => ({ p, c: compat(p, state.prefs) })).filter((x) => x.c).sort((a, b) => b.c.score - a.c.score);
    // Primero la especie que busca; si no hay de esa, se muestran las demás.
    const sameKind = wanted ? ranked.filter((x) => x.p.species === wanted) : ranked;
    const pool = sameKind.length ? sameKind : ranked;
    const good = pool.filter((x) => x.c.score >= 60);
    const top = (good.length ? good : pool).slice(0, 3);
    const lead = !top.length ? 'Todavía no hay mascotas disponibles. Cuando se publiquen, verá su compatibilidad en cada una.'
      : good.length ? 'Las ordenamos según su hogar, su tiempo y su ritmo de vida. Es una guía: quien cuida a cada mascota decide.'
      : 'Con su rutina de hoy ninguna combina del todo. En cada perfil verá qué ajustar; quien la cuida decide.';
    box.innerHTML = html`
      <div class="quiz-done">
        <h1>${!top.length ? 'Listo' : good.length ? 'Sus mejores combinaciones' : 'Las más cercanas a su vida'}</h1>
        <p class="lead">${lead}</p>
        ${top.length ? html`<ol class="podium">${top.map(({ p, c }, i) => html`<li style="--i:${i}"><a href="#/mascota/${p.id}">
            <span class="pod-photo"><img src="${thumbOf(p.photos?.[0])}" data-full="${p.photos?.[0] || ''}" alt="">${ring(c.score, 'lg draw')}</span>
            <b>${p.name}</b><small>${LEVEL[c.level]}</small>
          </a></li>`)}</ol>` : ''}
        <div class="row center">
          <a class="btn primary big" href="#/adoptar?modo=descubrir">${icon('cards')}Verlas en Descubrir</a>
          <a class="btn ghost" href="#/adoptar">Ver el catálogo ordenado</a>
        </div>
        ${db.userId() && !state.form ? html`<p class="note">Para enviar una solicitud falta su <a class="link" href="#/cuestionario">cuestionario de adopción</a>. Ya quedó medio lleno con estas respuestas.</p>` : ''}
        <p class="center"><button class="link" type="button" id="redo">Cambiar mis respuestas</button></p>
      </div>`.__raw;
    $('#redo', box).addEventListener('click', () => { step = 0; show(1); });
  }

  v.onMount = () => show(0);
  return v;
}
