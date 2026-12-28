// Imágenes para compartir: el afiche de una mascota perdida o encontrada y la imagen
// para historias de una mascota en adopción. Las dos llevan un código QR al aviso.
import { html, $, L, fmtDate, toast, dialog, loadScript } from './util.js';
import { icon, lostTitle } from './ui.js';

const INK = '#14203A', AZUL = '#163E8C', MANGO = '#FFC02E', ROJO = '#D8372A', MUTED = '#3B4763';
const HEAD = '"Bricolage Grotesque", "Nunito", sans-serif', BODY = '"Nunito", sans-serif';

function loadImg(src) {
  return new Promise((res) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function cover(x, img, left, top, w, h) {
  const k = Math.max(w / img.width, h / img.height);
  x.drawImage(img, left + (w - img.width * k) / 2, top + (h - img.height * k) / 2, img.width * k, img.height * k);
}
function rounded(x, left, top, w, h, r) {
  x.beginPath();
  if (x.roundRect) x.roundRect(left, top, w, h, r); else x.rect(left, top, w, h);
}
function wrap(x, text, left, y, maxW, lh, maxLines = 3) {
  const words = String(text).split(/\s+/);
  let line = '', n = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (x.measureText(test).width > maxW && line) {
      n++;
      if (n === maxLines) { x.fillText(line.replace(/[\s,.;:]*$/, '') + '…', left, y); return y + lh; }
      x.fillText(line, left, y); y += lh; line = word;
    } else line = test;
  }
  if (line) { x.fillText(line, left, y); y += lh; }
  return y;
}
const hostOf = (url) => { try { return new URL(url).host; } catch { return location.host; } };
const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mascota';

async function qrFor(text) {
  await loadScript('vendor/qrcode.js');
  const q = window.qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q;
}
// Dibuja el QR con módulos enteros (nítido al imprimir) y su margen blanco.
function drawQR(x, q, left, top, size) {
  const n = q.getModuleCount(), quiet = 2;
  const cell = Math.floor(size / (n + quiet * 2)), real = cell * (n + quiet * 2);
  const ox = left + Math.floor((size - real) / 2), oy = top + Math.floor((size - real) / 2);
  x.fillStyle = '#fff'; x.fillRect(left, top, size, size);
  x.fillStyle = INK;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect(ox + (c + quiet) * cell, oy + (r + quiet) * cell, cell, cell);
}
function paw(x, cx, cy, s, color) {
  x.fillStyle = color;
  for (const [dx, dy, r] of [[-15, -2, 6], [-7, -14, 6.5], [7, -14, 6.5], [15, -2, 6]]) { x.beginPath(); x.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2); x.fill(); }
  x.beginPath(); x.ellipse(cx, cy + 10 * s, 12 * s, 10 * s, 0, 0, Math.PI * 2); x.fill();
}

// Muestra la imagen terminada y deja descargarla o compartirla (WhatsApp, Instagram…).
async function present(c, name, title, heading) {
  const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
  if (!blob) throw new Error('No se pudo crear la imagen con esta foto.');
  const url = URL.createObjectURL(blob);
  const file = new File([blob], name, { type: 'image/png' });
  const canShare = !!navigator.canShare?.({ files: [file] });
  const d = dialog(html`<h2>${heading}</h2>
    <img class="share-preview" src="${url}" alt="${heading}">
    <p class="hint">${canShare ? 'Compártala directo en WhatsApp, Instagram o Facebook, o guárdela.' : 'Descárguela y compártala en los grupos y redes de su zona.'}</p>
    <div class="row end">
      ${canShare ? html`<button class="btn ghost" type="button" data-share>${icon('share')}Compartir</button>` : ''}
      <a class="btn primary" href="${url}" download="${name}">${icon('download')}Descargar</a>
    </div>`, { wide: true });
  d.addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(url), 1000));
  $('[data-share]', d)?.addEventListener('click', async () => {
    try { await navigator.share({ files: [file], title }); }
    catch (e) { if (e.name !== 'AbortError') toast('No se pudo compartir desde aquí. Use Descargar.', 'error'); }
  });
}

