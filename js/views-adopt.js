// Adopción: catálogo, descubrir, perfil de mascota, publicar, favoritos, perfil público.
import { db } from './db.js';
import { html, el, $, $$, L, toast, dialog, confirmDialog, busy, formData, options, provOptions, waLink, pageUrl, share, timeAgo } from './util.js';
import { icon, petCard, petTags, verified, avatar, empty, pageHead, field, check } from './ui.js';
import { mountDeck } from './deck.js';
import { photoPicker } from './photos.js';
import { state, go, needLogin } from './state.js';
import { likePet } from './views-home.js';

const FKEYS = { especie: 'species', tamano: 'size', edad: 'age_group', sexo: 'sex', provincia: 'province', q: 'q' };

export async function Adopt(_p, query) {
  const f = {};
  for (const [k, col] of Object.entries(FKEYS)) if (query[k]) f[col] = query[k];
  const mode = query.modo === 'descubrir' ? 'descubrir' : 'catalogo';
  const pets = await db.listPets(f);
  const active = Object.keys(f).length;
  const link = (m) => '#/adoptar?' + new URLSearchParams({ ...query, modo: m });
  const v = el(html`
    ${pageHead('Adoptar', 'Perros y gatos que buscan hogar en Costa Rica.', html`
      <div class="seg" role="tablist" aria-label="Forma de ver">
        <a role="tab" aria-selected="${mode === 'catalogo'}" class="${mode === 'catalogo' ? 'on' : ''}" href="${link('catalogo')}">${icon('grid')}Catálogo</a>
        <a role="tab" aria-selected="${mode === 'descubrir'}" class="${mode === 'descubrir' ? 'on' : ''}" href="${link('descubrir')}">${icon('cards')}Descubrir</a>
      </div>`)}
    <form class="filters" id="filters" role="search">
      <label class="search">${icon('search')}<input type="search" name="q" value="${query.q || ''}" placeholder="Buscar por nombre, raza o cantón" aria-label="Buscar"></label>
      <div class="fscroll"><select name="especie" aria-label="Especie">${options(L.species, query.especie, 'Perros y gatos')}</select>
      <select name="provincia" aria-label="Provincia">${provOptions(query.provincia, 'Todo el país')}</select>
      <select name="tamano" aria-label="Tamaño">${options(L.size, query.tamano, 'Cualquier tamaño')}</select>
      <select name="edad" aria-label="Edad">${options(L.age, query.edad, 'Cualquier edad')}</select>
      <select name="sexo" aria-label="Sexo">${options({ macho: 'Macho', hembra: 'Hembra' }, query.sexo, 'Macho o hembra')}</select></div>
      ${active ? html`<a class="link" href="#/adoptar?modo=${mode}">Quitar filtros</a>` : ''}
    </form>
    <p class="count" aria-live="polite">${pets.length === 0 ? '' : pets.length === 1 ? '1 mascota' : `${pets.length} mascotas`}</p>
    ${!pets.length
      ? empty(active ? 'Ninguna mascota coincide con esos filtros' : 'Todavía no hay mascotas publicadas', active ? 'Pruebe ampliar la búsqueda a todo el país o quitar algún filtro.' : 'Sea la primera persona en publicar una mascota en adopción.', active ? html`<a class="btn primary" href="#/adoptar?modo=${mode}">Quitar filtros</a>` : html`<a class="btn primary" href="#/publicar">Dar en adopción</a>`)
      : mode === 'catalogo'
        ? html`<div class="grid-pets">${pets.map((p) => petCard(p, state.favs))}</div>`
        : html`<div class="discover"><div id="deck" class="deck"></div><p class="deck-hint">Deslice a la derecha para guardar, a la izquierda para pasar. Toque la tarjeta para ver el perfil.</p></div>`}
  `);
  v.classList.add('mode-' + mode);
  const form = $('#filters', v);
  const apply = () => {
    const d = formData(form); const p = new URLSearchParams();
    for (const k of Object.keys(FKEYS)) if (d[k]) p.set(k, d[k]);
    if (mode === 'descubrir') p.set('modo', mode);
    go('/adoptar' + (p.toString() ? '?' + p : ''));
  };
  form.addEventListener('change', apply);
  form.addEventListener('submit', (e) => { e.preventDefault(); apply(); });
  if (mode === 'descubrir' && pets.length) v.onMount = () => mountDeck($('#deck', v), pets.filter((p) => p.status === 'disponible' && p.owner_id !== db.userId()), { onLike: likePet });
  return v;
}

