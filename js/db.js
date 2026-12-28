// Capa de datos. Una sola interfaz (db) con dos motores:
//  - Supabase (cuentas reales), cuando js/config.js tiene las llaves.
//  - Local (modo demostración), con datos de ejemplo guardados en este navegador.
import { CONFIG } from './config.js';
import { seed } from './seed.js';
import { loadScript, blobToDataURL } from './util.js';

export const isDemo = !(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);

const FAVKEY = 'mascoticas-favs';
const anonFavs = {
  get() { try { return JSON.parse(localStorage.getItem(FAVKEY)) || []; } catch { return []; } },
  set(v) { try { localStorage.setItem(FAVKEY, JSON.stringify(v)); } catch { /* sin almacenamiento */ } },
};
const OPEN = ['disponible', 'en_proceso'];
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function petMatches(p, f) {
  for (const k of ['species', 'size', 'age_group', 'sex', 'province']) if (f[k] && p[k] !== f[k]) return false;
  if (f.q) { const q = norm(f.q); if (!norm([p.name, p.breed, p.description, p.canton, p.province].join(' ')).includes(q)) return false; }
  return true;
}
function lostMatches(r, f) {
  for (const k of ['kind', 'species', 'province']) if (f[k] && r[k] !== f[k]) return false;
  if (!f.all && r.status !== 'activa') return false;
  return true;
}
const PET_FIELDS = ['name', 'species', 'sex', 'size', 'age_group', 'energy', 'breed', 'province', 'canton', 'description', 'photos', 'vaccinated', 'sterilized', 'dewormed', 'good_with_kids', 'good_with_dogs', 'good_with_cats', 'special_needs', 'status'];
const LOST_FIELDS = ['kind', 'pet_name', 'species', 'sex', 'size', 'color', 'description', 'photo', 'province', 'canton', 'zone', 'lat', 'lng', 'event_date', 'contact_name', 'contact_phone', 'status'];
const PROFILE_FIELDS = ['name', 'province', 'canton', 'bio', 'avatar_url'];
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));

