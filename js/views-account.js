// Cuenta: entrar, cuestionario de adopción, solicitudes, chat y perfil.
import { db, isDemo } from './db.js';
import { html, el, $, $$, L, toast, dialog, confirmDialog, busy, formData, options, provOptions, timeAgo, fmtTime } from './util.js';
import { icon, verified, avatar, empty, pageHead, field, check, petCard, lostCard, matchPill, whyList } from './ui.js';
import { photoPicker } from './photos.js';
import { compat } from './match.js';
import { state, go, needLogin, refreshSession, localPrefs, setForm } from './state.js';

/* ---------------------------------------------------------------- Entrar */
export async function Login(_p, query) {
  const next = query.next || '/';
  if (db.userId()) { go(next); return null; }
  const signup = query.modo === 'registro';
  const v = el(html`<div class="auth">
    <h1>${signup ? 'Crear cuenta' : 'Entrar'}</h1>
    <p class="lead">${signup ? 'Es gratis. Con una cuenta puede solicitar adopciones, publicar mascotas y avisos.' : 'Entre para ver sus solicitudes, mensajes y publicaciones.'}</p>
    <form id="auth-form" class="form">
      ${signup ? html`
        ${field('Su nombre o el de su organización', html`<input name="name" required minlength="2" maxlength="80" autocomplete="name">`)}
        <div class="choice">
          <label><input type="radio" name="account_type" value="persona" ${query.tipo !== 'organizacion' ? 'checked' : ''}><span><b>Persona</b><small>Quiero adoptar o dar en adopción</small></span></label>
          <label><input type="radio" name="account_type" value="organizacion" ${query.tipo === 'organizacion' ? 'checked' : ''}><span><b>Organización</b><small>Rescatista, albergue o asociación</small></span></label>
        </div>` : ''}
      ${field('Correo electrónico', html`<input type="email" name="email" required autocomplete="email">`)}
      ${field('Contraseña', html`<input type="password" name="password" required minlength="6" autocomplete="${signup ? 'new-password' : 'current-password'}">`, signup ? 'Mínimo 6 caracteres' : '')}
      ${signup ? check('terms', html`Acepto las <a class="link" href="#/normas" target="_blank">normas y la política de privacidad</a>.`, false, true) : ''}
      <button class="btn primary big wide">${signup ? 'Crear cuenta' : 'Entrar'}</button>
    </form>
    <p class="switch">${signup
      ? html`¿Ya tiene cuenta? <a class="link" href="#/entrar?next=${encodeURIComponent(next)}">Entrar</a>`
      : html`¿Primera vez? <a class="link" href="#/entrar?modo=registro&next=${encodeURIComponent(next)}">Crear cuenta</a>${isDemo ? '' : html`<br><button class="link" id="forgot" type="button">Olvidé mi contraseña</button>`}`}</p>
    ${isDemo ? html`<div class="demo-box"><p><b>Modo demostración.</b> Pruebe los dos lados sin registrarse:</p>
      <div class="row"><button class="btn ghost" data-demo="demo-adoptante">Entrar como adoptante</button><button class="btn ghost" data-demo="demo-rescate">Entrar como rescatista</button></div></div>` : ''}
  </div>`);
  $('#auth-form', v).addEventListener('submit', (e) => {
    e.preventDefault(); const d = formData(e.target);
    busy(e.submitter, async () => {
      if (signup) {
        const r = await db.signUp(d);
        if (r.needsConfirm) { e.target.innerHTML = html`<p class="note ok"><b>Revise su correo.</b> Le enviamos un enlace a ${d.email} para confirmar la cuenta. Después de confirmar, vuelva y entre.</p>`.__raw; return; }
        toast('Cuenta creada. Le damos la bienvenida.');
      } else { await db.signIn(d); toast('Sesión iniciada'); }
      go(next);
    });
  });
  $('#forgot', v)?.addEventListener('click', (e) => {
    const email = $('[name=email]', v).value.trim();
    if (!email) return toast('Escriba su correo arriba y vuelva a tocar el enlace.', 'error');
    busy(e.target, async () => { await db.resetPassword(email); toast('Le enviamos un correo para cambiar la contraseña.'); });
  });
  $$('[data-demo]', v).forEach((b) => b.addEventListener('click', async () => { await db.demoLogin(b.dataset.demo); go(next); }));
  return v;
}