export function reportDialog(type, id) {
  if (!needLogin()) return;
  const d = dialog(html`<h2>Reportar esta publicación</h2>
    <p>Cuéntenos qué vio. Los reportes son confidenciales y los revisa el equipo de Mascoticas.</p>
    <form><label class="field"><span class="label">Motivo</span>
      <select name="kind" required><option value="">Elija un motivo</option><option>Parece una venta de animales</option><option>Información falsa o engañosa</option><option>Sospecha de maltrato</option><option>Contenido ofensivo o spam</option><option>Otro</option></select></label>
      <label class="field"><span class="label">Detalles (opcional)</span><textarea name="more" rows="3" maxlength="800"></textarea></label>
      <div class="row end"><button class="btn ghost" type="button" data-close>Cancelar</button><button class="btn danger">Enviar reporte</button></div>
    </form>`);
  $('form', d).addEventListener('submit', (e) => {
    e.preventDefault(); const f = formData(e.target);
    busy(e.submitter, async () => { await db.flag(type, id, [f.kind, f.more].filter(Boolean).join(': ')); d.close(''); toast('Reporte enviado. Gracias por cuidar la comunidad.'); });
  });
}

async function startApply(pet) {
  if (!needLogin('/mascota/' + pet.id)) return;
  const form = await db.getForm();
  if (!form) {
    toast('Antes de solicitar, llene su cuestionario de adopción. Es una sola vez.');
    return go('/cuestionario?next=' + encodeURIComponent('/mascota/' + pet.id));
  }
  const d = dialog(html`<h2>Solicitar la adopción de ${pet.name}</h2>
    <p>${pet.owner?.name || 'Quien la publica'} recibirá este mensaje junto con su cuestionario de adopción y decidirá si continúa el proceso.</p>
    <form><label class="field"><span class="label">Su mensaje</span>
      <textarea name="message" rows="5" maxlength="1500" required placeholder="Cuente por qué quiere adoptar a ${pet.name} y cómo sería su vida con usted."></textarea></label>
      <p class="hint"><a class="link" href="#/cuestionario" data-close>Revisar mi cuestionario</a></p>
      <div class="row end"><button class="btn ghost" type="button" data-close>Cancelar</button><button class="btn primary">Enviar solicitud</button></div>
    </form>`);
  $('form', d).addEventListener('submit', (e) => {
    e.preventDefault();
    busy(e.submitter, async () => { await db.apply(pet.id, formData(e.target).message); d.close(''); toast('Solicitud enviada'); go('/solicitudes'); });
  });
}

const yesNo = (v, label) => html`<li class="${v ? 'yes' : 'no'}">${icon(v ? 'check' : 'x')}${label}</li>`;