/* ---------------------------------------------------------------- Local */
function makeLocal() {
  const KEY = 'mascoticas-demo-v2';
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch { /* corrupto */ }
  if (!S || !S.pets) S = seed();
  const persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch { throw new Error('Este navegador no tiene espacio para guardar más datos de demostración. Quite alguna foto o reinicie la demostración.'); }
  };
  const id = () => crypto.randomUUID();
  const now = () => new Date().toISOString();
  const need = () => { if (!S.session) throw new Error('Inicie sesión para continuar.'); return S.session; };
  const prof = (pid) => S.profiles.find((p) => p.id === pid) || null;
  const withOwner = (p) => p && ({ ...p, owner: prof(p.owner_id) });
  const fullApp = (a) => { const p = S.pets.find((x) => x.id === a.pet_id); return { ...a, pet: p ? { ...p } : null, adopter: prof(a.adopter_id), owner: prof(a.owner_id) }; };
  const listeners = new Set();
  const emit = () => listeners.forEach((f) => f());
  const subs = new Map();
  const sha = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const byNew = (a, b) => b.created_at.localeCompare(a.created_at);

  return {
    ready: Promise.resolve(),
    userId: () => S.session,
    onAuth: (f) => listeners.add(f),
    async signUp({ email, password, name, account_type }) {
      email = email.toLowerCase();
      if (S.users.some((u) => u.email === email)) throw new Error('Ya existe una cuenta con ese correo.');
      const uid = id();
      S.users.push({ id: uid, email, pass: await sha(password) });
      S.profiles.push({ id: uid, name, account_type: account_type === 'organizacion' ? 'organizacion' : 'persona', verified: false, province: '', canton: '', bio: '', avatar_url: '', created_at: now() });
      S.session = uid; persist(); emit();
      return { needsConfirm: false };
    },
    async signIn({ email, password }) {
      const u = S.users.find((x) => x.email === email.toLowerCase());
      if (!u || u.pass !== await sha(password)) throw new Error('Correo o contraseña incorrectos.');
      S.session = u.id; persist(); emit();
    },
    async demoLogin(pid) { S.session = pid; persist(); emit(); },
    async signOut() { S.session = null; persist(); emit(); },
    async resetPassword() { throw new Error('En modo demostración no se envían correos.'); },
    async updatePassword() { throw new Error('En modo demostración no hay contraseñas que cambiar.'); },
    takeRecovery: () => false,
    resetDemo() { try { localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ } S = seed(); emit(); },

    async getProfile(pid) { return prof(pid); },
    async saveProfile(patch) { Object.assign(prof(need()), pick(patch, PROFILE_FIELDS)); persist(); },
    async getForm() { return S.forms[need()] || null; },
    async saveForm(data) { S.forms[need()] = data; persist(); },

    // Devuelve una página de resultados; la lista trae .total con el total de la búsqueda.
    async listPets(f = {}, { limit = 300, offset = 0 } = {}) {
      const nowIso = now();
      const all = S.pets.filter((p) => (f.owner_id ? p.owner_id === f.owner_id : true) && (f.anyStatus ? true : OPEN.includes(p.status) && !(p.expires_at && p.expires_at < nowIso)) && petMatches(p, f)).sort(byNew);
      const page = all.slice(offset, offset + limit).map(withOwner);
      page.total = all.length;
      return page;
    },
    async getPet(pid) { return withOwner(S.pets.find((p) => p.id === pid)); },
    async getPetsByIds(ids) { return S.pets.filter((p) => ids.includes(p.id)).map(withOwner); },
    async savePet(data, pid) {
      const uid = need();
      if (pid) { const p = S.pets.find((x) => x.id === pid && x.owner_id === uid); if (!p) throw new Error('No se encontró la publicación.'); Object.assign(p, pick(data, PET_FIELDS)); persist(); return p.id; }
      const p = { id: id(), owner_id: uid, status: 'disponible', created_at: now(), ...pick(data, PET_FIELDS) };
      S.pets.push(p); persist(); return p.id;
    },
    async deletePet(pid) {
      const uid = need();
      S.pets = S.pets.filter((p) => !(p.id === pid && p.owner_id === uid));
      S.applications = S.applications.filter((a) => a.pet_id !== pid);
      persist();
    },

    async listFavorites() { return S.session ? S.favorites.filter((f) => f.user_id === S.session).map((f) => f.pet_id) : anonFavs.get(); },
    async toggleFavorite(pid) {
      if (!S.session) { const l = anonFavs.get(); const on = !l.includes(pid); anonFavs.set(on ? [...l, pid] : l.filter((x) => x !== pid)); return on; }
      const i = S.favorites.findIndex((f) => f.user_id === S.session && f.pet_id === pid);
      if (i >= 0) S.favorites.splice(i, 1); else S.favorites.push({ user_id: S.session, pet_id: pid });
      persist(); return i < 0;
    },

    async apply(pid, message) {
      const uid = need(); const p = S.pets.find((x) => x.id === pid);
      if (!p) throw new Error('La mascota ya no está publicada.');
      if (p.owner_id === uid) throw new Error('No puede solicitar su propia publicación.');
      if (S.applications.some((a) => a.pet_id === pid && a.adopter_id === uid)) throw new Error('Ya envió una solicitud para esta mascota.');
      if (!S.forms[uid]) throw new Error('Complete primero su cuestionario de adopción.');
      const a = { id: id(), pet_id: pid, adopter_id: uid, owner_id: p.owner_id, message, questionnaire: S.forms[uid], status: 'pendiente', created_at: now() };
      S.applications.push(a); persist(); return a.id;
    },
    async myApplications() {
      const uid = need();
      return { sent: S.applications.filter((a) => a.adopter_id === uid).sort(byNew).map(fullApp), received: S.applications.filter((a) => a.owner_id === uid).sort(byNew).map(fullApp) };
    },
    async getApplication(aid) { const uid = need(); const a = S.applications.find((x) => x.id === aid && (x.adopter_id === uid || x.owner_id === uid)); return a ? fullApp(a) : null; },
    async myApplicationFor(pid) { return S.session ? S.applications.find((a) => a.pet_id === pid && a.adopter_id === S.session) || null : null; },
    async setApplicationStatus(aid, status) {
      const uid = need(); const a = S.applications.find((x) => x.id === aid);
      if (!a) throw new Error('No se encontró la solicitud.');
      if (uid === a.adopter_id && status !== 'retirada') throw new Error('Acción no permitida.');
      if (uid !== a.adopter_id && uid !== a.owner_id) throw new Error('Acción no permitida.');
      a.status = status;
      const p = S.pets.find((x) => x.id === a.pet_id);
      if (p && uid === a.owner_id) p.status = petStatusAfter(status, S.applications.filter((x) => x.pet_id === p.id), p.status);
      persist();
    },

    async listMessages(aid) { return S.messages.filter((m) => m.application_id === aid).sort((a, b) => a.created_at.localeCompare(b.created_at)); },
    async sendMessage(aid, body) {
      const m = { id: id(), application_id: aid, sender_id: need(), body, created_at: now() };
      S.messages.push(m); persist(); (subs.get(aid) || []).forEach((f) => f(m)); return m;
    },
    subscribeMessages(aid, cb) { const l = subs.get(aid) || []; l.push(cb); subs.set(aid, l); return () => subs.set(aid, (subs.get(aid) || []).filter((f) => f !== cb)); },

    async listLost(f = {}) { return S.lost.filter((r) => (f.user_id ? r.user_id === f.user_id : true) && lostMatches(r, f)).sort(byNew); },
    async getLost(lid) { return S.lost.find((r) => r.id === lid) || null; },
    async saveLost(data, lid) {
      const uid = need();
      if (lid) { const r = S.lost.find((x) => x.id === lid && x.user_id === uid); if (!r) throw new Error('No se encontró el aviso.'); Object.assign(r, pick(data, LOST_FIELDS)); persist(); return r.id; }
      const r = { id: id(), user_id: uid, status: 'activa', created_at: now(), ...pick(data, LOST_FIELDS) };
      S.lost.push(r); persist(); return r.id;
    },

    async flag(target_type, target_id, reason) { S.flags.push({ id: id(), reporter_id: need(), target_type, target_id, reason, created_at: now() }); persist(); },

    async listUpdates(limit = 6) {
      return S.updates.slice().sort(byNew).slice(0, limit).map((u) => { const p = S.pets.find((x) => x.id === u.pet_id); return { ...u, pet: p ? pick(p, ['id', 'name', 'photos', 'species']) : null, author: prof(u.author_id) }; });
    },
    async addUpdate(pet_id, body, photo) { S.updates.push({ id: id(), pet_id, author_id: need(), body, photo, created_at: now() }); persist(); },

    async stats() {
      return { available: S.pets.filter((p) => OPEN.includes(p.status)).length, adopted: S.pets.filter((p) => p.status === 'adoptado').length, lostActive: S.lost.filter((r) => r.status === 'activa').length, reunited: S.lost.filter((r) => r.status === 'resuelta').length };
    },
    async uploadPhoto(blob) { return blobToDataURL(blob); },
  };
}