/* ------------------------------------------------- Contraseña nueva */
// Se llega aquí desde el correo de "Olvidé mi contraseña": Supabase ya abrió la sesión.
export async function NewPassword() {
  if (!db.userId()) { toast('Ese enlace ya no sirve. Pida uno nuevo desde «Entrar».', 'error'); go('/entrar'); return null; }
  const v = el(html`<div class="auth">
    <h1>Contraseña nueva</h1>
    <p class="lead">Escriba la contraseña que usará de ahora en adelante.</p>
    <form class="form" id="pw-form">
      ${field('Contraseña nueva', html`<input type="password" name="password" required minlength="6" autocomplete="new-password">`, 'Mínimo 6 caracteres')}
      ${field('Repítala', html`<input type="password" name="again" required minlength="6" autocomplete="new-password">`)}
      <button class="btn primary big wide">Guardar contraseña</button>
    </form>
  </div>`);
  $('#pw-form', v).addEventListener('submit', (e) => {
    e.preventDefault();
    const d = formData(e.target);
    if (d.password !== d.again) return toast('Las dos contraseñas no coinciden.', 'error');
    busy(e.submitter, async () => { await db.updatePassword(d.password); toast('Contraseña guardada'); go('/perfil'); });
  });
  return v;
}

/* ---------------------------------------------------- Cuestionario */
const Q = {
  housing: { casa: 'Casa', apartamento: 'Apartamento', finca: 'Finca o quinta' },
  tenure: { propia: 'Propia', alquilada_ok: 'Alquilada, con permiso para mascotas', alquilada: 'Alquilada, aún no he preguntado' },
  outdoor: { patio_cerrado: 'Patio o jardín cerrado', patio_abierto: 'Patio sin cerrar', sin_patio: 'Sin patio' },
  hours_alone: { '<4': 'Menos de 4 horas', '4-8': 'Entre 4 y 8 horas', '>8': 'Más de 8 horas' },
  experience: { primera: 'Sería mi primera mascota', he_tenido: 'He tenido mascotas antes', tengo: 'Tengo mascotas ahora' },
  kids: { no: 'No', menores_6: 'Sí, menores de 6 años', mayores_6: 'Sí, de 6 años o más' },
  other_pets_kind: { ninguna: 'No', perros: 'Perros', gatos: 'Gatos', ambos: 'Perros y gatos' },
  activity: { tranquila: 'Tranquilo: casa y paseos cortos', activa: 'Activo: una caminata al día', muy_activa: 'Muy activo: correr, montaña o playa' },
};
const QL = { housing: 'Vivienda', tenure: 'Tenencia', outdoor: 'Espacio exterior', hours_alone: 'Horas sola al día', activity: 'Ritmo de vida', experience: 'Experiencia', kids: 'Niños en casa', other_pets_kind: 'Otras mascotas', other_pets: 'Sobre sus otras mascotas', vet_plan: 'Atención veterinaria', if_moves: 'Si se muda o viaja', ref_name: 'Referencia', ref_phone: 'Teléfono de la referencia' };

export function formSummary(q) {
  if (!q) return html`<p class="muted">Sin cuestionario.</p>`;
  const val = (k) => Q[k] ? Q[k][q[k]] || q[k] : q[k];
  return html`<dl class="summary">
    ${Object.keys(QL).filter((k) => q[k]).map((k) => html`<div><dt>${QL[k]}</dt><dd>${val(k)}</dd></div>`)}
    <div><dt>Compromisos</dt><dd>${[q.household_agrees && 'Todos en casa están de acuerdo', q.commit_sterilize && 'Castrar si no lo está', q.commit_no_abandon && 'No abandonar ni regalar', q.commit_followup && 'Acepta seguimiento'].filter(Boolean).join('. ') || 'Ninguno marcado'}</dd></div>
  </dl>`;
}

