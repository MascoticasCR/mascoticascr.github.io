// Portada, guías y normas.
import { db } from './db.js';
import { html, el, $, timeAgo } from './util.js';
import { icon, petCard, lostCard, pageHead } from './ui.js';
import { mountDeck } from './deck.js';
import { compat } from './match.js';
import { state } from './state.js';
import { likePet } from './views-adopt.js';

export async function Home() {
  // Cada bloque se pide aparte: si uno falla, la portada igual abre con lo demás.
  const res = await Promise.allSettled([db.listPets(), db.listLost(), db.stats(), db.listUpdates(3)]);
  const val = (i, alt) => (res[i].status === 'fulfilled' && res[i].value) || alt;
  const [pets, lost, stats, updates] = [val(0, []), val(1, []), val(2, {}), val(3, [])];
  const caida = res[0].status === 'rejected' || res[1].status === 'rejected';
  const me = db.userId();
  const prefs = state.prefs;
  const fresh = pets.filter((p) => p.status === 'disponible');
  // Con el test hecho, el mazo de la portada empieza por las que más combinan.
  const deckPets = (prefs
    ? fresh.map((p) => ({ p, s: compat(p, prefs)?.score ?? 0 })).sort((a, b) => b.s - a.s).map((x) => x.p)
    : fresh).filter((p) => p.owner_id !== me).slice(0, 12);
  const v = el(html`
    ${caida ? html`<div class="sin-datos" role="alert"><p><b>No pudimos cargar las publicaciones.</b> Si su mascota se perdió, los primeros pasos están en las guías y se pueden leer ya.</p><div class="row"><a class="btn primary sm" href="#/guias">Ver qué hacer</a><button class="btn ghost sm" type="button" id="reintentar">Reintentar</button></div></div>` : ''}
    <section class="hero">
      <div class="hero-copy">
        <h1>Hay una mascotica esperando por usted.</h1>
        <p class="lead">Adopción responsable y avisos de mascotas perdidas en todo Costa Rica. Gratis, sin fines de lucro y sin venta de animales.</p>
        <nav class="doors" aria-label="Qué desea hacer">
          <a class="door" href="#/adoptar">${icon('heart')}<span><b>Quiero adoptar</b><small>${stats.available ? `${stats.available} ${stats.available === 1 ? 'mascota busca' : 'mascotas buscan'} hogar hoy` : 'Vea quién busca hogar'}</small></span></a>
          <a class="door" href="#/publicar">${icon('plus')}<span><b>Doy en adopción</b><small>Publique y elija usted a la familia</small></span></a>
          <a class="door alert" href="#/reportar">${icon('bell')}<span><b>Perdí o encontré una mascota</b><small>Avise a su comunidad en minutos</small></span></a>
        </nav>
      </div>
      <div class="hero-deck">
        <div id="deck" class="deck"></div>
        ${prefs
          ? html`<p class="deck-hint">Primero las que más combinan con usted. <a class="link" href="#/match">Cambiar mis respuestas</a></p>`
          : html`<a class="match-cta" href="#/match">${icon('match')}<span><b>¿Con quién hace match?</b><small>Ocho preguntas y verá su compatibilidad con cada mascota</small></span></a>`}
      </div>
    </section>

    ${lost.length ? html`<section class="band">
      <div class="band-head"><h2>Avisos recientes de mascotas perdidas</h2><a class="link" href="#/perdidas">Ver todos los avisos</a></div>
      <div class="lost-row">${lost.slice(0, 6).map((r) => lostCard(r))}</div>
    </section>` : ''}

    ${fresh.length ? html`<section class="band">
      <div class="band-head"><h2>Recién publicadas</h2><a class="link" href="#/adoptar">Ver el catálogo</a></div>
      <div class="grid-pets">${fresh.slice(0, 8).map((p) => petCard(p, state.favs, p.owner_id === me ? null : prefs))}</div>
    </section>` : ''}

    <section class="band how">
      <h2>Cómo funciona una adopción aquí</h2>
      <ol class="steps">
        <li><b>Encuentre.</b> Haga el test de match para ver primero las que combinan con su vida, o filtre por provincia, tamaño y edad y deslice las tarjetas.</li>
        <li><b>Cuente quién es.</b> Llene una sola vez un cuestionario corto sobre su casa, su tiempo y su experiencia. Nadie le pide sus ingresos.</li>
        <li><b>Espere la respuesta.</b> Quien cuida a la mascota lee su solicitud y decide. Si la acepta, se abre un chat privado entre ustedes.</li>
        <li><b>Conózcanse y adopte.</b> Coordinen una visita. Después, cuente cómo le va a su mascota para animar a otras familias.</li>
      </ol>
    </section>

    <section class="band trust">
      <h2>Hecha para que confiar sea fácil</h2>
      <ul class="trust-list">
        <li>${icon('shield')}<div><b>Rescatistas verificados</b><p>Las organizaciones revisadas llevan una insignia visible en cada publicación.</p></div></li>
        <li>${icon('check')}<div><b>Quien publica decide</b><p>Cada solicitud llega con el cuestionario de adopción. No hay entregas a ciegas.</p></div></li>
        <li>${icon('chat')}<div><b>Su teléfono es suyo</b><p>En adopciones se conversa por el chat interno, y solo después de un match.</p></div></li>
        <li>${icon('flag')}<div><b>Aquí no se venden animales</b><p>Cualquier publicación sospechosa se reporta con un clic y se revisa.</p></div></li>
      </ul>
    </section>

    ${updates.length ? html`<section class="band">
      <div class="band-head"><h2>Finales felices</h2>${stats.adopted ? html`<p class="muted">${stats.adopted} ${stats.adopted === 1 ? 'adopción completada' : 'adopciones completadas'}${stats.reunited ? `, ${stats.reunited} ${stats.reunited === 1 ? 'mascota de vuelta' : 'mascotas de vuelta'} en casa` : ''}</p>` : ''}</div>
      <div class="happy">${updates.map((u) => html`<figure>
        <img src="${u.photo || u.pet?.photos?.[0] || ''}" alt="" loading="lazy">
        <figcaption><b>${u.pet?.name || 'Mascota adoptada'}</b><p>${u.body}</p><span class="muted small">${u.author?.name || ''}, ${timeAgo(u.created_at)}</span></figcaption>
      </figure>`)}</div>
    </section>` : ''}

    <section class="band callout">
      <div><h2>¿Es rescatista o tiene un albergue?</h2>
      <p>Cree una cuenta de organización, publique todos sus animales y reciba solicitudes ya filtradas. Pida la insignia de verificación cuando tenga su perfil listo.</p></div>
      <a class="btn sun" href="#/entrar?modo=registro&tipo=organizacion">Crear cuenta de organización</a>
    </section>`);
  $('#reintentar', v)?.addEventListener('click', () => location.reload());
  v.onMount = () => mountDeck($('#deck', v), deckPets, {
    onLike: likePet,
    prefs,
    emptyTpl: deckPets.length
      ? html`<div class="deck-empty"><p>Esas eran ${prefs ? 'las que más combinan con usted' : 'las más recientes'}. En el catálogo hay más.</p><a class="btn primary" href="#/adoptar">Ver el catálogo completo</a></div>`
      : html`<div class="deck-empty"><p>${caida ? 'Aquí van las mascotas en adopción. Ahora no se pudieron cargar.' : 'Todavía no hay mascotas publicadas. La primera puede ser la suya.'}</p><a class="btn primary" href="#/publicar">Dar en adopción</a></div>`,
  });
  return v;
}

