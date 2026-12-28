// Compatibilidad entre una persona y una mascota, y parecido entre avisos de mascotas
// perdidas y encontradas. Todo se calcula en el navegador: no se guarda ni se envía.

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/* ------------------------------------------------------------ Compatibilidad */
export const PREF_KEYS = ['species', 'housing', 'outdoor', 'hours_alone', 'kids', 'other_pets_kind', 'activity', 'experience', 'tenure'];
export const SHARED_KEYS = ['housing', 'outdoor', 'hours_alone', 'kids', 'other_pets_kind', 'activity', 'experience'];
const ENERGY_BY_AGE = { cachorro: 'alta', joven: 'alta', adulto: 'media', senior: 'baja' };
export const energyOf = (p) => p?.energy || ENERGY_BY_AGE[p?.age_group] || 'media';
export const hasPrefs = (q) => !!q && PREF_KEYS.filter((k) => q[k]).length >= 4;
export const LEVEL = { alta: 'Gran combinación', media: 'Buena combinación', baja: 'Piénselo bien' };
export const levelOf = (score) => (score >= 80 ? 'alta' : score >= 60 ? 'media' : 'baja');

// Devuelve { score, level, why } o null si no hay respuestas suficientes.
// "why" explica el puntaje: ok (a favor), warn (a considerar), no (en contra).
export function compat(p, q) {
  if (!p || !hasPrefs(q)) return null;
  let score = 86;
  const why = [];
  const ok = (text) => { why.push({ kind: 'ok', text }); score += 3; };
  const warn = (text, d) => { why.push({ kind: 'warn', text }); score -= d; };
  const no = (text, d) => { why.push({ kind: 'no', text }); score -= d; };
  const dog = p.species === 'perro';
  const e = energyOf(p);

  if (q.species && q.species !== 'cualquiera' && p.species !== 'otro' && q.species !== p.species) {
    no(q.species === 'perro' ? 'Usted busca un perro' : 'Usted busca un gato', 45);
  }

  if (q.kids && q.kids !== 'no') {
    if (p.good_with_kids) ok('Se lleva bien con niños');
    else if (q.kids === 'menores_6') no('No está acostumbrado a niños pequeños', 35);
    else no('No está acostumbrado a niños', 25);
  }

  const others = q.other_pets_kind;
  if (others === 'perros' || others === 'ambos') {
    if (p.good_with_dogs) ok('Convive con perros'); else no('En su casa hay perros y no convive con ellos', 30);
  }
  if (others === 'gatos' || others === 'ambos') {
    if (p.good_with_cats) ok('Convive con gatos'); else no('En su casa hay gatos y no convive con ellos', 30);
  }

  if (dog) {
    if (p.size === 'grande' && q.outdoor === 'sin_patio') {
      if (q.housing === 'apartamento') no('Es grande: en un apartamento sin patio le faltaría espacio', 22);
      else warn('Es grande: sin patio necesitará paseos largos', 10);
    } else if (p.size === 'grande' && (q.outdoor === 'patio_cerrado' || q.housing === 'finca')) {
      ok('Tendrá espacio para correr');
    }
    if (q.outdoor === 'patio_abierto') warn('Un patio sin cerrar es riesgo de fuga', 5);
  }

  if (q.hours_alone === '>8') {
    if (p.age_group === 'cachorro') no('Un cachorro no debería pasar más de 8 horas solo', 25);
    else if (dog) warn(e === 'alta' ? 'Con tanta energía, tantas horas solo le pesan' : 'Pasaría muchas horas solo', e === 'alta' ? 16 : 9);
  } else if (q.hours_alone === '<4' && dog) {
    ok('Tendrá compañía casi todo el día');
  }

  if (q.activity) {
    const gap = { tranquila: 0, activa: 1, muy_activa: 2 }[q.activity] - { baja: 0, media: 1, alta: 2 }[e];
    if (dog) {
      if (gap === 0) ok(e === 'baja' ? 'Los dos disfrutan la calma' : e === 'alta' ? 'Tiene la energía para acompañarle' : 'Su ritmo de vida va con el suyo');
      else if (gap === -2) no('Necesita mucha más actividad de la que usted describe', 22);
      else if (gap === -1) warn('Pide un poco más de actividad que su rutina', 7);
      else warn('Es más tranquilo que usted: quizá no le siga el ritmo', 3);
    } else if (gap === -2) {
      warn('Es muy juguetón: pide ratos de juego todos los días', 4);
    }
  }

  if (q.experience === 'primera') {
    if (p.special_needs) warn('Sus cuidados especiales piden algo de experiencia', 10);
    if (p.age_group === 'cachorro') warn('Un cachorro pide paciencia y entrenamiento', 5);
    else if (!p.special_needs && (p.age_group === 'adulto' || p.age_group === 'senior')) ok('Un adulto es buena compañía para empezar');
  }
  if (q.tenure === 'alquilada') warn('Confirme con su casero que se permiten mascotas', 4);

  score = Math.max(5, Math.min(99, Math.round(score)));
  const level = levelOf(score);
  const order = level === 'alta' ? { ok: 0, warn: 1, no: 2 } : { no: 0, warn: 1, ok: 2 };
  why.sort((a, b) => order[a.kind] - order[b.kind]);
  return { score, level, why };
}