export async function Questionnaire(_p, query) {
  if (!needLogin()) return null;
  const saved = await db.getForm();
  // Si todavía no lo ha llenado, se aprovechan las respuestas del test de match.
  const q = saved || localPrefs() || {};
  const v = el(html`
    ${pageHead('Cuestionario de adopción', 'Se llena una sola vez y acompaña cada solicitud que envíe. Solo lo ve la persona u organización a la que usted le escribe. No se piden ingresos.')}
    ${!saved && localPrefs() ? html`<p class="note tip">Ya llenamos lo que usted respondió en el test de match. Revíselo y complete el resto.</p>` : ''}
    <form class="form" id="q-form">
      <fieldset><legend>Su hogar</legend><div class="form-grid">
        ${field('Tipo de vivienda', html`<select name="housing" required>${options(Q.housing, q.housing, 'Elija')}</select>`)}
        ${field('La vivienda es', html`<select name="tenure" required>${options(Q.tenure, q.tenure, 'Elija')}</select>`)}
        ${field('Espacio exterior', html`<select name="outdoor" required>${options(Q.outdoor, q.outdoor, 'Elija')}</select>`)}
        ${field('¿Hay niños en casa?', html`<select name="kids" required>${options(Q.kids, q.kids, 'Elija')}</select>`)}
      </div></fieldset>
      <fieldset><legend>Su tiempo y experiencia</legend><div class="form-grid">
        ${field('Tiempo que pasaría sola al día', html`<select name="hours_alone" required>${options(Q.hours_alone, q.hours_alone, 'Elija')}</select>`)}
        ${field('Su ritmo de vida', html`<select name="activity" required>${options(Q.activity, q.activity, 'Elija')}</select>`)}
        ${field('Experiencia con mascotas', html`<select name="experience" required>${options(Q.experience, q.experience, 'Elija')}</select>`)}
        ${field('¿Tiene otras mascotas?', html`<select name="other_pets_kind" required>${options(Q.other_pets_kind, q.other_pets_kind, 'Elija')}</select>`)}
      </div>
        ${field('Cuéntenos de sus otras mascotas', html`<input name="other_pets" maxlength="200" value="${q.other_pets || ''}" placeholder="Cuáles son y cómo se llevan con otros animales">`, 'Opcional')}
      </fieldset>
      <fieldset><legend>Su plan</legend>
        ${field('¿Cómo cubriría alimento, vacunas y emergencias veterinarias?', html`<textarea name="vet_plan" rows="2" required maxlength="400">${q.vet_plan || ''}</textarea>`)}
        ${field('¿Qué pasaría con la mascota si se muda, viaja o cambia su situación?', html`<textarea name="if_moves" rows="2" required maxlength="400">${q.if_moves || ''}</textarea>`)}
        <div class="form-grid">
          ${field('Referencia personal', html`<input name="ref_name" maxlength="80" value="${q.ref_name || ''}">`, 'Opcional: alguien que pueda dar fe de usted')}
          ${field('Teléfono de la referencia', html`<input name="ref_phone" inputmode="tel" maxlength="15" value="${q.ref_phone || ''}">`, 'Opcional')}
        </div>
      </fieldset>
      <fieldset><legend>Compromisos</legend><div class="checks one">
        ${check('household_agrees', 'Todas las personas de mi casa están de acuerdo con adoptar.', q.household_agrees, true)}
        ${check('commit_sterilize', 'Me comprometo a castrarla si todavía no lo está.', q.commit_sterilize, true)}
        ${check('commit_no_abandon', 'No la abandonaré ni la regalaré. Si no puedo seguir, avisaré a quien me la entregó.', q.commit_no_abandon, true)}
        ${check('commit_followup', 'Acepto una visita o mensajes de seguimiento después de la adopción.', q.commit_followup)}
      </div></fieldset>
      <div class="row end"><button class="btn primary big">Guardar cuestionario</button></div>
    </form>`);
  $('#q-form', v).addEventListener('submit', (e) => {
    e.preventDefault();
    busy(e.submitter, async () => { const data = formData(e.target); await db.saveForm(data); setForm(data); toast('Cuestionario guardado'); go(query.next || '/perfil'); });
  });
  return v;
}

/* ------------------------------------------------------- Solicitudes */
const statusBadge = (s) => html`<span class="badge ${{ pendiente: 'warn', aceptada: 'ok', completada: 'ok', rechazada: 'mute', retirada: 'mute' }[s]}">${L.appStatus[s]}</span>`;

