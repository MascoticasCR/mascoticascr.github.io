// Mascotas perdidas y encontradas: lista con mapa, avisos cerca de mí, detalle con
// coincidencias («¿Será esta?») y formulario para publicar un aviso.
import { db } from './db.js';
import { html, el, $, $$, L, toast, busy, formData, options, provOptions, waLink, pageUrl, share, fmtDate, timeAgo, today, loadScript, loadCSS, confirmDialog, dialog, thumbOf } from './util.js';
import { icon, lostCard, lostTitle, fmtKm, empty, pageHead, field, check } from './ui.js';
import { photoPicker } from './photos.js';
import { lookalikes, km, hasPoint } from './match.js';
import { makePoster } from './share-img.js';
import { state, go, needLogin } from './state.js';
import { reportDialog } from './views-adopt.js';

const CR = [9.75, -84.1];
async function leaflet() { loadCSS('vendor/leaflet/leaflet.css'); await loadScript('vendor/leaflet/leaflet.js'); return window.L; }
function baseMap(Lf, node, center = CR, zoom = 8) {
  const m = Lf.map(node, { scrollWheelZoom: false }).setView(center, zoom);
  Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
  return m;
}
const pin = (Lf, kind) => Lf.divIcon({ className: 'map-pin ' + kind, html: '<span></span>', iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] });

/* ------------------------------------------------------- Coincidencias */
function whenText(r, m) {
  const n = Math.abs(m.days);
  const d = n === 1 ? '1 día' : `${n} días`;
  if (r.kind === 'perdida') return n === 0 ? 'Encontrada el mismo día' : m.days > 0 ? `Encontrada ${d} después` : `Encontrada ${d} antes`;
  return n === 0 ? 'Se perdió el mismo día' : m.days > 0 ? `Se perdió ${d} antes` : `Se perdió ${d} después`;
}
// Tarjeta que pone lado a lado el aviso actual y el que se le parece.
function pairCard(r, o, m, inDialog = false) {
  const facts = [
    m.dist != null ? `A ${fmtKm(m.dist)}` : m.sameCanton ? 'Mismo cantón' : 'Misma provincia',
    whenText(r, m), m.sameSize && 'Mismo tamaño', m.colorHit && 'Color parecido',
  ].filter(Boolean);
  return html`<a class="pair" href="#/perdidas/${o.id}" ${inDialog ? html`data-close` : ''}>
    <span class="pair-photos"><img src="${thumbOf(r.photo)}" data-full="${r.photo || ''}" alt=""><img src="${thumbOf(o.photo)}" data-full="${o.photo || ''}" alt=""><span class="pair-q" aria-hidden="true">?</span></span>
    <span class="pair-body">
      <span class="row tight"><span class="badge ${o.kind === 'perdida' ? 'alert' : 'info'}">${o.kind === 'perdida' ? 'Se busca' : 'Encontrada'}</span>${m.strong ? html`<span class="badge sun">Muy parecida</span>` : ''}</span>
      <b class="pair-name">${lostTitle(o)}</b>
      <span class="pair-facts">${facts.map((t) => html`<span>${t}</span>`)}</span>
    </span>
  </a>`;
}