/* --------------------------------------------- Afiche de perdida o encontrada */
export async function makePoster(r, url) {
  const W = 1080, H = 1350, lost = r.kind === 'perdida';
  const c = canvas(W, H), x = c.getContext('2d');
  await document.fonts.ready;
  const [img, q] = await Promise.all([r.photo ? loadImg(r.photo) : null, qrFor(url)]);

  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.fillStyle = lost ? ROJO : AZUL; x.fillRect(0, 0, W, 190);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `800 124px ${HEAD}`;
  x.fillText(lost ? 'SE BUSCA' : 'ENCONTRADA', W / 2, 140);

  const S = 540, px = (W - S) / 2, py = 222;
  x.save(); rounded(x, px, py, S, S, 28); x.clip();
  x.fillStyle = '#EEF2FA'; x.fillRect(px, py, S, S);
  if (img) cover(x, img, px, py, S, S);
  x.restore();

  x.fillStyle = INK; x.font = `800 84px ${HEAD}`;
  let y = wrap(x, lostTitle(r), W / 2, py + S + 92, W - 120, 86, 1);
  x.font = `600 38px ${BODY}`; x.fillStyle = MUTED;
  const facts = [L.species[r.species], r.size && L.size[r.size], r.sex && r.sex !== 'desconocido' && L.sex[r.sex], r.color]
    .filter(Boolean).map((s, i) => (i ? s.charAt(0).toLowerCase() + s.slice(1) : s)).join(', ');
  y = wrap(x, facts, W / 2, y - 14, W - 140, 46, 2);
  x.fillStyle = INK; x.font = `700 40px ${BODY}`;
  y = wrap(x, `${lost ? 'Se perdió' : 'Se encontró'} el ${fmtDate(r.event_date)}`, W / 2, y + 8, W - 140, 48, 1);
  wrap(x, `${r.zone}. ${r.canton ? r.canton + ', ' : ''}${r.province}`, W / 2, y, W - 140, 48, y > 1040 ? 1 : 2);

  // Franja de contacto: a la izquierda a quién avisar, a la derecha el QR al aviso.
  const BT = H - 250, QS = 200, textW = W - QS - 160;
  x.fillStyle = MANGO; x.fillRect(0, BT, W, 250);
  drawQR(x, q, W - 60 - QS, BT + 25, QS);
  x.textAlign = 'left'; x.fillStyle = INK;
  x.font = `700 34px ${BODY}`; x.fillText(lost ? '¿La vio? Llame o escriba a' : '¿Es suya? Escriba a', 60, BT + 60, textW);
  x.font = `800 66px ${HEAD}`; x.fillText(r.contact_name || 'Quien publicó el aviso', 60, BT + 128, textW);
  if (r.contact_phone) x.fillText(r.contact_phone, 60, BT + 196, textW);
  x.font = `600 26px ${BODY}`; x.fillText(`Escanee el código para ver el aviso en ${hostOf(url)}`, 60, BT + 234, textW);

  await present(c, `afiche-${slug(lostTitle(r))}.png`, lostTitle(r), lost ? 'Su afiche de «Se busca»' : 'Su afiche de mascota encontrada');
}

/* ------------------------------------------- Historia de mascota en adopción */
const traits = (p) => [
  p.vaccinated && 'Vacunas al día',
  p.sterilized && (p.sex === 'hembra' ? 'Castrada' : 'Castrado'),
  p.good_with_kids && 'Le gustan los niños',
  p.good_with_dogs && 'Convive con perros',
  p.good_with_cats && 'Convive con gatos',
].filter(Boolean);
function portrait(p) {
  const f = p.sex === 'hembra';
  const age = { cachorro: f ? 'Cachorra' : 'Cachorro', joven: 'joven', adulto: f ? 'adulta' : 'adulto', senior: 'mayor' }[p.age_group] || '';
  const head = p.age_group === 'cachorro' ? age : p.sex === 'macho' || f ? `${L.sex[p.sex]} ${age}` : age.charAt(0).toUpperCase() + age.slice(1);
  return `${head}, tamaño ${L.size[p.size].toLowerCase()}`;
}