function appCard(a, side) {
  const other = side === 'sent' ? a.owner : a.adopter;
  const chat = ['aceptada', 'completada'].includes(a.status);
  // Para quien publica: compatibilidad estimada entre el cuestionario y la mascota.
  const c = side === 'received' && a.pet ? compat(a.pet, a.questionnaire) : null;
  return html`<article class="app-card" data-app="${a.id}">
    <a class="app-pet" href="#/mascota/${a.pet_id}"><img src="${a.pet?.photos?.[0] || ''}" alt=""></a>
    <div class="app-main">
      <div class="title-row"><h3>${a.pet?.name || 'Publicación eliminada'}</h3>${statusBadge(a.status)}${c ? matchPill(c) : ''}</div>
      <p class="muted small">${side === 'sent' ? 'Enviada a' : 'De'} <a class="link" href="#/u/${other?.id}">${other?.name || 'Usuario'}</a> ${verified(other)} ${timeAgo(a.created_at)}</p>
      ${a.message ? html`<blockquote>${a.message}</blockquote>` : ''}
      ${side === 'received' ? html`<details><summary>Ver cuestionario de adopción${c ? ' y compatibilidad' : ''}</summary>
        ${c ? html`<div class="app-compat"><p class="label">Compatibilidad estimada con ${a.pet.name}: ${c.score} %</p>${whyList(c.why)}</div>` : ''}
        ${formSummary(a.questionnaire)}</details>` : ''}
      ${side === 'sent' && a.status === 'pendiente' ? html`<p class="hint">Quien publica está revisando su solicitud. La respuesta aparecerá aquí.</p>` : ''}
      ${side === 'sent' && a.status === 'aceptada' ? html`<p class="note ok">¡Hay match! Ya pueden conversar y coordinar una visita.</p>` : ''}
      <div class="row">
        ${chat ? html`<a class="btn primary sm" href="#/chat/${a.id}">${icon('chat')}Abrir chat</a>` : ''}
        ${side === 'received' && a.status === 'pendiente' ? html`<button class="btn primary sm" data-set="aceptada">Aceptar y abrir chat</button><button class="btn ghost sm" data-set="rechazada">No aceptar</button>` : ''}
        ${side === 'received' && a.status === 'aceptada' ? html`<button class="btn sun sm" data-set="completada">${icon('check')}Marcar adopción completada</button><button class="btn ghost sm" data-set="rechazada">Cancelar proceso</button>` : ''}
        ${side === 'sent' && ['pendiente', 'aceptada'].includes(a.status) ? html`<button class="btn ghost sm" data-set="retirada">Retirar solicitud</button>` : ''}
        ${a.status === 'completada' ? html`<button class="btn sun sm" data-update="${a.pet_id}" data-name="${a.pet?.name || ''}">${icon('camera')}Contar cómo le va</button>` : ''}
      </div>
    </div>
  </article>`;
}

const CONFIRM = {
  aceptada: ['¿Aceptar esta solicitud?', 'Se abrirá un chat privado con la persona y la mascota pasará a "En proceso". Todavía puede cancelar si la visita no sale bien.', 'Aceptar'],
  rechazada: ['¿No continuar con esta solicitud?', 'La persona verá que su solicitud no fue aceptada.', 'No continuar'],
  completada: ['¿Confirmar la adopción?', 'La mascota se marcará como adoptada y saldrá del catálogo.', 'Confirmar adopción'],
  retirada: ['¿Retirar su solicitud?', 'Quien publica dejará de verla como activa.', 'Retirar'],
};

function updateDialog(petId, name) {
  const d = dialog(html`<h2>¿Cómo le va a ${name || 'su mascota'}?</h2>
    <p>Una foto y un par de líneas animan a otras familias a adoptar. Se publica en "Finales felices".</p>
    <form><div id="up-photo"></div>
      <label class="field"><span class="label">Cuéntenos</span><textarea name="body" rows="3" required maxlength="600"></textarea></label>
      <div class="row end"><button class="btn ghost" type="button" data-close>Cancelar</button><button class="btn primary">Publicar</button></div></form>`);
  const ph = photoPicker($('#up-photo', d), { max: 1, label: 'Agregar una foto' });
  $('form', d).addEventListener('submit', (e) => {
    e.preventDefault();
    if (ph.busy()) return;
    busy(e.submitter, async () => { await db.addUpdate(petId, formData(e.target).body, ph.get()[0] || null); d.close(''); toast('Publicado en Finales felices'); });
  });
}

