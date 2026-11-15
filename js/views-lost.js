// Mascotas perdidas y encontradas: lista, mapa, detalle, aviso y afiche.
import { db } from './db.js';
import { html, el, $, $$, L, toast, busy, formData, options, provOptions, waLink, pageUrl, share, fmtDate, timeAgo, loadScript, loadCSS, confirmDialog } from './util.js';
import { icon, lostCard, empty, pageHead, field, check } from './ui.js';
import { photoPicker } from './photos.js';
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
const title = (r) => r.pet_name || (r.species === 'gato' ? 'Gato' : r.species === 'perro' ? 'Perro' : 'Mascota') + ' sin nombre';

export async function LostList(_p, query) {
  const f = { kind: query.tipo || '', species: query.especie || '', province: query.provincia || '', all: query.todas === '1' };
  const list = await db.listLost(f);
  const active = f.kind || f.species || f.province;
  const v = el(html`
    ${pageHead('Perdidas y encontradas', 'Avisos de la comunidad en todo el país. Si vio algo, un mensaje puede devolver una mascota a su casa.', html`<a class="btn alert" href="#/reportar">${icon('bell')}Publicar un aviso</a>`)}
    <form class="filters" id="filters">
      <div class="fscroll"><select name="tipo" aria-label="Tipo de aviso">${options({ perdida: 'Perdidas', encontrada: 'Encontradas' }, query.tipo, 'Perdidas y encontradas')}</select>
      <select name="especie" aria-label="Especie">${options(L.species, query.especie, 'Todas las especies')}</select>
      <select name="provincia" aria-label="Provincia">${provOptions(query.provincia, 'Todo el país')}</select></div>
      <label class="check inline"><input type="checkbox" name="todas" ${f.all ? 'checked' : ''}><span>Incluir las que ya volvieron a casa</span></label>
      <div class="seg only-mobile" role="tablist" aria-label="Forma de ver"><button type="button" role="tab" data-view="lista" class="on">${icon('list')}Lista</button><button type="button" role="tab" data-view="mapa">${icon('map')}Mapa</button></div>
    </form>
    ${!list.length ? empty(active ? 'No hay avisos con esos filtros' : 'No hay avisos activos', 'Ojalá siga así. Si perdió o encontró una mascota, publique el aviso de una vez.', html`<a class="btn alert" href="#/reportar">Publicar un aviso</a>`)
      : html`<div class="lost-layout view-lista" id="layout">
          <div class="lost-list">${list.map(lostCard)}</div>
          <div class="lost-map"><div id="map" class="map" role="application" aria-label="Mapa de avisos"></div></div>
        </div>`}`);
  const form = $('#filters', v);
  form.addEventListener('change', () => {
    const d = formData(form); const p = new URLSearchParams();
    for (const k of ['tipo', 'especie', 'provincia']) if (d[k]) p.set(k, d[k]);
    if (d.todas) p.set('todas', '1');
    go('/perdidas' + (p.toString() ? '?' + p : ''));
  });
  let map;
  $$('[data-view]', v).forEach((b) => b.addEventListener('click', () => {
    $$('[data-view]', v).forEach((x) => x.classList.toggle('on', x === b));
    const lay = $('#layout', v); if (!lay) return;
    lay.className = 'lost-layout view-' + b.dataset.view;
    map?.invalidateSize();
  }));
  if (list.length) v.onMount = async () => {
    try {
      const Lf = await leaflet();
      map = baseMap(Lf, $('#map', v));
      const pts = list.filter((r) => r.lat && r.lng);
      pts.forEach((r) => Lf.marker([r.lat, r.lng], { icon: pin(Lf, r.status === 'resuelta' ? 'done' : r.kind), title: title(r) }).addTo(map)
        .bindPopup(`<b>${title(r).replace(/[<>&]/g, '')}</b><br>${L.kind[r.kind]}<br><a href="#/perdidas/${r.id}">Ver aviso</a>`));
      if (pts.length > 1) map.fitBounds(pts.map((r) => [r.lat, r.lng]), { padding: [40, 40], maxZoom: 13 });
      else if (pts.length === 1) map.setView([pts[0].lat, pts[0].lng], 13);
      v.onUnmount = () => map.remove();
    } catch { $('#map', v).textContent = 'No se pudo cargar el mapa.'; }
  };
  return v;
}

