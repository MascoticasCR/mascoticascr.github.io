// Arranque, navegación y marco de la página.
import { CONFIG } from './config.js';
import { db, isDemo } from './db.js';
import { html, $, toast, dialog } from './util.js';
import { icon, avatar } from './ui.js';
import { state, refreshSession, currentPath, go } from './state.js';
import { Home, Guides, Rules } from './views-home.js';
import { Adopt, PetDetail, Publish, Favorites, PublicProfile } from './views-adopt.js';
import { LostList, LostDetail, ReportForm } from './views-lost.js';
import { Login, Questionnaire, Applications, Chat, Profile, NewPassword } from './views-account.js';
import { MatchTest } from './views-match.js';

const ID = '([\\w-]+)';
const routes = [
  [/^\/$/, Home, 'inicio'],
  [/^\/adoptar$/, Adopt, 'adoptar'],
  [new RegExp(`^/mascota/${ID}$`), PetDetail, 'adoptar'],
  [new RegExp(`^/publicar(?:/${ID})?$`), Publish, 'publicar'],
  [/^\/favoritos$/, Favorites, 'cuenta'],
  [new RegExp(`^/u/${ID}$`), PublicProfile, ''],
  [/^\/perdidas$/, LostList, 'perdidas'],
  [new RegExp(`^/perdidas/${ID}$`), LostDetail, 'perdidas'],
  [new RegExp(`^/reportar(?:/${ID})?$`), ReportForm, 'perdidas'],
  [/^\/entrar$/, Login, 'cuenta'],
  [/^\/cuestionario$/, Questionnaire, 'cuenta'],
  [/^\/solicitudes$/, Applications, 'cuenta'],
  [new RegExp(`^/chat/${ID}$`), Chat, 'cuenta'],
  [/^\/perfil$/, Profile, 'cuenta'],
  [/^\/guias$/, Guides, 'guias'],
  [/^\/normas$/, Rules, ''],
  [/^\/match$/, MatchTest, 'adoptar'],
  [/^\/nueva-clave$/, NewPassword, 'cuenta'],
];

const main = $('#main');
let token = 0, current = null, lastPath = null, section = '';

function chrome() {
  const p = state.profile;
  const on = (s) => (s === section ? 'on' : '');
  $('#topbar').innerHTML = html`
    ${isDemo ? html`<p class="demo-bar">${CONFIG.PREVIEW ? 'Vista previa con datos de ejemplo. Aquí no cargan las calles del mapa ni la ubicación; en la página publicada sí.' : 'Modo demostración: los datos son de ejemplo y se guardan solo en este navegador.'}</p>` : ''}
    <div class="bar">
      <a class="logo" href="#/" aria-label="Mascoticas, inicio">${icon('paw')}<span>mascoticas</span></a>
      <nav class="top-nav" aria-label="Principal">
        <a class="${on('adoptar')}" href="#/adoptar">Adoptar</a>
        <a class="${on('perdidas')}" href="#/perdidas">Perdidas y encontradas</a>
        <a class="${on('guias')}" href="#/guias">Guías</a>
      </nav>
      <div class="bar-end">
        <a class="btn sun sm only-desktop" href="#/publicar">${icon('plus')}Dar en adopción</a>
        ${p ? html`<a class="icon-btn only-desktop" href="#/solicitudes" aria-label="Solicitudes y chats">${icon('chat')}</a>
               <a class="me" href="#/perfil" aria-label="Mi cuenta">${avatar(p)}</a>`
            : html`<a class="btn ghost sm" href="#/entrar">Entrar</a>`}
      </div>
    </div>`.__raw;
  $('#tabbar').innerHTML = html`
    <a class="${on('inicio')}" href="#/">${icon('home')}<span>Inicio</span></a>
    <a class="${on('adoptar')}" href="#/adoptar">${icon('paw')}<span>Adoptar</span></a>
    <button type="button" class="tab-plus" id="tab-plus" aria-label="Publicar">${icon('plus')}</button>
    <a class="${on('perdidas')}" href="#/perdidas">${icon('bell')}<span>Perdidas</span></a>
    <a class="${on('cuenta')}" href="${p ? '#/perfil' : '#/entrar'}">${icon('user')}<span>${p ? 'Mi cuenta' : 'Entrar'}</span></a>`.__raw;
  $('#tab-plus').addEventListener('click', () => {
    dialog(html`<h2>¿Qué desea publicar?</h2>
      <nav class="doors col">
        <a class="door" href="#/publicar" data-close>${icon('heart')}<span><b>Una mascota en adopción</b><small>Busco un hogar para ella</small></span></a>
        <a class="door alert" href="#/reportar" data-close>${icon('bell')}<span><b>Un aviso de mascota perdida o encontrada</b><small>Avisar a la comunidad</small></span></a>
      </nav>`);
  });
  $('#footer').innerHTML = html`<div class="foot">
    <p><b>mascoticas</b> es un proyecto costarricense sin fines de lucro. Aquí no se venden animales.</p>
    <nav aria-label="Pie de página"><a href="#/guias">Guías</a><a href="#/normas">Normas y privacidad</a><a href="#/favoritos">Favoritos</a><button class="link" id="install" hidden>Instalar la app</button></nav>
  </div>`.__raw;
  wireInstall();
}