export async function makeStory(p, url) {
  const W = 1080, H = 1920;
  const c = canvas(W, H), x = c.getContext('2d');
  await document.fonts.ready;
  const [img, q] = await Promise.all([p.photos?.[0] ? loadImg(p.photos[0]) : null, qrFor(url)]);

  x.fillStyle = AZUL; x.fillRect(0, 0, W, H);
  x.fillStyle = MANGO; x.beginPath(); x.arc(W - 90, 330, 380, 0, Math.PI * 2); x.fill();
  paw(x, 104, 96, 1.5, MANGO);
  x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = `800 58px ${HEAD}`; x.fillText('mascoticas', 146, 118);

  const PS = 880, PX = (W - PS) / 2, PY = 170;
  x.save(); x.shadowColor = 'rgba(6, 14, 38, .38)'; x.shadowBlur = 44; x.shadowOffsetY = 20;
  x.fillStyle = '#E1E9F9'; rounded(x, PX, PY, PS, PS, 56); x.fill(); x.restore();
  x.save(); rounded(x, PX, PY, PS, PS, 56); x.clip(); if (img) cover(x, img, PX, PY, PS, PS); x.restore();

  x.save(); x.translate(W - 200, PY + PS - 110); x.rotate(-0.17);
  x.fillStyle = MANGO; x.beginPath(); x.arc(0, 0, 138, 0, Math.PI * 2); x.fill();
  x.fillStyle = INK; x.textAlign = 'center'; x.font = `800 46px ${HEAD}`; x.fillText('¡Adóptame!', 0, 16, 236);
  x.restore();

  let y = PY + PS + 140;
  x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = `800 132px ${HEAD}`;
  x.fillText(p.name, 76, y, W - 160);
  y += 66; x.fillStyle = MANGO; x.font = `800 46px ${HEAD}`; x.fillText(portrait(p), 80, y, W - 160);
  y += 56; x.fillStyle = 'rgba(255,255,255,.86)'; x.font = `600 38px ${BODY}`;
  x.fillText(`En ${p.canton ? p.canton + ', ' : ''}${p.province}`, 80, y, W - 160);

  y += 36; let left = 80;
  x.font = `700 32px ${BODY}`;
  for (const t of traits(p).slice(0, 3)) {
    const w = x.measureText(t).width + 48;
    if (left + w > W - 80) break;
    x.fillStyle = 'rgba(255,255,255,.16)'; rounded(x, left, y, w, 58, 29); x.fill();
    x.fillStyle = '#fff'; x.fillText(t, left + 24, y + 40);
    left += w + 14;
  }

  const CY = 1450, CH = 270;
  x.fillStyle = '#fff'; rounded(x, 60, CY, W - 120, CH, 40); x.fill();
  drawQR(x, q, 90, CY + 30, 210);
  x.fillStyle = INK; x.font = `800 50px ${HEAD}`;
  x.fillText('Adopción gratis', 336, CY + 88, W - 436);
  x.fillText('y responsable', 336, CY + 144, W - 436);
  x.fillStyle = MUTED; x.font = `600 32px ${BODY}`; x.fillText('Escanee para conocer su historia', 336, CY + 200, W - 436);
  x.fillStyle = AZUL; x.font = `800 32px ${BODY}`; x.fillText(hostOf(url), 336, CY + 242, W - 436);

  await present(c, `historia-${slug(p.name)}.png`, `${p.name} busca hogar`, `La historia de ${p.name}, lista para compartir`);
}