export async function Applications(_p, query) {
  if (!needLogin()) return null;
  const { sent, received } = await db.myApplications();
  const tab = query.tab || (received.some((a) => a.status === 'pendiente') || !sent.length && received.length ? 'recibidas' : 'enviadas');
  const list = tab === 'recibidas' ? received : sent;
  const pend = received.filter((a) => a.status === 'pendiente').length;
  const v = el(html`
    ${pageHead('Solicitudes', '')}
    <div class="tabs" role="tablist">
      <a role="tab" aria-selected="${tab === 'enviadas'}" class="${tab === 'enviadas' ? 'on' : ''}" href="#/solicitudes?tab=enviadas">Enviadas <span class="n">${sent.length}</span></a>
      <a role="tab" aria-selected="${tab === 'recibidas'}" class="${tab === 'recibidas' ? 'on' : ''}" href="#/solicitudes?tab=recibidas">Recibidas <span class="n ${pend ? 'hot' : ''}">${pend || received.length}</span></a>
    </div>
    ${list.length ? html`<div class="app-list">${list.map((a) => appCard(a, tab === 'recibidas' ? 'received' : 'sent'))}</div>`
      : tab === 'enviadas'
        ? empty('Aún no ha enviado solicitudes', 'Cuando una mascota le robe el corazón, toque "Quiero adoptar" en su perfil.', html`<a class="btn primary" href="#/adoptar">Ver mascotas</a>`)
        : empty('Aún no recibe solicitudes', 'Aparecerán aquí cuando alguien quiera adoptar una mascota que usted publicó.', html`<a class="btn primary" href="#/publicar">Dar en adopción</a>`)}`);
  $$('[data-set]', v).forEach((b) => b.addEventListener('click', async () => {
    const st = b.dataset.set; const id = b.closest('[data-app]').dataset.app;
    if (!await confirmDialog(...CONFIRM[st], st === 'rechazada' || st === 'retirada')) return;
    busy(b, async () => { await db.setApplicationStatus(id, st); toast({ aceptada: '¡Match! Ya pueden conversar.', rechazada: 'Solicitud no aceptada', completada: 'Adopción completada. ¡Gracias!', retirada: 'Solicitud retirada' }[st]); go(st === 'aceptada' ? '/chat/' + id : '/solicitudes?tab=' + tab); });
  }));
  $$('[data-update]', v).forEach((b) => b.addEventListener('click', () => updateDialog(b.dataset.update, b.dataset.name)));
  return v;
}

/* ------------------------------------------------------------------ Chat */
export async function Chat([id]) {
  if (!needLogin()) return null;
  const a = await db.getApplication(id);
  if (!a) return el(empty('No se encontró esta conversación', '', html`<a class="btn primary" href="#/solicitudes">Ir a solicitudes</a>`));
  const me = db.userId();
  const other = a.adopter_id === me ? a.owner : a.adopter;
  const open = ['aceptada', 'completada'].includes(a.status);
  const msgs = await db.listMessages(id);
  const bubble = (m) => html`<div class="msg ${m.sender_id === me ? 'me' : ''}" data-id="${m.id}"><p>${m.body}</p><time>${fmtTime(m.created_at)}</time></div>`;
  const v = el(html`
    <header class="chat-head">
      <a class="back" href="#/solicitudes" aria-label="Volver a solicitudes">${icon('back')}</a>
      <img src="${a.pet?.photos?.[0] || ''}" alt="">
      <div><b>${other?.name || 'Usuario'}</b> ${verified(other)}<small>Sobre <a class="link" href="#/mascota/${a.pet_id}">${a.pet?.name || 'la mascota'}</a></small></div>
    </header>
    <p class="note tip">Para la primera visita, reúnanse en un lugar público o vayan acompañados. Adoptar no cuesta dinero.</p>
    <div class="chat-log" id="log" aria-live="polite">${msgs.length ? msgs.map(bubble) : html`<p class="muted center" id="none">Todavía no hay mensajes. Salude y propongan una fecha para conocerse.</p>`}</div>
    ${open ? html`<form class="chat-form" id="chat-form"><input name="body" maxlength="2000" autocomplete="off" placeholder="Escriba un mensaje" aria-label="Mensaje" required><button class="btn primary" aria-label="Enviar">${icon('send')}</button></form>`
      : html`<p class="note">Esta conversación está cerrada porque la solicitud ya no está activa.</p>`}`, 'view chat');
  const log = $('#log', v);
  const add = (m) => { if ($(`[data-id="${m.id}"]`, log)) return; $('#none', log)?.remove(); log.insertAdjacentHTML('beforeend', bubble(m).__raw); log.scrollTop = log.scrollHeight; };
  $('#chat-form', v)?.addEventListener('submit', (e) => {
    e.preventDefault(); const input = e.target.elements.body; const body = input.value.trim(); if (!body) return;
    input.value = '';
    busy(null, async () => { try { add(await db.sendMessage(id, body)); } catch (err) { input.value = body; throw err; } });
  });
  const off = db.subscribeMessages(id, add);
  v.onMount = () => { log.scrollTop = log.scrollHeight; };
  v.onUnmount = off;
  return v;
}

