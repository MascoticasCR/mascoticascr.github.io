// Utilidades compartidas: plantillas seguras, formato, avisos, imágenes.
import { CONFIG } from './config.js';

export const raw = (s) => ({ __raw: String(s ?? '') });
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

function out(v) {
  if (v == null || v === false || v === true) return '';
  if (Array.isArray(v)) return v.map(out).join('');
  if (v.__raw !== undefined) return v.__raw;
  return esc(v);
}
// html`...` escapa todo valor interpolado, salvo otros html`` o raw().
export function html(strings, ...vals) {
  let s = '';
  strings.forEach((str, i) => { s += str; if (i < vals.length) s += out(vals[i]); });
  return raw(s);
}
export function el(tpl, cls = 'view') {
  const d = document.createElement('div');
  d.className = cls;
  d.innerHTML = tpl.__raw;
  return d;
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const PROVINCIAS = ['San José', 'Alajuela', 'Cartago', 'Heredia', 'Guanacaste', 'Puntarenas', 'Limón'];
export const L = {
  species: { perro: 'Perro', gato: 'Gato', otro: 'Otro' },
  sex: { macho: 'Macho', hembra: 'Hembra', desconocido: 'Sin determinar' },
  size: { pequeno: 'Pequeño', mediano: 'Mediano', grande: 'Grande' },
  age: { cachorro: 'Cachorro', joven: 'Joven', adulto: 'Adulto', senior: 'Mayor' },
  petStatus: { disponible: 'Disponible', en_proceso: 'En proceso', adoptado: 'Adoptado' },
  appStatus: { pendiente: 'Pendiente', aceptada: 'Aceptada', rechazada: 'No aceptada', completada: 'Adopción completada', retirada: 'Retirada' },
  kind: { perdida: 'Perdida', encontrada: 'Encontrada' },
  energy: { baja: 'Tranquila', media: 'Energía media', alta: 'Mucha energía' },
};
// Cada foto subida a Supabase tiene al lado una miniatura (foto.jpg → foto-t.jpg) para
// que el catálogo gaste menos datos. Si la miniatura falta, app.js vuelve a la foto completa.
export const thumbOf = (url) => (url && /\/storage\/v1\/object\/public\/fotos\/.+\.jpg$/.test(url) ? url.replace(/\.jpg$/, '-t.jpg') : url || '');
export const options = (map, sel, empty) => html`${empty != null ? html`<option value="">${empty}</option>` : ''}${Object.entries(map).map(([k, v]) => html`<option value="${k}" ${k === sel ? raw('selected') : ''}>${v}</option>`)}`;
export const provOptions = (sel, empty) => html`${empty != null ? html`<option value="">${empty}</option>` : ''}${PROVINCIAS.map((p) => html`<option ${p === sel ? raw('selected') : ''}>${p}</option>`)}`;

export function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 90) return 'hace un momento';
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  const d = Math.round(s / 86400);
  if (d === 1) return 'ayer';
  if (d < 31) return `hace ${d} días`;
  const m = Math.round(d / 30);
  return m < 12 ? `hace ${m} ${m === 1 ? 'mes' : 'meses'}` : `hace ${Math.round(m / 12)} año(s)`;
}
// La fecha de hoy en la hora de la persona (toISOString daría la de Londres).
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const fmtDate = (iso) => iso ? new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('es-CR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
export const fmtTime = (iso) => new Date(iso).toLocaleString('es-CR', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function toast(msg, type = 'ok') {
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.setAttribute('role', type === 'error' ? 'alert' : 'status');
  t.textContent = msg;
  const box = $('#toasts');
  while (box.children.length >= 2) box.firstChild.remove();
  box.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, type === 'error' ? 6000 : 3500);
}

// Diálogo modal. Devuelve el <dialog>; se cierra con dialog.close(valor).
export function dialog(tpl, { wide = false } = {}) {
  const d = document.createElement('dialog');
  d.className = 'modal' + (wide ? ' wide' : '');
  d.innerHTML = `<button class="modal-x" type="button" aria-label="Cerrar" data-close>✕</button>${tpl.__raw}`;
  document.body.append(d);
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(''); });
  d.addEventListener('close', () => d.remove());
  d.showModal();
  return d;
}
export function confirmDialog(title, text, okLabel = 'Confirmar', danger = false) {
  return new Promise((res) => {
    const d = dialog(html`<h2>${title}</h2><p>${text}</p>
      <div class="row end"><button class="btn ghost" data-close type="button">Cancelar</button>
      <button class="btn ${danger ? 'danger' : 'primary'}" data-ok type="button">${okLabel}</button></div>`);
    $('[data-ok]', d).addEventListener('click', () => d.close('ok'));
    d.addEventListener('close', () => res(d.returnValue === 'ok'));
  });
}

// Ejecuta una acción asíncrona de un botón: lo desactiva y muestra errores.
export async function busy(btn, fn) {
  if (btn?.disabled) return;
  const label = btn?.innerHTML;
  if (btn) { btn.disabled = true; btn.classList.add('loading'); }
  try { return await fn(); }
  catch (e) { console.error(e); toast(e.message || 'Algo salió mal. Intente de nuevo.', 'error'); }
  finally { if (btn) { btn.disabled = false; btn.classList.remove('loading'); btn.innerHTML = label; } }
}

// Reduce una foto a JPEG de tamaño razonable antes de guardarla.
export function compressImage(file, max = 1000, q = 0.8) {
  return new Promise((res, rej) => {
    if (!file.type.startsWith('image/')) return rej(new Error('El archivo debe ser una imagen.'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => b ? res(b) : rej(new Error('No se pudo procesar la imagen.')), 'image/jpeg', q);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('No se pudo leer la imagen.')); };
    img.src = url;
  });
}
export const blobToDataURL = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });

const loaded = {};
export function loadScript(src) {
  return loaded[src] ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar ' + src)); document.head.append(s); });
}
export function loadCSS(href) {
  if (loaded[href]) return; loaded[href] = true;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.append(l);
}

export const formData = (form) => {
  const o = {};
  for (const [k, v] of new FormData(form).entries()) o[k] = typeof v === 'string' ? v.trim() : v;
  $$('input[type=checkbox]', form).forEach((c) => { if (c.name) o[c.name] = c.checked; });
  return o;
};
// Enlace para contactar a quien cuida un anuncio importado: correo, página o teléfono (WhatsApp).
export function contactHref(c, text = '') {
  const v = String(c || '').trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return `mailto:${v}?subject=${encodeURIComponent(text)}`;
  if (v.replace(/\D/g, '').length >= 8) return waLink(v, text);
  return '';
}
export const isImported = (p) => !!p?.source_name;
export const waLink = (phone, text) => `https://wa.me/${phone ? '506' + String(phone).replace(/\D/g, '').slice(-8) : ''}?text=${encodeURIComponent(text)}`;
export const pageUrl = (hashPath) => (CONFIG.PUBLIC_URL || location.origin + location.pathname) + '#' + hashPath;
export async function share(title, text, url) {
  if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('Enlace copiado'); } catch { prompt('Copie el enlace:', url); }
}
