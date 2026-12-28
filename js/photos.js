// Selector de fotos: comprime, sube y muestra miniaturas.
import { db, isDemo } from './db.js';
import { html, compressImage, toast } from './util.js';
import { icon } from './ui.js';

export function photoPicker(root, { max = 4, initial = [], label = 'Agregar foto' } = {}) {
  let urls = [...initial];
  let pending = 0;
  const render = () => {
    root.innerHTML = html`<div class="photos">
      ${urls.map((u, i) => html`<div class="photo-thumb"><img src="${u}" alt="Foto ${i + 1}"><button type="button" data-rm="${i}" aria-label="Quitar foto ${i + 1}">${icon('x')}</button></div>`)}
      ${pending ? html`<div class="photo-thumb loading" aria-label="Subiendo foto"></div>` : ''}
      ${urls.length + pending < max ? html`<label class="photo-add">${icon('camera')}<span>${label}</span><input type="file" accept="image/*" ${max > 1 ? 'multiple' : ''} hidden></label>` : ''}
    </div>`.__raw;
    root.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => { urls.splice(+b.dataset.rm, 1); render(); }));
    root.querySelector('input[type=file]')?.addEventListener('change', async (e) => {
      const files = [...e.target.files].slice(0, max - urls.length);
      for (const f of files) {
        pending++; render();
        try {
          const full = await compressImage(f, isDemo ? 640 : 1100, isDemo ? 0.72 : 0.82);
          const thumb = isDemo ? null : await compressImage(f, 420, 0.74);
          urls.push(await db.uploadPhoto(full, thumb));
        }
        catch (err) { toast(err.message || 'No se pudo subir la foto.', 'error'); }
        pending--; render();
      }
    });
  };
  render();
  return { get: () => urls, busy: () => pending > 0 };
}