// Estado de la mascota según lo que decide quien la publica.
function petStatusAfter(appStatus, appsOfPet, current) {
  if (appStatus === 'completada') return 'adoptado';
  if (appStatus === 'aceptada') return 'en_proceso';
  if (current === 'adoptado') return current;
  return appsOfPet.some((a) => a.status === 'aceptada') ? 'en_proceso' : 'disponible';
}

/* ------------------------------------------------------------- Supabase */
const AUTH_ERRORS = [
  [/invalid login credentials/i, 'Correo o contraseña incorrectos.'],
  [/already registered|already been registered/i, 'Ya existe una cuenta con ese correo.'],
  [/email not confirmed/i, 'Confirme su correo antes de entrar. Revise su bandeja de entrada.'],
  [/password should be at least/i, 'La contraseña debe tener al menos 6 caracteres.'],
  [/rate limit|too many/i, 'Demasiados intentos. Espere unos minutos.'],
  [/duplicate key.*applications/i, 'Ya envió una solicitud para esta mascota.'],
  [/row-level security/i, 'No tiene permiso para hacer esto.'],
  [/failed to fetch|network|load failed|abort/i, 'No hay respuesta del servidor. Revise su internet e intente de nuevo.'],
  [/different from the old password|same.?password/i, 'La contraseña nueva debe ser distinta de la anterior.'],
  [/weak.?password|password is known/i, 'Esa contraseña es muy fácil de adivinar. Pruebe con otra.'],
  [/auth session missing|jwt expired/i, 'Su sesión venció. Entre de nuevo.'],
];
const tr = (msg) => (AUTH_ERRORS.find(([re]) => re.test(msg)) || [0, msg])[1];