export async function LostDetail([id]) {
  const r = await db.getLost(id);
  if (!r) return el(empty('Este aviso ya no existe', '', html`<a class="btn primary" href="#/perdidas">Ver avisos</a>`));
  const mine = r.user_id === db.userId();
  const done = r.status === 'resuelta';
  const url = pageUrl('/perdidas/' + r.id);
  const text = r.kind === 'perdida'
    ? `Se busca: ${title(r)}, se perdió en ${r.zone} (${r.canton ? r.canton + ', ' : ''}${r.province}). Si la vio, avise: ${url}`
    : `Mascota encontrada en ${r.zone} (${r.canton ? r.canton + ', ' : ''}${r.province}). ¿La conoce? ${url}`;
  const v = el(html`
    <a class="back" href="#/perdidas">${icon('back')}Volver a los avisos</a>
    <div class="detail">
      <div class="gallery"><img class="main" src="${r.photo || ''}" alt="Foto de ${title(r)}"></div>
      <div class="detail-info">
        <p><span class="badge ${done ? 'ok' : r.kind === 'perdida' ? 'alert' : 'info'} lg">${done ? 'De vuelta en casa' : r.kind === 'perdida' ? 'Se busca' : 'Encontrada'}</span></p>
        <h1>${title(r)}</h1>
        <p class="where">${icon('pin')}${r.zone}. ${r.canton ? r.canton + ', ' : ''}${r.province}</p>
        <p class="muted">${r.kind === 'perdida' ? 'Se perdió' : 'Se encontró'} el ${fmtDate(r.event_date)}. Aviso publicado ${timeAgo(r.created_at)}.</p>
        <div class="chips"><span class="chip">${L.species[r.species]}</span>${r.size ? html`<span class="chip">${L.size[r.size]}</span>` : ''}${r.sex !== 'desconocido' ? html`<span class="chip">${L.sex[r.sex]}</span>` : ''}${r.color ? html`<span class="chip">${r.color}</span>` : ''}</div>
        ${r.description ? html`<p class="desc">${r.description}</p>` : ''}
        ${done ? html`<p class="note ok">Este aviso está cerrado: la mascota ya está con su familia.</p>` : html`
          <div class="contact">
            <p><b>${r.kind === 'perdida' ? '¿La vio? Avise a' : '¿Es suya? Escriba a'} ${r.contact_name}</b></p>
            ${r.contact_phone ? html`<div class="row">
              <a class="btn primary" href="${waLink(r.contact_phone, `Hola, le escribo por el aviso de ${title(r)} en Mascoticas: ${url}`)}" target="_blank" rel="noopener">${icon('chat')}WhatsApp</a>
              <a class="btn ghost" href="tel:+506${r.contact_phone.replace(/\D/g, '').slice(-8)}">${icon('phone')}${r.contact_phone}</a>
            </div>` : html`<p class="muted">Aviso de ejemplo: no tiene teléfono real.</p>`}
          </div>`}
        <div class="row actions">
          <a class="btn ghost" href="${waLink('', text)}" target="_blank" rel="noopener">${icon('share')}Compartir por WhatsApp</a>
          <button class="btn ghost" id="poster">${icon('download')}Descargar afiche</button>
          <button class="btn ghost" id="share">Copiar enlace</button>
          ${mine ? '' : html`<button class="btn ghost danger-text" id="report">${icon('flag')}Reportar</button>`}
        </div>
        ${mine ? html`<div class="owner-tools"><p class="note">Este es su aviso.</p><div class="row">
          ${done ? html`<button class="btn ghost" id="reopen">Reabrir aviso</button>` : html`<button class="btn primary" id="resolve">${icon('check')}Ya está en casa</button>`}
          <a class="btn ghost" href="#/reportar/${r.id}">${icon('edit')}Editar</a></div></div>` : ''}
        ${r.lat && r.lng ? html`<div id="map" class="map small" role="application" aria-label="Mapa de la zona"></div>` : ''}
      </div>
    </div>`);
  $('#share', v).addEventListener('click', () => share(title(r), text, url));
  $('#report', v)?.addEventListener('click', () => reportDialog('lost', r.id));
  $('#poster', v).addEventListener('click', (e) => busy(e.currentTarget, () => makePoster(r, url)));
  $('#resolve', v)?.addEventListener('click', async (e) => {
    if (!await confirmDialog('¿Ya está en casa?', 'El aviso se marcará como resuelto y dejará de mostrar su teléfono.', 'Sí, cerrar el aviso')) return;
    busy(e.target, async () => { await db.saveLost({ status: 'resuelta' }, r.id); toast('¡Qué alegría! Aviso cerrado.'); go('/perdidas/' + r.id); });
  });
  $('#reopen', v)?.addEventListener('click', (e) => busy(e.target, async () => { await db.saveLost({ status: 'activa' }, r.id); go('/perdidas/' + r.id); }));
  if (r.lat && r.lng) v.onMount = async () => {
    try { const Lf = await leaflet(); const m = baseMap(Lf, $('#map', v), [r.lat, r.lng], 15); Lf.marker([r.lat, r.lng], { icon: pin(Lf, r.kind) }).addTo(m); v.onUnmount = () => m.remove(); } catch { /* sin mapa */ }
  };
  return v;
}