export async function PetDetail([id]) {
  const p = await db.getPet(id);
  if (!p) return el(empty('Esta publicación ya no existe', 'Puede que la mascota ya tenga hogar.', html`<a class="btn primary" href="#/adoptar">Ver otras mascotas</a>`));
  const mine = p.owner_id === db.userId();
  const myApp = mine ? null : await db.myApplicationFor(p.id);
  const fav = state.favs.includes(p.id);
  const url = pageUrl('/mascota/' + p.id);
  const shareText = `${p.name} busca hogar en ${p.province}. Conozca su historia en Mascoticas: ${url}`;
  const v = el(html`
    <a class="back" href="#/adoptar">${icon('back')}Volver al catálogo</a>
    <div class="detail">
      <div class="gallery">
        <img id="main-photo" class="main" src="${p.photos?.[0] || ''}" alt="Foto de ${p.name}">
        ${p.photos?.length > 1 ? html`<div class="thumbs">${p.photos.map((u, i) => html`<button type="button" data-photo="${u}" class="${i === 0 ? 'on' : ''}" aria-label="Ver foto ${i + 1}"><img src="${u}" alt=""></button>`)}</div>` : ''}
      </div>
      <div class="detail-info">
        <div class="title-row"><h1><span class="tag-ring"></span>${p.name}</h1>${p.status !== 'disponible' ? html`<span class="badge ${p.status === 'adoptado' ? 'ok' : 'warn'}">${L.petStatus[p.status]}</span>` : ''}</div>
        <p class="where">${icon('pin')}${p.canton ? p.canton + ', ' : ''}${p.province}</p>
        <p class="muted small">Publicada ${timeAgo(p.created_at)}</p>
        <div class="chips">${p.breed ? html`<span class="chip">${p.breed}</span>` : ''}${petTags(p)}</div>
        <p class="desc">${p.description}</p>
        <ul class="facts">
          ${yesNo(p.vaccinated, 'Vacunas al día')}${yesNo(p.sterilized, 'Castración hecha')}${yesNo(p.dewormed, 'Desparasitación')}
          ${yesNo(p.good_with_kids, 'Convive con niños')}${yesNo(p.good_with_dogs, 'Convive con perros')}${yesNo(p.good_with_cats, 'Convive con gatos')}
        </ul>
        ${p.special_needs ? html`<p class="note"><b>Cuidados especiales:</b> ${p.special_needs}</p>` : ''}

        <a class="owner" href="#/u/${p.owner_id}">${avatar(p.owner)}<span><b>${p.owner?.name || 'Usuario'}</b> ${verified(p.owner)}<small>${p.owner?.account_type === 'organizacion' ? 'Organización de rescate' : 'Persona particular'}</small></span></a>

        ${mine ? html`<div class="owner-tools">
            <p class="note">Esta es su publicación.</p>
            <label class="field"><span class="label">Estado</span><select id="status">${options(L.petStatus, p.status)}</select></label>
            <div class="row"><a class="btn primary" href="#/solicitudes?tab=recibidas">Ver solicitudes</a><a class="btn ghost" href="#/publicar/${p.id}">${icon('edit')}Editar</a><button class="btn ghost danger-text" id="del">Eliminar</button></div>
          </div>`
        : p.status === 'adoptado' ? html`<p class="note ok">${p.name} ya encontró hogar.</p>`
        : myApp ? html`<div class="note"><b>Ya envió una solicitud.</b> Estado: ${L.appStatus[myApp.status]}. <a class="link" href="#/solicitudes">Ver mis solicitudes</a></div>`
        : html`<button class="btn primary big" id="apply">Quiero adoptar a ${p.name}</button>`}

        <div class="row actions">
          ${mine ? '' : html`<button class="btn ghost fav-btn ${fav ? 'on' : ''}" data-fav="${p.id}" aria-pressed="${fav}">${icon('heart')}<span>${fav ? 'En favoritos' : 'Guardar'}</span></button>`}
          <a class="btn ghost" href="${waLink('', shareText)}" target="_blank" rel="noopener">${icon('share')}WhatsApp</a>
          <button class="btn ghost" id="share">Copiar enlace</button>
          ${mine ? '' : html`<button class="btn ghost danger-text" id="report">${icon('flag')}Reportar</button>`}
        </div>
        ${mine ? '' : html`<p class="hint">Adoptar aquí no tiene costo. Si alguien le pide dinero por el animal, repórtelo.</p>`}
      </div>
    </div>`);
  $$('[data-photo]', v).forEach((b) => b.addEventListener('click', () => { $('#main-photo', v).src = b.dataset.photo; $$('[data-photo]', v).forEach((x) => x.classList.toggle('on', x === b)); }));
  $('#apply', v)?.addEventListener('click', () => startApply(p));
  $('#share', v).addEventListener('click', () => share(p.name + ' busca hogar', shareText, url));
  $('#report', v)?.addEventListener('click', () => reportDialog('pet', p.id));
  $('#status', v)?.addEventListener('change', (e) => busy(null, async () => { await db.savePet({ status: e.target.value }, p.id); toast('Estado actualizado: ' + L.petStatus[e.target.value]); }));
  $('#del', v)?.addEventListener('click', async (e) => {
    if (!await confirmDialog('¿Eliminar la publicación de ' + p.name + '?', 'Se borrarán también sus solicitudes. Esta acción no se puede deshacer.', 'Eliminar', true)) return;
    busy(e.target, async () => { await db.deletePet(p.id); toast('Publicación eliminada'); go('/perfil'); });
  });
  return v;
}