/* ------------------------------------------------------------------ Lista */
export async function LostList(_p, query) {
  const f = { kind: query.tipo || '', species: query.especie || '', province: query.provincia || '', all: query.todas === '1' };
  const filtered = !!(f.kind || f.species || f.province);
  // Para contar coincidencias se compara contra todos los avisos activos, no solo los filtrados.
  const [list, pool] = await Promise.all([db.listLost(f), filtered || f.all ? db.listLost({}) : null]);
  const actives = pool || list;
  const similar = new Map(list.map((r) => [r.id, r.status === 'activa' ? lookalikes(r, actives).length : 0]));
  const card = (r, dist = null) => lostCard(r, { similar: similar.get(r.id), dist });
  const v = el(html`
    ${pageHead('Perdidas y encontradas', 'Avisos de la comunidad en todo el país. Cada aviso nuevo se cruza solo con los demás para encontrar coincidencias.', html`<a class="btn alert" href="#/reportar">${icon('bell')}Publicar un aviso</a>`)}
    <form class="filters" id="filters">
      <div class="fscroll"><select name="tipo" aria-label="Tipo de aviso">${options({ perdida: 'Perdidas', encontrada: 'Encontradas' }, query.tipo, 'Perdidas y encontradas')}</select>
      <select name="especie" aria-label="Especie">${options(L.species, query.especie, 'Todas las especies')}</select>
      <select name="provincia" aria-label="Provincia">${provOptions(query.provincia, 'Todo el país')}</select></div>
      ${list.length ? html`<button type="button" class="btn ghost sm" id="near">${icon('pin')}Cerca de mí</button>` : ''}
      <label class="check inline"><input type="checkbox" name="todas" ${f.all ? 'checked' : ''}><span>Incluir las que ya volvieron a casa</span></label>
      <div class="seg only-mobile" role="tablist" aria-label="Forma de ver"><button type="button" role="tab" data-view="lista" class="on">${icon('list')}Lista</button><button type="button" role="tab" data-view="mapa">${icon('map')}Mapa</button></div>
    </form>
    ${!list.length ? empty(filtered ? 'No hay avisos con esos filtros' : 'No hay avisos activos', 'Ojalá siga así. Si perdió o encontró una mascota, publique el aviso de una vez.', html`<a class="btn alert" href="#/reportar">Publicar un aviso</a>`)
      : html`<div class="lost-layout view-lista" id="layout">
          <div class="lost-list" id="lost-list">${list.map((r) => card(r))}</div>
          <div class="lost-map"><div id="map" class="map" role="application" aria-label="Mapa de avisos"></div></div>
        </div>`}`);
  const form = $('#filters', v);
  form.addEventListener('change', () => {
    const d = formData(form); const p = new URLSearchParams();
    for (const k of ['tipo', 'especie', 'provincia']) if (d[k]) p.set(k, d[k]);
    if (d.todas) p.set('todas', '1');
    go('/perdidas' + (p.toString() ? '?' + p : ''));
  });
  let map, meDot;
  $$('[data-view]', v).forEach((b) => b.addEventListener('click', () => {
    $$('[data-view]', v).forEach((x) => x.classList.toggle('on', x === b));
    const lay = $('#layout', v); if (!lay) return;
    lay.className = 'lost-layout view-' + b.dataset.view;
    map?.invalidateSize();
  }));
  // «Cerca de mí»: ordena por distancia en este navegador; la ubicación no se guarda.
  $('#near', v)?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    if (!navigator.geolocation) return toast('Este dispositivo no comparte su ubicación.', 'error');
    btn.disabled = true;
    navigator.geolocation.getCurrentPosition((g) => {
      btn.disabled = false; btn.classList.add('on');
      const me = { lat: g.coords.latitude, lng: g.coords.longitude };
      const sorted = list.map((r) => ({ r, d: hasPoint(r) ? km(me, r) : null })).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9));
      const near = sorted.filter((x) => x.d != null && x.d <= 3).length;
      $('#lost-list', v).innerHTML = html`<p class="near-note">${icon('pin')}<span>${near ? `${near === 1 ? 'Hay 1 aviso' : `Hay ${near} avisos`} a menos de 3 km de usted.` : 'No hay avisos a menos de 3 km de usted.'} Su ubicación no se guarda.</span></p>${sorted.map(({ r, d }) => card(r, d))}`.__raw;
      if (map && window.L) {
        meDot?.remove();
        meDot = window.L.circleMarker([me.lat, me.lng], { radius: 9, color: '#fff', weight: 3, fillColor: '#163E8C', fillOpacity: 1 }).addTo(map).bindTooltip('Usted está aquí');
        map.setView([me.lat, me.lng], 13);
      }
    }, () => { btn.disabled = false; toast('No se pudo obtener su ubicación. Revise el permiso del navegador.', 'error'); }, { timeout: 10000, maximumAge: 60000 });
  });
  if (list.length) v.onMount = async () => {
    try {
      const Lf = await leaflet();
      map = baseMap(Lf, $('#map', v));
      const pts = list.filter(hasPoint);
      pts.forEach((r) => Lf.marker([r.lat, r.lng], { icon: pin(Lf, r.status === 'resuelta' ? 'done' : r.kind), title: lostTitle(r) }).addTo(map)
        .bindPopup(`<b>${lostTitle(r).replace(/[<>&]/g, '')}</b><br>${L.kind[r.kind]}<br><a href="#/perdidas/${r.id}">Ver aviso</a>`));
      if (pts.length > 1) map.fitBounds(pts.map((r) => [r.lat, r.lng]), { padding: [40, 40], maxZoom: 13 });
      else if (pts.length === 1) map.setView([pts[0].lat, pts[0].lng], 13);
      v.onUnmount = () => map.remove();
    } catch { $('#map', v).textContent = 'No se pudo cargar el mapa.'; }
  };
  return v;
}