export async function ReportForm([id]) {
  if (!needLogin()) return null;
  const r = id ? await db.getLost(id) : null;
  if (id && (!r || r.user_id !== db.userId())) return el(empty('No se encontró el aviso', 'Solo puede editar sus propios avisos.', html`<a class="btn primary" href="#/perdidas">Ver avisos</a>`));
  const d = r || { kind: 'perdida', species: 'perro', sex: 'desconocido', event_date: new Date().toISOString().slice(0, 10), province: state.profile?.province || '', canton: state.profile?.canton || '', contact_name: state.profile?.name || '' };
  let pos = r?.lat ? [r.lat, r.lng] : null;
  const v = el(html`
    ${pageHead(r ? 'Editar aviso' : 'Publicar un aviso', r ? '' : 'Toma dos minutos. Entre más pronto circule el aviso, mejor.')}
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
          ${field('Color y señas', html`<input name="color" maxlength="80" value="${d.color || ''}" placeholder="Café con pecho blanco, collar rojo">`)}
          ${field('Fecha', html`<input type="date" name="event_date" required max="${new Date().toISOString().slice(0, 10)}" value="${d.event_date}">`)}
        </div>
        ${field('Detalles que ayuden', html`<textarea name="description" rows="4" maxlength="1500" placeholder="Cómo se perdió, si es tímida, si responde a su nombre…">${d.description || ''}</textarea>`, 'Opcional')}
      </fieldset>
      <fieldset><legend>Dónde</legend>
        <div class="form-grid">
          ${field('Provincia', html`<select name="province" required>${provOptions(d.province, 'Elija una provincia')}</select>`)}
          ${field('Cantón', html`<input name="canton" maxlength="60" value="${d.canton || ''}">`)}
        </div>
        ${field('Zona o referencia', html`<input name="zone" required maxlength="140" value="${d.zone || ''}" placeholder="200 m al sur de la iglesia de San Rafael">`)}
        <p class="label">Marque el punto en el mapa <span class="hint">(opcional, pero ayuda mucho)</span></p>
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
    busy(e.submitter, async () => { const lid = await db.saveLost(data, r?.id); toast(r ? 'Cambios guardados' : 'Aviso publicado. Ahora compártalo.'); go('/perdidas/' + lid); });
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

/* ---------------------------------------------------------------- Afiche */
function loadImg(src) {
  return new Promise((res) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
function wrap(ctx, text, x, y, maxW, lh, maxLines = 3) {
  const words = String(text).split(/\s+/); let line = ''; let n = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      n++;
      if (n === maxLines) { ctx.fillText(line.replace(/.{0,2}$/, '') + '…', x, y); return y + lh; }
      ctx.fillText(line, x, y); y += lh; line = words[i];
    } else line = test;
  }
  if (line) { ctx.fillText(line, x, y); y += lh; }
  return y;
}
async function makePoster(r, url) {
  const W = 1080, H = 1350, lost = r.kind === 'perdida';
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  await document.fonts.ready;
  const head = '"Bricolage Grotesque", "Nunito", sans-serif', body = '"Nunito", sans-serif';
  const main = lost ? '#D8372A' : '#163E8C';
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.fillStyle = main; x.fillRect(0, 0, W, 190);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `800 124px ${head}`;
  x.fillText(lost ? 'SE BUSCA' : 'ENCONTRADA', W / 2, 140);
  const img = r.photo ? await loadImg(r.photo) : null;
  const S = 620, px = (W - S) / 2, py = 220;
  x.fillStyle = '#EEF2FA'; x.fillRect(px, py, S, S);
  if (img) { const k = Math.max(S / img.width, S / img.height); const w = img.width * k, h = img.height * k; x.save(); x.beginPath(); x.rect(px, py, S, S); x.clip(); x.drawImage(img, px + (S - w) / 2, py + (S - h) / 2, w, h); x.restore(); }
  x.fillStyle = '#14203A'; x.font = `800 84px ${head}`;
  let y = wrap(x, title(r), W / 2, py + S + 95, W - 120, 86, 1);
  x.font = `600 38px ${body}`; x.fillStyle = '#3B4763';
  const facts = [L.species[r.species], r.size && L.size[r.size], r.sex !== 'desconocido' && L.sex[r.sex], r.color].filter(Boolean).join(', ');
  y = wrap(x, facts, W / 2, y - 14, W - 140, 46, 2);
  x.fillStyle = '#14203A'; x.font = `700 40px ${body}`;
  y = wrap(x, `${lost ? 'Se perdió' : 'Se encontró'} el ${fmtDate(r.event_date)}`, W / 2, y + 8, W - 140, 48, 1);
  y = wrap(x, `${r.zone}. ${r.canton ? r.canton + ', ' : ''}${r.province}`, W / 2, y, W - 140, 48, 2);
  x.fillStyle = '#FFC02E'; x.fillRect(0, H - 190, W, 190);
  x.fillStyle = '#14203A'; x.font = `800 76px ${head}`;
  x.fillText(r.contact_phone ? `${r.contact_name}: ${r.contact_phone}` : r.contact_name, W / 2, H - 100, W - 80);
  x.font = `600 30px ${body}`;
  x.fillText('Más información en ' + url.replace(/^https?:\/\//, ''), W / 2, H - 42, W - 80);
  let blob;
  try { blob = await new Promise((res, rej) => c.toBlob((b) => b ? res(b) : rej(new Error('x')), 'image/png')); }
  catch { throw new Error('No se pudo generar el afiche con esta foto.'); }
  const file = new File([blob], `afiche-${title(r).toLowerCase().replace(/\s+/g, '-')}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file], title: title(r) }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Afiche descargado');
}