export async function Publish([id]) {
  if (!needLogin()) return null;
  const p = id ? await db.getPet(id) : null;
  if (id && (!p || p.owner_id !== db.userId())) return el(empty('No se encontró la publicación', 'Solo puede editar sus propias publicaciones.', html`<a class="btn primary" href="#/perfil">Ir a mi cuenta</a>`));
  const d = p || { species: 'perro', sex: 'hembra', size: 'mediano', age_group: 'adulto', province: state.profile?.province || '', canton: state.profile?.canton || '' };
  const v = el(html`
    ${pageHead(p ? 'Editar a ' + p.name : 'Dar en adopción', p ? '' : 'Un buen perfil encuentra hogar más rápido. Sea honesto: eso evita devoluciones.')}
    <form class="form" id="pet-form">
      <fieldset><legend>Fotos</legend>
        <div id="photos"></div>
        <p class="hint">Hasta 4. La primera es la portada: luz natural y que se le vean los ojos.</p>
      </fieldset>
      <fieldset><legend>Sobre la mascota</legend>
        <div class="form-grid">
          ${field('Nombre', html`<input name="name" required maxlength="60" value="${d.name || ''}">`)}
          ${field('Especie', html`<select name="species" required>${options(L.species, d.species)}</select>`)}
          ${field('Sexo', html`<select name="sex" required>${options(L.sex, d.sex)}</select>`)}
          ${field('Tamaño de adulto', html`<select name="size" required>${options(L.size, d.size)}</select>`)}
          ${field('Edad', html`<select name="age_group" required>${options({ cachorro: 'Cachorro (menos de 1 año)', joven: 'Joven (1 a 3 años)', adulto: 'Adulto (3 a 8 años)', senior: 'Mayor (más de 8 años)' }, d.age_group)}</select>`)}
          ${field('Raza o tipo', html`<input name="breed" maxlength="60" value="${d.breed || ''}" placeholder="Zaguate, cruce de labrador…">`, 'Opcional')}
        </div>
        ${field('Su historia y su carácter', html`<textarea name="description" rows="6" required maxlength="2000" placeholder="¿Cómo llegó a usted? ¿Cómo es un día normal con ella? ¿Qué tipo de hogar necesita?">${d.description || ''}</textarea>`)}
      </fieldset>
      <fieldset><legend>Salud y convivencia</legend>
        <div class="checks">
          ${check('vaccinated', 'Vacunas al día', d.vaccinated)}${check('sterilized', 'Castración hecha', d.sterilized)}${check('dewormed', 'Desparasitación', d.dewormed)}
          ${check('good_with_kids', 'Convive con niños', d.good_with_kids)}${check('good_with_dogs', 'Convive con perros', d.good_with_dogs)}${check('good_with_cats', 'Convive con gatos', d.good_with_cats)}
        </div>
        ${field('Cuidados especiales', html`<input name="special_needs" maxlength="300" value="${d.special_needs || ''}" placeholder="Medicación, dieta, miedo a la pólvora…">`, 'Opcional')}
      </fieldset>
      <fieldset><legend>Dónde está</legend>
        <div class="form-grid">
          ${field('Provincia', html`<select name="province" required>${provOptions(d.province, 'Elija una provincia')}</select>`)}
          ${field('Cantón', html`<input name="canton" maxlength="60" value="${d.canton || ''}">`, 'Opcional')}
        </div>
      </fieldset>
      ${p ? '' : check('rules', html`Confirmo que es una adopción y no una venta, y que la información es verdadera. Acepto las <a class="link" href="#/normas" target="_blank">normas de la comunidad</a>.`, false, true)}
      <div class="row end"><a class="btn ghost" href="${p ? '#/mascota/' + p.id : '#/'}">Cancelar</a><button class="btn primary big">${p ? 'Guardar cambios' : 'Publicar'}</button></div>
    </form>`);
  const photos = photoPicker($('#photos', v), { max: 4, initial: p?.photos || [] });
  $('#pet-form', v).addEventListener('submit', (e) => {
    e.preventDefault();
    if (photos.busy()) return toast('Espere a que terminen de subir las fotos.', 'error');
    if (!photos.get().length) return toast('Agregue al menos una foto.', 'error');
    const data = { ...formData(e.target), photos: photos.get() };
    delete data.rules;
    busy(e.submitter, async () => { const pid = await db.savePet(data, p?.id); toast(p ? 'Cambios guardados' : 'Publicada'); go('/mascota/' + pid); });
  });
  return v;
}