/* ---------------------------------------------------------------- Perfil */
export async function Profile() {
  if (!needLogin()) return null;
  const me = state.profile || await db.getProfile(db.userId());
  const [pets, lost, form] = await Promise.all([db.listPets({ owner_id: me.id, anyStatus: true }), db.listLost({ user_id: me.id, all: true }), db.getForm()]);
  const v = el(html`
    <header class="profile-head">${avatar(me, 'xl')}
      <div><h1>${me.name}</h1><p>${verified(me)} <span class="chip">${me.account_type === 'organizacion' ? 'Organización de rescate' : 'Persona particular'}</span></p>
      <p><a class="link" href="#/u/${me.id}">Ver mi perfil público</a></p></div>
      <button class="btn ghost" id="logout">Cerrar sesión</button>
    </header>

    <div class="quick">
      <a class="door" href="#/solicitudes">${icon('chat')}<span><b>Solicitudes y chats</b><small>Enviadas y recibidas</small></span></a>
      <a class="door" href="#/cuestionario">${icon('check')}<span><b>Cuestionario de adopción</b><small>${form ? 'Completo. Puede actualizarlo.' : 'Pendiente: llénelo para poder solicitar'}</small></span></a>
      <a class="door" href="#/match">${icon('match')}<span><b>Test de match</b><small>${state.prefs ? 'Hecho. Puede cambiar sus respuestas.' : 'Ocho preguntas para ver su compatibilidad'}</small></span></a>
      <a class="door" href="#/favoritos">${icon('heart')}<span><b>Favoritos</b><small>${state.favs.length} ${state.favs.length === 1 ? 'guardada' : 'guardadas'}</small></span></a>
    </div>

    <section class="band"><div class="band-head"><h2>Mis mascotas en adopción</h2><a class="btn primary sm" href="#/publicar">${icon('plus')}Publicar</a></div>
      ${pets.length ? html`<div class="grid-pets">${pets.map((p) => petCard(p, state.favs))}</div>` : html`<p class="muted">No ha publicado mascotas.</p>`}</section>
    <section class="band"><div class="band-head"><h2>Mis avisos</h2><a class="btn alert sm" href="#/reportar">${icon('bell')}Publicar aviso</a></div>
      ${lost.length ? html`<div class="lost-row wrap">${lost.map((r) => lostCard(r))}</div>` : html`<p class="muted">No tiene avisos de mascotas perdidas o encontradas.</p>`}</section>

    <section class="band"><h2>Datos de mi perfil</h2>
      <form class="form" id="profile-form">
        <div id="avatar-pick"></div>
        <div class="form-grid">
          ${field('Nombre público', html`<input name="name" required minlength="2" maxlength="80" value="${me.name}">`)}
          ${field('Provincia', html`<select name="province">${provOptions(me.province, 'Sin indicar')}</select>`)}
          ${field('Cantón', html`<input name="canton" maxlength="60" value="${me.canton || ''}">`)}
        </div>
        ${field(me.account_type === 'organizacion' ? 'Sobre la organización' : 'Sobre usted', html`<textarea name="bio" rows="3" maxlength="600">${me.bio || ''}</textarea>`, 'Se muestra en su perfil público')}
        <div class="row end"><button class="btn primary">Guardar perfil</button></div>
      </form>
      ${me.account_type === 'organizacion' && !me.verified ? html`<p class="note"><b>Insignia de verificación.</b> Complete su perfil y publique sus animales; el equipo de Mascoticas revisa a las organizaciones antes de otorgarla.</p>` : ''}
    </section>
    ${isDemo ? html`<p class="center"><button class="link" id="reset">Reiniciar datos de demostración</button></p>` : ''}`);
  const av = photoPicker($('#avatar-pick', v), { max: 1, initial: me.avatar_url ? [me.avatar_url] : [], label: 'Foto de perfil' });
  $('#profile-form', v).addEventListener('submit', (e) => {
    e.preventDefault();
    busy(e.submitter, async () => { await db.saveProfile({ ...formData(e.target), avatar_url: av.get()[0] || '' }); await refreshSession(); toast('Perfil guardado'); go('/perfil'); });
  });
  $('#logout', v).addEventListener('click', async () => { await db.signOut(); toast('Sesión cerrada'); go('/'); });
  $('#reset', v)?.addEventListener('click', async () => { if (await confirmDialog('¿Reiniciar la demostración?', 'Se borrará lo que haya creado en este navegador.', 'Reiniciar', true)) { db.resetDemo(); go('/'); } });
  return v;
}