async function render() {
  const t = ++token;
  const [path, qs = ''] = currentPath().split('?');
  const query = Object.fromEntries(new URLSearchParams(qs));
  const match = routes.map(([re, view, sec]) => [path.match(re), view, sec]).find(([m]) => m);
  current?.onUnmount?.();
  current = null;
  section = match ? match[2] : '';
  chrome();
  if (path !== lastPath) main.classList.add('loading');
  let view;
  try {
    view = match ? await match[1](match[0].slice(1).filter((x) => x !== undefined), query) : notFound();
  } catch (e) {
    console.error(e);
    view = document.createElement('div'); view.className = 'view';
    view.innerHTML = html`<div class="empty">${icon('paw', 'big')}<h2>No se pudo cargar esta página</h2><p>${e.message || 'Revise su conexión e intente de nuevo.'}</p><button class="btn primary" onclick="location.reload()">Reintentar</button></div>`.__raw;
  }
  if (t !== token) { view?.onUnmount?.(); return; }
  main.classList.remove('loading');
  if (!view) return; // la vista redirigió
  main.replaceChildren(view);
  current = view;
  view.onMount?.();
  if (path !== lastPath) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
  lastPath = path;
  const h = view.querySelector('h1');
  document.title = (h && path !== '/' ? h.textContent.trim() + ' · ' : '') + 'Mascoticas';
}
function notFound() {
  const d = document.createElement('div'); d.className = 'view';
  d.innerHTML = html`<div class="empty">${icon('paw', 'big')}<h2>Esta página no existe</h2><p>Puede que el enlace esté incompleto.</p><a class="btn primary" href="#/">Ir al inicio</a></div>`.__raw;
  return d;
}

// Corazones de favoritos en cualquier parte de la página.
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-fav]');
  if (!b) return;
  e.preventDefault();
  try {
    const on = await db.toggleFavorite(b.dataset.fav);
    state.favs = on ? [...new Set([...state.favs, b.dataset.fav])] : state.favs.filter((x) => x !== b.dataset.fav);
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    const label = b.querySelector('span'); if (label) label.textContent = on ? 'En favoritos' : 'Guardar';
    toast(on ? 'Guardada en favoritos' : 'Quitada de favoritos');
  } catch (err) { toast(err.message, 'error'); }
});

// Si falta la miniatura de una foto, se muestra la foto completa.
document.addEventListener('error', (e) => {
  const i = e.target;
  if (i.tagName === 'IMG' && i.dataset.full && i.getAttribute('src') !== i.dataset.full) i.src = i.dataset.full;
}, true);

// Instalación como app (PWA).
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; wireInstall(); });
function wireInstall() {
  const b = $('#install'); if (!b) return;
  b.hidden = !installEvt;
  b.onclick = async () => { installEvt?.prompt(); installEvt = null; b.hidden = true; };
}
if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) navigator.serviceWorker.register('sw.js').catch(() => {});

// Enlaces que llegan desde los correos de Supabase (confirmar cuenta, cambiar contraseña):
// Supabase ya los leyó al arrancar; aquí se limpia la dirección y se avisa qué pasó.
{
  const h = location.hash;
  if (/(^#|&)(access_token|error|error_description)=/.test(h)) {
    const err = /error_description=([^&]*)/.exec(h);
    const signup = /type=signup/.test(h);
    try { history.replaceState(null, '', location.pathname + location.search + '#/'); } catch { location.hash = '/'; }
    if (err) {
      const why = decodeURIComponent(err[1].replace(/\+/g, ' '));
      setTimeout(() => toast(/expired|invalid/i.test(why) ? 'Ese enlace ya venció. Pida uno nuevo.' : 'No se pudo usar ese enlace. Pida uno nuevo.', 'error'), 300);
    } else if (signup) setTimeout(() => toast('Su correo quedó confirmado. Le damos la bienvenida.'), 300);
  }
  if (db.takeRecovery()) { try { history.replaceState(null, '', location.pathname + location.search + '#/nueva-clave'); } catch { location.hash = '/nueva-clave'; } }
}

db.onAuth(async () => { await refreshSession(); render(); });
window.addEventListener('hashchange', render);
await refreshSession();
render();