export async function Guides() {
  const g = (title, items) => html`<details class="guide"><summary>${title}</summary><ul>${items.map((i) => html`<li>${i}</li>`)}</ul></details>`;
  return el(html`
    ${pageHead('Guías', 'Lo esencial, sin rodeos, para adoptar bien y para actuar rápido si una mascota se pierde.')}
    <div class="prose">
    <h2>Si su mascota se perdió</h2>
    ${g('Las primeras horas: qué hacer y en qué orden', [
      'Recorra a pie las cuadras cercanas llamándola con voz tranquila. Muchas mascotas aparecen cerca de donde se perdieron, y los gatos asustados suelen esconderse y quedarse callados.',
      'Publique el aviso aquí con una foto clara, la zona exacta y un teléfono. Descargue el afiche y compártalo en los grupos de WhatsApp y Facebook de su barrio.',
      'Avise a las veterinarias, pulperías y guardas de la zona. Deje el afiche impreso donde pasa gente.',
      'Deje afuera algo con su olor: su cama, una cobija o ropa suya.',
      'Revise cada día los avisos de mascotas encontradas en su provincia.',
    ])}
    ${g('Cuidado con las estafas', [
      'No pague rescates ni "gastos de envío" por adelantado. Pida una foto actual de la mascota antes de moverse.',
      'Guarde un detalle que solo usted conozca (una mancha, una cicatriz) para confirmar que quien llama realmente la tiene.',
      'Para la entrega, reúnase en un lugar público y vaya con alguien.',
    ])}
    <h2>Si encontró una mascota</h2>
    ${g('Cómo ayudarla a volver a su casa', [
      'Acérquese despacio. Si puede resguardarla, ofrézcale agua y un lugar tranquilo.',
      'Revise si tiene placa y pregunte en una veterinaria cercana si pueden revisarle el microchip.',
      'Publique el aviso como "Encontrada" con foto y zona. No publique todos los detalles: quien la reclame debe poder describirla.',
      'Si no aparece su familia y usted no puede quedársela, contacte a un rescatista antes de darla en adopción.',
    ])}
    <h2>Antes de adoptar</h2>
    ${g('Preguntas que conviene hacerse', [
      '¿Todas las personas de la casa están de acuerdo? ¿El contrato de alquiler lo permite?',
      '¿Quién la cuida cuando usted viaja o trabaja hasta tarde?',
      'Un perro puede vivir más de 12 años y un gato más de 15. ¿Su plan de vida le hace espacio?',
      'Alimento, vacunas, desparasitación y emergencias son gastos fijos. Tenga un monto reservado cada mes.',
    ])}
    ${g('Los primeros días en casa', [
      'Dele tiempo. Es normal que coma poco, se esconda o duerma mucho la primera semana.',
      'Mantenga una rutina estable de comida, paseo y descanso.',
      'Llévela a control veterinario en las primeras dos semanas.',
      'Si algo no funciona, hable con quien se la entregó antes de tomar una decisión. Nunca la abandone.',
    ])}
    <h2>Si va a dar en adopción</h2>
    ${g('Cómo publicar un perfil que funcione', [
      'Use fotos con luz natural, a la altura de la mascota, donde se le vean los ojos. La primera foto decide casi todo.',
      'Cuente su carácter con ejemplos: "se duerme a los pies", "ladra con el timbre". La honestidad evita devoluciones.',
      'Diga con claridad qué necesita: patio cerrado, casa sin gatos, alguien con tiempo.',
      'Lea el cuestionario de cada solicitante y converse antes de entregar. Usted decide.',
    ])}
    </div>`);
}