export async function Favorites() {
  const pets = await db.getPetsByIds(state.favs);
  return el(html`
    ${pageHead('Favoritos', db.userId() ? '' : 'Están guardados en este dispositivo. Entre a su cuenta para verlos en cualquier lugar.')}
    ${pets.length ? html`<div class="grid-pets">${pets.map((p) => petCard(p, state.favs))}</div>`
      : empty('Todavía no tiene favoritos', 'Toque el corazón de una mascota, o deslícela a la derecha, para guardarla aquí.', html`<a class="btn primary" href="#/adoptar?modo=descubrir">Descubrir mascotas</a>`)}`);
}

export async function PublicProfile([id]) {
  const u = await db.getProfile(id);
  if (!u) return el(empty('No se encontró este perfil', '', html`<a class="btn primary" href="#/">Ir al inicio</a>`));
  const pets = await db.listPets({ owner_id: id, anyStatus: true });
  const open = pets.filter((p) => p.status !== 'adoptado'); const adopted = pets.length - open.length;
  const v = el(html`
    <header class="profile-head">${avatar(u, 'xl')}
      <div><h1>${u.name}</h1>
      <p>${verified(u)} <span class="chip">${u.account_type === 'organizacion' ? 'Organización de rescate' : 'Persona particular'}</span>${u.province ? html` <span class="chip">${u.province}</span>` : ''}</p>
      ${u.bio ? html`<p class="lead">${u.bio}</p>` : ''}
      <p class="muted small">En Mascoticas desde ${new Date(u.created_at).toLocaleDateString('es-CR', { month: 'long', year: 'numeric' })}${adopted ? `. ${adopted} ${adopted === 1 ? 'adopción completada' : 'adopciones completadas'}.` : '.'}</p></div>
      ${id !== db.userId() ? html`<button class="btn ghost danger-text" id="report">${icon('flag')}Reportar</button>` : html`<a class="btn ghost" href="#/perfil">Editar mi perfil</a>`}
    </header>
    <h2>En adopción</h2>
    ${open.length ? html`<div class="grid-pets">${open.map((p) => petCard(p, state.favs))}</div>` : html`<p class="muted">No tiene mascotas en adopción en este momento.</p>`}`);
  $('#report', v)?.addEventListener('click', () => reportDialog('profile', id));
  return v;
}