/* ---------------------------------------------------------------- Detalle */
export async function LostDetail([id], query) {
  const r = await db.getLost(id);
  if (!r) return el(empty('Este aviso ya no existe', '', html`<a class="btn primary" href="#/perdidas">Ver avisos</a>`));
  const mine = r.user_id === db.userId();
  const done = r.status === 'resuelta';
  const sims = done ? [] : lookalikes(r, await db.listLost({}));
  const fresh = query.nuevo === '1';
  if (fresh) try { history.replaceState(null, '', location.pathname + location.search + '#/perdidas/' + r.id); } catch { /* sin historial */ }
  const url = pageUrl('/perdidas/' + r.id);
  const text = r.kind === 'perdida'
    ? `Se busca: ${lostTitle(r)}, se perdió en ${r.zone} (${r.canton ? r.canton + ', ' : ''}${r.province}). Si la vio, avise: ${url}`
    : `Mascota encontrada en ${r.zone} (${r.canton ? r.canton + ', ' : ''}${r.province}). ¿La conoce? ${url}`;
  const simBlock = done ? ''
    : sims.length ? html`<section class="similar" aria-labelledby="sim-h">
        <h2 id="sim-h">${r.kind === 'perdida' ? '¿Será alguna de estas?' : '¿Será de alguna de estas familias?'}</h2>
        <p>${r.kind === 'perdida' ? 'Mascotas encontradas que se parecen: misma especie, cerca y en fechas que calzan.' : 'Avisos de mascotas perdidas que se parecen a esta.'}</p>
        <div class="pairs">${sims.map(({ r: o, m }) => pairCard(r, o, m))}</div>
      </section>`
    : mine ? html`<section class="similar none"><h2>Todavía no hay avisos parecidos</h2><p>Cada aviso nuevo se compara con el suyo automáticamente. Vuelva a revisar esta página: si aparece uno parecido, lo verá aquí.</p></section>` : '';
  const v = el(html`
    <a class="back" href="#/perdidas">${icon('back')}Volver a los avisos</a>
    <div class="detail">
      <div class="gallery"><img class="main" src="${r.photo || ''}" alt="Foto de ${lostTitle(r)}"></div>
      <div class="detail-info">
        <p><span class="badge ${done ? 'ok' : r.kind === 'perdida' ? 'alert' : 'info'} lg">${done ? 'De vuelta en casa' : r.kind === 'perdida' ? 'Se busca' : 'Encontrada'}</span></p>
        <h1>${lostTitle(r)}</h1>
        <p class="where">${icon('pin')}${r.zone}. ${r.canton ? r.canton + ', ' : ''}${r.province}</p>
        <p class="muted">${r.kind === 'perdida' ? 'Se perdió' : 'Se encontró'} el ${fmtDate(r.event_date)}. Aviso publicado ${timeAgo(r.created_at)}.</p>
        <div class="chips"><span class="chip">${L.species[r.species]}</span>${r.size ? html`<span class="chip">${L.size[r.size]}</span>` : ''}${r.sex !== 'desconocido' ? html`<span class="chip">${L.sex[r.sex]}</span>` : ''}${r.color ? html`<span class="chip">${r.color}</span>` : ''}</div>
        ${r.description ? html`<p class="desc">${r.description}</p>` : ''}
        ${done ? html`<p class="note ok">Este aviso está cerrado: la mascota ya está con su familia.</p>` : html`
          <div class="contact">
            <p><b>${r.kind === 'perdida' ? '¿La vio? Avise a' : '¿Es suya? Escriba a'} ${r.contact_name}</b></p>
            ${r.contact_phone ? html`<div class="row">
              <a class="btn primary" href="${waLink(r.contact_phone, `Hola, le escribo por el aviso de ${lostTitle(r)} en Mascoticas: ${url}`)}" target="_blank" rel="noopener">${icon('chat')}WhatsApp</a>
              <a class="btn ghost" href="tel:+506${r.contact_phone.replace(/\D/g, '').slice(-8)}">${icon('phone')}${r.contact_phone}</a>
            </div>` : html`<p class="muted">Aviso de ejemplo: no tiene teléfono real.</p>`}
          </div>`}
        <div class="row actions">
          <button class="btn ${done ? 'ghost' : 'sun'}" id="poster">${icon('download')}Afiche con código QR</button>
          <a class="btn ghost" href="${waLink('', text)}" target="_blank" rel="noopener">${icon('share')}Compartir por WhatsApp</a>
          <button class="btn ghost" id="share">Copiar enlace</button>
          ${mine ? '' : html`<button class="btn ghost danger-text" id="report">${icon('flag')}Reportar</button>`}
        </div>
        ${simBlock}
        ${mine ? html`<div class="owner-tools"><p class="note">Este es su aviso.</p><div class="row">
          ${done ? html`<button class="btn ghost" id="reopen">Reabrir aviso</button>` : html`<button class="btn primary" id="resolve">${icon('check')}Ya está en casa</button>`}
          <a class="btn ghost" href="#/reportar/${r.id}">${icon('edit')}Editar</a></div></div>` : ''}
        ${hasPoint(r) ? html`<div id="map" class="map small" role="application" aria-label="Mapa de la zona"></div>` : ''}
      </div>
    </div>`);
  $('#share', v).addEventListener('click', () => share(lostTitle(r), text, url));
  $('#report', v)?.addEventListener('click', () => reportDialog('lost', r.id));
  $('#poster', v).addEventListener('click', (e) => busy(e.currentTarget, () => makePoster(r, url)));
  $('#resolve', v)?.addEventListener('click', async (e) => {
    if (!await confirmDialog('¿Ya está en casa?', 'El aviso se marcará como resuelto y dejará de mostrar su teléfono.', 'Sí, cerrar el aviso')) return;
    busy(e.target, async () => { await db.saveLost({ status: 'resuelta' }, r.id); toast('¡Qué alegría! Aviso cerrado.'); go('/perdidas/' + r.id); });
  });
  $('#reopen', v)?.addEventListener('click', (e) => busy(e.target, async () => { await db.saveLost({ status: 'activa' }, r.id); go('/perdidas/' + r.id); }));
  v.onMount = async () => {
    // Recién publicado y ya hay avisos parecidos: se muestran antes de que la persona siga.
    if (fresh && sims.length) {
      dialog(html`<h2>${sims.length === 1 ? 'Hay un aviso que se parece al suyo' : `Hay ${sims.length} avisos que se parecen al suyo`}</h2>
        <p>${r.kind === 'perdida' ? 'Alguien encontró una mascota parecida. Revísela antes de seguir buscando.' : 'Alguien está buscando una mascota parecida. Revise si es la que usted encontró.'}</p>
        <div class="pairs light">${sims.map(({ r: o, m }) => pairCard(r, o, m, true))}</div>
        <div class="row end"><button class="btn ghost" type="button" data-close>Ver mi aviso</button></div>`);
    }
    if (!hasPoint(r)) return;
    try { const Lf = await leaflet(); const m = baseMap(Lf, $('#map', v), [r.lat, r.lng], 15); Lf.marker([r.lat, r.lng], { icon: pin(Lf, r.kind) }).addTo(m); v.onUnmount = () => m.remove(); } catch { /* sin mapa */ }
  };
  return v;
}