export async function Rules() {
  return el(html`
    ${pageHead('Normas y privacidad', 'Reglas cortas para que esto siga siendo un lugar seguro para los animales y para las personas.')}
    <div class="prose">
    <h2>Normas de la comunidad</h2>
    <ul>
      <li><b>No se venden animales.</b> Aquí solo hay adopciones. Un rescatista puede pedir que se cubran gastos veterinarios ya realizados (castración, vacunas) si lo dice con claridad en la publicación; cualquier otro cobro se considera venta y se elimina.</li>
      <li><b>Información verdadera.</b> Fotos reales y actuales, y datos honestos sobre salud y carácter.</li>
      <li><b>Sin cría ni montas.</b> No se permiten publicaciones para reproducción.</li>
      <li><b>Respeto.</b> Quien publica decide a quién entrega; quien solicita merece una respuesta amable.</li>
      <li><b>Reporte lo sospechoso.</b> Cada publicación tiene un botón para reportarla. Las cuentas que incumplan se suspenden.</li>
    </ul>
    <h2>Seguridad al conocerse</h2>
    <ul>
      <li>Reúnase en un lugar público o acompañado en la primera visita.</li>
      <li>Nunca pague por adelantado ni comparta contraseñas o códigos.</li>
      <li>Si algo le incomoda, no continúe y repórtelo.</li>
    </ul>
    <h2>Qué datos guardamos y para qué</h2>
    <ul>
      <li><b>Cuenta:</b> su correo y contraseña (cifrada) para entrar. El correo no se muestra a nadie.</li>
      <li><b>Perfil público:</b> nombre, provincia y la descripción que usted escriba.</li>
      <li><b>Cuestionario de adopción:</b> es privado. Solo lo recibe la persona u organización a la que usted envía una solicitud.</li>
      <li><b>Test de match:</b> sus respuestas se guardan solo en su dispositivo, salvo que usted ya tenga cuestionario de adopción: ahí lo mantienen al día. La compatibilidad se calcula en su navegador.</li>
      <li><b>Su ubicación:</b> el botón «Cerca de mí» la usa para ordenar los avisos y no la guarda. En un aviso, solo se publica el punto que usted marque.</li>
      <li><b>Avisos de mascotas perdidas:</b> el teléfono de contacto que usted escriba ahí sí es público, porque de eso depende que la mascota vuelva. Puede cerrar el aviso cuando quiera.</li>
      <li>No vendemos datos, no mostramos publicidad y no usamos rastreadores. El mapa usa OpenStreetMap.</li>
    </ul>
    <p>Puede pedir que se borre su cuenta y sus datos en cualquier momento, según la Ley 8968 de Protección de la Persona frente al Tratamiento de sus Datos Personales.</p>
    <h2>Bienestar animal</h2>
    <p>En Costa Rica el maltrato y el abandono de animales están sancionados por la Ley 7451 de Bienestar de los Animales y su reforma, la Ley 9458. Las denuncias se presentan ante SENASA (Servicio Nacional de Salud Animal).</p>
    <p class="muted">Mascoticas es un proyecto sin fines de lucro. No es parte de las adopciones ni las garantiza: conecta a las personas y da herramientas para decidir bien.</p>
    </div>`);
}