/* ------------------------------------------------- Perdidas y encontradas */
const COLORS = [
  [/negr/, 'negro'], [/blanc/, 'blanco'], [/(cafe|marron|chocolate)/, 'cafe'], [/(gris|plomo|plateado)/, 'gris'],
  [/(dorad|amarill|rubi|canela|crema|beige|miel|arena)/, 'claro'], [/(atigrad|rayad)/, 'atigrado'],
  [/(mancha|pint|moteado)/, 'manchas'], [/(tricolor|calico|carey)/, 'tricolor'], [/(naranja|anaranjad|rojiz|colorad)/, 'naranja'],
];
function colorsOf(r) {
  const t = norm(r.color).replace(/ojos?\s+\S+/g, ' ');
  return new Set(COLORS.filter(([re]) => re.test(t)).map(([, k]) => k));
}
export const hasPoint = (r) => r && r.lat != null && r.lng != null && r.lat !== '' && r.lng !== '';
export function km(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
const SIZE_I = { pequeno: 0, mediano: 1, grande: 2 };
const dayOf = (s) => new Date(String(s).slice(0, 10) + 'T12:00:00').getTime();

// ¿Podrían ser la misma mascota? Compara un aviso de perdida con uno de encontrada.
// "days" es cuántos días después de perderse fue encontrada (negativo si antes).
export function lookalike(a, b) {
  if (!a || !b || a.id === b.id || a.kind === b.kind || a.species !== b.species) return null;
  if (a.status !== 'activa' || b.status !== 'activa') return null;
  const lost = a.kind === 'perdida' ? a : b, found = lost === a ? b : a;
  const days = Math.round((dayOf(found.event_date) - dayOf(lost.event_date)) / 864e5);
  if (!(days >= -2 && days <= 60)) return null;
  const sexA = a.sex || 'desconocido', sexB = b.sex || 'desconocido';
  if (sexA !== 'desconocido' && sexB !== 'desconocido' && sexA !== sexB) return null;

  let place, dist = null, sameCanton = false;
  if (hasPoint(a) && hasPoint(b)) {
    dist = km(a, b);
    if (dist > 30) return null;
    place = dist <= 1 ? 1 : dist <= 3 ? 0.85 : dist <= 7 ? 0.65 : dist <= 15 ? 0.4 : 0.2;
  } else if (a.province === b.province && a.canton && b.canton && norm(a.canton) === norm(b.canton)) {
    place = 0.7; sameCanton = true;
  } else if (a.province === b.province) {
    place = 0.35;
  } else return null;

  const time = days <= 3 ? 1 : days <= 10 ? 0.8 : days <= 30 ? 0.6 : 0.4;
  const size = a.size && b.size ? [1, 0.6, 0.2][Math.abs(SIZE_I[a.size] - SIZE_I[b.size])] : 0.7;
  const ca = colorsOf(a), cb = colorsOf(b);
  let color = 0.7, colorHit = false;
  if (ca.size && cb.size) {
    const inter = [...ca].filter((c) => cb.has(c)).length;
    colorHit = inter > 0;
    color = colorHit ? 0.45 + 0.55 * inter / new Set([...ca, ...cb]).size : 0.05;
  }
  const score = place * 0.4 + time * 0.2 + size * 0.15 + color * 0.25;
  if (score < 0.55) return null;
  return { score, dist, days, sameCanton, sameSize: !!(a.size && b.size && a.size === b.size), colorHit, strong: score >= 0.78 };
}

export function lookalikes(r, all, max = 4) {
  return all
    .map((o) => ({ r: o, m: lookalike(r, o) }))
    .filter((x) => x.m)
    .sort((x, y) => y.m.score - x.m.score)
    .slice(0, max);
}