/* ------------------------------------------------------------- Formulario */
export async function ReportForm([id]) {
  if (!needLogin()) return null;
  const r = id ? await db.getLost(id) : null;
  if (id && (!r || r.user_id !== db.userId())) return el(empty('No se encontró el aviso', 'Solo puede editar sus propios avisos.', html`<a class="btn primary" href="#/perdidas">Ver avisos</a>`));
  const d = r || { kind: 'perdida', species: 'perro', sex: 'desconocido', event_date: today(), province: state.profile?.province || '', canton: state.profile?.canton || '', contact_name: state.profile?.name || '' };
  let pos = hasPoint(r) ? [r.lat, r.lng] : null;
  const v = el(html`
    ${pageHead(r ? 'Editar aviso' : 'Publicar un aviso', r ? '' : 'Toma dos minutos. Al publicarlo, lo cruzamos con los demás avisos para buscar coincidencias.')}
    <form class="form" id="lost-form">
      <fieldset><legend>¿Qué pasó?</legend>
        <div class="choice">
          <label><input type="radio" name="kind" value="perdida" ${d.kind === 'perdida' ? 'checked' : ''}><span><b>Perdí a mi mascota</b><small>La estoy buscando</small></span></label>
          <label><input type="radio" name="kind" value="encontrada" ${d.kind === 'encontrada' ? 'checked' : ''}><span><b>Encontré una mascota</b><small>Busco a su familia</small></span></label>
        </div>
      </fieldset>
      <fieldset><legend>La mascota</legend>
        <div id="photo"></div>
        <div class="form-grid">
          ${field('Nombre', html`<input name="pet_name" maxlength="60" value="${d.pet_name || ''}">`, 'Si lo sabe')}
          ${field('Especie', html`<select name="species" required>${options(L.species, d.species)}</select>`)}
          ${field('Sexo', html`<select name="sex">${options(L.sex, d.sex)}</select>`)}
          ${field('Tamaño', html`<select name="size">${options(L.size, d.size, 'No estoy seguro')}</select>`)}
          ${field('Color y señas', html`<input name="color" maxlength="80" value="${d.color || ''}" placeholder="Café con pecho blanco, collar rojo">`, 'Ayuda a encontrar coincidencias')}
          ${field('Fecha', html`<input type="date" name="event_date" required max="${today()}" value="${d.event_date}">`)}
        </div>
        ${field('Detalles que ayuden', html`<textarea name="description" rows="4" maxlength="1500" placeholder="Cómo se perdió, si es tímida, si responde a su nombre…">${d.description || ''}</textarea>`, 'Opcional')}
      </fieldset>
      <fieldset><legend>Dónde</legend>
        <div class="form-grid">
          ${field('Provincia', html`<select name="province" required>${provOptions(d.province, 'Elija una provincia')}</select>`)}
          ${field('Cantón', html`<input name="canton" maxlength="60" value="${d.canton || ''}">`)}
        </div>
        ${field('Zona o referencia', html`<input name="zone" required maxlength="140" value="${d.zone || ''}" placeholder="200 m al sur de la iglesia de San Rafael">`)}
        <p class="label">Marque el punto en el mapa <span class="hint">(opcional, pero ayuda mucho a encontrar coincidencias)</span></p>
        <div id="map" class="map small" role="application" aria-label="Mapa para marcar el punto"></div>
        <div class="row"><button class="btn ghost sm" type="button" id="geo">${icon('pin')}Usar mi ubicación</button><span class="hint" id="pos-hint">${pos ? 'Punto marcado.' : 'Toque el mapa para marcar el punto.'}</span></div>
      </fieldset>
      <fieldset><legend>Contacto</legend>
        <div class="form-grid">
          ${field('Nombre de contacto', html`<input name="contact_name" required maxlength="60" value="${d.contact_name || ''}">`)}
          ${field('Teléfono (WhatsApp)', html`<input name="contact_phone" required inputmode="tel" pattern="[0-9 +\\-]{8,15}" maxlength="15" value="${d.contact_phone || ''}" placeholder="8888 8888">`, '8 dígitos')}
        </div>
        ${r ? '' : check('consent', 'Entiendo que este teléfono será público mientras el aviso esté activo.', false, true)}
      </fieldset>
      <div class="row end"><a class="btn ghost" href="${r ? '#/perdidas/' + r.id : '#/perdidas'}">Cancelar</a><button class="btn alert big">${r ? 'Guardar cambios' : 'Publicar aviso'}</button></div>
    </form>`);
  const photo = photoPicker($('#photo', v), { max: 1, initial: r?.photo ? [r.photo] : [], label: 'Agregar una foto' });
  $('#lost-form', v).addEventListener('submit', (e) => {
    e.preventDefault();
    if (photo.busy()) return toast('Espere a que termine de subir la foto.', 'error');
    if (!photo.get().length) return toast('Agregue una foto: es lo que más ayuda a reconocerla.', 'error');
    const data = { ...formData(e.target), photo: photo.get()[0], lat: pos?.[0] ?? null, lng: pos?.[1] ?? null };
    data.size = data.size || null; delete data.consent;
    busy(e.submitter, async () => {
      const lid = await db.saveLost(data, r?.id);
      toast(r ? 'Cambios guardados' : 'Aviso publicado. Ahora compártalo.');
      go('/perdidas/' + lid + (r ? '' : '?nuevo=1'));
    });
  });
  v.onMount = async () => {
    try {
      const Lf = await leaflet();
      const m = baseMap(Lf, $('#map', v), pos || CR, pos ? 15 : 8);
      let mk = pos ? Lf.marker(pos, { icon: pin(Lf, d.kind) }).addTo(m) : null;
      const set = (ll, zoom) => { pos = [ll.lat, ll.lng]; if (mk) mk.setLatLng(ll); else mk = Lf.marker(ll, { icon: pin(Lf, 'perdida') }).addTo(m); if (zoom) m.setView(ll, 16); $('#pos-hint', v).textContent = 'Punto marcado. Puede tocar otro lugar para moverlo.'; };
      m.on('click', (e) => set(e.latlng));
      $('#geo', v).addEventListener('click', () => {
        if (!navigator.geolocation) return toast('Este dispositivo no comparte ubicación.', 'error');
        navigator.geolocation.getCurrentPosition((g) => set({ lat: g.coords.latitude, lng: g.coords.longitude }, true), () => toast('No se pudo obtener su ubicación. Marque el punto a mano.', 'error'), { enableHighAccuracy: true, timeout: 10000 });
      });
      v.onUnmount = () => m.remove();
    } catch { $('#map', v).textContent = 'No se pudo cargar el mapa. Puede publicar sin marcar el punto.'; }
  };
  return v;
}