async function makeSupabase() {
  await loadScript('vendor/supabase.js');
  // Si la base no contesta una lectura en 10 segundos, se corta para poder avisar. Lo que escribe nunca se corta.
  const conLimite = (url, opt = {}) => {
    const m = (opt.method || 'GET').toUpperCase();
    if (m !== 'GET' && m !== 'HEAD') return fetch(url, opt);
    const c = new AbortController();
    const reloj = setTimeout(() => c.abort(), 10000);
    if (opt.signal) { if (opt.signal.aborted) c.abort(); else opt.signal.addEventListener('abort', () => c.abort(), { once: true }); }
    return fetch(url, { ...opt, signal: c.signal }).finally(() => clearTimeout(reloj));
  };
  const sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { global: { fetch: conLimite } });
  let user = null;
  const listeners = new Set();
  const ok = ({ data, error }) => { if (error) throw new Error(tr(error.message)); return data; };
  const need = () => { if (!user) throw new Error('Inicie sesión para continuar.'); return user.id; };
  const PUB = 'id,name,account_type,verified,avatar_url,province,canton,bio,created_at';
  const PET = `*, owner:profiles!owner_id(${PUB})`;
  const APP = `*, pet:pets(*), adopter:profiles!adopter_id(${PUB}), owner:profiles!owner_id(${PUB})`;
  const redirect = location.origin + location.pathname;
  // Si la persona llega desde el correo de "Olvidé mi contraseña", hay que pedirle la nueva.
  let recovery = /type=recovery/.test(location.hash);

  const ready = sb.auth.getSession().then(({ data }) => { user = data.session?.user || null; });
  sb.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') recovery = true;
    const prev = user?.id; user = session?.user || null;
    if (prev !== user?.id) listeners.forEach((f) => f());
  });

  return {
    ready,
    userId: () => user?.id || null,
    onAuth: (f) => listeners.add(f),
    async signUp({ email, password, name, account_type }) {
      const d = ok(await sb.auth.signUp({ email, password, options: { data: { name, account_type }, emailRedirectTo: redirect } }));
      if (d.user && d.user.identities && d.user.identities.length === 0) throw new Error('Ya existe una cuenta con ese correo.');
      return { needsConfirm: !d.session };
    },
    async signIn({ email, password }) { ok(await sb.auth.signInWithPassword({ email, password })); },
    async signOut() { await sb.auth.signOut(); },
    async resetPassword(email) { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: redirect })); },
    async updatePassword(password) { ok(await sb.auth.updateUser({ password })); },
    takeRecovery() { const r = recovery; recovery = false; return r && !!user; },

    async getProfile(pid) { return ok(await sb.from('profiles').select(PUB).eq('id', pid).maybeSingle()); },
    async saveProfile(patch) { ok(await sb.from('profiles').update(pick(patch, PROFILE_FIELDS)).eq('id', need())); },
    async getForm() { const r = ok(await sb.from('adopter_forms').select('data').eq('user_id', need()).maybeSingle()); return r?.data || null; },
    async saveForm(data) { ok(await sb.from('adopter_forms').upsert({ user_id: need(), data, updated_at: new Date().toISOString() })); },

    // Devuelve una página de resultados; la lista trae .total con el total de la búsqueda.
    async listPets(f = {}, { limit = 300, offset = 0 } = {}) {
      let q = sb.from('pets').select(PET, { count: 'exact' }).order('created_at', { ascending: false }).range(offset, offset + limit - 1);
      if (f.owner_id) q = q.eq('owner_id', f.owner_id);
      if (!f.anyStatus) q = q.in('status', OPEN).gt('expires_at', new Date().toISOString());
      for (const k of ['species', 'size', 'age_group', 'sex', 'province']) if (f[k]) q = q.eq(k, f[k]);
      const text = String(f.q || '').replace(/[,()%*\\:"'.]/g, ' ').replace(/\s+/g, ' ').trim();
      if (text) q = q.or(['name', 'breed', 'description', 'canton', 'province'].map((c) => `${c}.ilike.%${text}%`).join(','));
      const { data, error, count } = await q;
      if (error) throw new Error(tr(error.message));
      data.total = count ?? data.length;
      return data;
    },
    async getPet(pid) { return ok(await sb.from('pets').select(PET).eq('id', pid).maybeSingle()); },
    async getPetsByIds(ids) { return ids.length ? ok(await sb.from('pets').select(PET).in('id', ids)) : []; },
    async savePet(data, pid) {
      const uid = need();
      if (pid) { ok(await sb.from('pets').update(pick(data, PET_FIELDS)).eq('id', pid).eq('owner_id', uid)); return pid; }
      return ok(await sb.from('pets').insert({ ...pick(data, PET_FIELDS), owner_id: uid }).select('id').single()).id;
    },
    async deletePet(pid) { ok(await sb.from('pets').delete().eq('id', pid).eq('owner_id', need())); },

    async listFavorites() {
      if (!user) return anonFavs.get();
      return ok(await sb.from('favorites').select('pet_id').eq('user_id', user.id)).map((r) => r.pet_id);
    },
    async toggleFavorite(pid) {
      if (!user) { const l = anonFavs.get(); const on = !l.includes(pid); anonFavs.set(on ? [...l, pid] : l.filter((x) => x !== pid)); return on; }
      const ex = ok(await sb.from('favorites').select('pet_id').eq('user_id', user.id).eq('pet_id', pid));
      if (ex.length) { ok(await sb.from('favorites').delete().eq('user_id', user.id).eq('pet_id', pid)); return false; }
      ok(await sb.from('favorites').insert({ user_id: user.id, pet_id: pid })); return true;
    },

    async apply(pid, message) {
      const uid = need();
      const pet = ok(await sb.from('pets').select('owner_id').eq('id', pid).maybeSingle());
      if (!pet) throw new Error('La mascota ya no está publicada.');
      if (pet.owner_id === uid) throw new Error('No puede solicitar su propia publicación.');
      const form = await this.getForm();
      if (!form) throw new Error('Complete primero su cuestionario de adopción.');
      return ok(await sb.from('applications').insert({ pet_id: pid, adopter_id: uid, owner_id: pet.owner_id, message, questionnaire: form }).select('id').single()).id;
    },
    async myApplications() {
      const uid = need();
      const all = ok(await sb.from('applications').select(APP).order('created_at', { ascending: false }));
      return { sent: all.filter((a) => a.adopter_id === uid), received: all.filter((a) => a.owner_id === uid) };
    },
    async getApplication(aid) { need(); return ok(await sb.from('applications').select(APP).eq('id', aid).maybeSingle()); },
    async myApplicationFor(pid) { return user ? ok(await sb.from('applications').select('id,status').eq('pet_id', pid).eq('adopter_id', user.id).maybeSingle()) : null; },
    async setApplicationStatus(aid, status) {
      const uid = need();
      const a = ok(await sb.from('applications').update({ status }).eq('id', aid).select('pet_id,owner_id').single());
      if (a.owner_id !== uid) return;
      const apps = ok(await sb.from('applications').select('status').eq('pet_id', a.pet_id));
      const pet = ok(await sb.from('pets').select('status').eq('id', a.pet_id).single());
      ok(await sb.from('pets').update({ status: petStatusAfter(status, apps, pet.status) }).eq('id', a.pet_id));
    },

    async listMessages(aid) { return ok(await sb.from('messages').select('*').eq('application_id', aid).order('created_at')); },
    async sendMessage(aid, body) { return ok(await sb.from('messages').insert({ application_id: aid, sender_id: need(), body }).select('*').single()); },
    subscribeMessages(aid, cb) {
      const ch = sb.channel('chat-' + aid)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `application_id=eq.${aid}` }, (p) => cb(p.new))
        .subscribe();
      return () => sb.removeChannel(ch);
    },

    async listLost(f = {}) {
      let q = sb.from('lost_reports').select('*').order('created_at', { ascending: false }).limit(300);
      if (f.user_id) q = q.eq('user_id', f.user_id);
      if (!f.all) q = q.eq('status', 'activa');
      for (const k of ['kind', 'species', 'province']) if (f[k]) q = q.eq(k, f[k]);
      return ok(await q);
    },
    async getLost(lid) { return ok(await sb.from('lost_reports').select('*').eq('id', lid).maybeSingle()); },
    async saveLost(data, lid) {
      const uid = need();
      if (lid) { ok(await sb.from('lost_reports').update(pick(data, LOST_FIELDS)).eq('id', lid).eq('user_id', uid)); return lid; }
      return ok(await sb.from('lost_reports').insert({ ...pick(data, LOST_FIELDS), user_id: uid }).select('id').single()).id;
    },

    async flag(target_type, target_id, reason) { ok(await sb.from('flags').insert({ reporter_id: need(), target_type, target_id, reason })); },

    async listUpdates(limit = 6) { return ok(await sb.from('pet_updates').select('*, pet:pets(id,name,photos,species), author:profiles!author_id(id,name)').order('created_at', { ascending: false }).limit(limit)); },
    async addUpdate(pet_id, body, photo) { ok(await sb.from('pet_updates').insert({ pet_id, author_id: need(), body, photo })); },

    async stats() {
      const count = async (table, col, vals) => { const { count: c, error } = await sb.from(table).select('id', { count: 'exact', head: true }).in(col, vals); if (error) throw new Error(tr(error.message)); return c || 0; };
      const [available, adopted, lostActive, reunited] = await Promise.all([count('pets', 'status', OPEN), count('pets', 'status', ['adoptado']), count('lost_reports', 'status', ['activa']), count('lost_reports', 'status', ['resuelta'])]);
      return { available, adopted, lostActive, reunited };
    },
    // Sube la foto y, al lado, su miniatura (foto-t.jpg) para el catálogo.
    async uploadPhoto(blob, thumb) {
      const base = `${need()}/${crypto.randomUUID()}`;
      const opts = { contentType: 'image/jpeg', cacheControl: '31536000' };
      ok(await sb.storage.from('fotos').upload(base + '.jpg', blob, opts));
      if (thumb) await sb.storage.from('fotos').upload(base + '-t.jpg', thumb, opts); // si falla, se usa la foto completa
      return sb.storage.from('fotos').getPublicUrl(base + '.jpg').data.publicUrl;
    },
  };
}

export const db = isDemo ? makeLocal() : await makeSupabase();
await db.ready;
