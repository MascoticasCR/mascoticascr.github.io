// Datos de ejemplo para el modo demostración. No se usan cuando Supabase está configurado.

function art(species, fur, bg, spot) {
  const eyes = '<circle cx="82" cy="100" r="6" fill="#1b1b2b"/><circle cx="118" cy="100" r="6" fill="#1b1b2b"/><circle cx="84" cy="98" r="2" fill="#fff"/><circle cx="120" cy="98" r="2" fill="#fff"/>';
  const dog = `<ellipse cx="56" cy="92" rx="19" ry="36" fill="${spot}" transform="rotate(16 56 92)"/><ellipse cx="144" cy="92" rx="19" ry="36" fill="${spot}" transform="rotate(-16 144 92)"/><circle cx="100" cy="104" r="50" fill="${fur}"/><ellipse cx="100" cy="124" rx="24" ry="19" fill="#fff" opacity=".85"/>${eyes}<ellipse cx="100" cy="116" rx="8" ry="6" fill="#1b1b2b"/><path d="M100 122v8m0 0c-4 5-10 5-12 1m12-1c4 5 10 5 12 1" stroke="#1b1b2b" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  const cat = `<path d="M56 96 60 46l34 24zM144 96l-4-50-34 24z" fill="${fur}"/><path d="M64 80l2-22 16 12zM136 80l-2-22-16 12z" fill="${spot}"/><circle cx="100" cy="106" r="48" fill="${fur}"/>${eyes}<path d="M95 114h10l-5 6z" fill="#e8798a"/><path d="M100 120c-3 6-9 6-11 2m11-2c3 6 9 6 11 2M70 112H48m22 8-20 6m80-14h22m-22 8 20 6" stroke="#1b1b2b" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="${bg}"/><circle cx="100" cy="210" r="70" fill="${fur}"/>${species === 'gato' ? cat : dog}</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

export function seed() {
  const ago = (days) => new Date(Date.now() - days * 864e5).toISOString();
  const day = (days) => { const d = new Date(Date.now() - days * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const profiles = [
    { id: 'demo-rescate', name: 'Rescate Patitas (ejemplo)', account_type: 'organizacion', verified: true, province: 'Heredia', canton: 'San Rafael', bio: 'Organización de ejemplo para mostrar cómo se ve un rescatista verificado.', avatar_url: '', created_at: ago(200) },
    { id: 'demo-persona', name: 'Marcela (ejemplo)', account_type: 'persona', verified: false, province: 'San José', canton: 'Desamparados', bio: 'Perfil de ejemplo de una persona que da en adopción.', avatar_url: '', created_at: ago(90) },
    { id: 'demo-adoptante', name: 'Andrés (ejemplo)', account_type: 'persona', verified: false, province: 'Cartago', canton: 'La Unión', bio: '', avatar_url: '', created_at: ago(30) },
  ];
  const P = (id, owner, name, species, sex, size, age, energy, breed, province, canton, fur, bg, spot, d, description, extra = {}) => ({
    id, owner_id: owner, name, species, sex, size, age_group: age, energy, breed, province, canton, description,
    photos: [art(species, fur, bg, spot)], vaccinated: true, sterilized: true, dewormed: true,
    good_with_kids: true, good_with_dogs: true, good_with_cats: false, special_needs: '', status: 'disponible', created_at: ago(d), ...extra,
  });
  const pets = [
    P('p1', 'demo-rescate', 'Canela', 'perro', 'hembra', 'mediano', 'adulto', 'baja', 'Zaguate', 'Heredia', 'San Rafael', '#c98a4b', '#ffd45e', '#8a5a2b', 1, 'Tranquila y muy apegada. Camina bien con correa y le encanta echarse al sol. Llegó al rescate después de vivir en la calle.'),
    P('p2', 'demo-rescate', 'Milo', 'gato', 'macho', 'pequeno', 'joven', 'alta', 'Doméstico pelo corto', 'Heredia', 'Barva', '#f2a65a', '#bcd9f5', '#fff3e0', 2, 'Curioso y juguetón. Usa arenero y convive con otros gatos.', { good_with_cats: true, good_with_dogs: false }),
    P('p3', 'demo-persona', 'Luna', 'perro', 'hembra', 'pequeno', 'cachorro', 'alta', 'Zaguate', 'San José', 'Desamparados', '#3d3a4a', '#ffc7b8', '#6c6880', 3, 'Cachorra de tres meses, rescatada de una camada abandonada. Tiene sus primeras vacunas.', { sterilized: false }),
    P('p4', 'demo-rescate', 'Bruno', 'perro', 'macho', 'grande', 'adulto', 'alta', 'Cruce de labrador', 'Alajuela', 'Grecia', '#e8c98a', '#a9dcc0', '#c9a55f', 5, 'Noble y con mucha energía. Necesita patio cerrado y paseos diarios.'),
    P('p5', 'demo-rescate', 'Nube', 'gato', 'hembra', 'pequeno', 'adulto', 'baja', 'Doméstico pelo largo', 'Cartago', 'Paraíso', '#f4f1ee', '#c9b8ef', '#d9d2cb', 6, 'Reservada al principio, cariñosa cuando toma confianza. Ideal para un hogar tranquilo.', { good_with_kids: false, good_with_cats: true, good_with_dogs: false }),
    P('p6', 'demo-persona', 'Toby', 'perro', 'macho', 'mediano', 'senior', 'baja', 'Zaguate', 'San José', 'Tibás', '#9a8f86', '#ffe08a', '#6f665f', 8, 'Tiene nueve años y mucha calma. Su familia se fue del país y busca dónde pasar sus años dorados.', { special_needs: 'Dieta para adulto mayor.' }),
    P('p7', 'demo-rescate', 'Kiara', 'perro', 'hembra', 'grande', 'joven', 'alta', 'Cruce de pastor', 'Guanacaste', 'Liberia', '#b0733c', '#b8e0f0', '#3d2c1e', 10, 'Atenta, aprende rápido y ya responde a su nombre. Convive con otros perros.'),
    P('p8', 'demo-rescate', 'Simón', 'gato', 'macho', 'mediano', 'adulto', 'media', 'Doméstico atigrado', 'Puntarenas', 'Esparza', '#8a8f98', '#ffd0a6', '#5f646c', 12, 'Conversador y muy comelón. Está en proceso con una familia.', { status: 'en_proceso', good_with_cats: true }),
    P('p9', 'demo-rescate', 'Frijol', 'perro', 'macho', 'pequeno', 'adulto', 'media', 'Zaguate', 'Limón', 'Pococí', '#4a3528', '#d5ecb0', '#7a5a45', 45, 'Fue adoptado y hoy vive feliz en Guápiles.', { status: 'adoptado' }),
  ];
  // l1 y l5 son casi seguro el mismo perro; l3 y l6 se parecen. Sirven para ver «¿Será esta?».
  const lost = [
    { id: 'l1', user_id: 'demo-persona', kind: 'perdida', pet_name: 'Rocky', species: 'perro', sex: 'macho', size: 'mediano', color: 'Café con pecho blanco', description: 'Se asustó con la pólvora y salió corriendo. Lleva collar rojo con placa.', photo: art('perro', '#a8713a', '#ffb3a3', '#fff'), province: 'San José', canton: 'Desamparados', zone: 'Cerca del parque de San Rafael Abajo', lat: 9.889, lng: -84.07, event_date: day(1), contact_name: 'Marcela', contact_phone: '', status: 'activa', created_at: ago(1) },
    { id: 'l5', user_id: 'demo-rescate', kind: 'encontrada', pet_name: '', species: 'perro', sex: 'macho', size: 'mediano', color: 'Café con el pecho blanco', description: 'Estaba asustado debajo de un carro. Tiene collar rojo, pero sin placa. Está a salvo en casa.', photo: art('perro', '#a8713a', '#bcd9f5', '#fff'), province: 'San José', canton: 'Desamparados', zone: 'Frente a la plaza de deportes de San Rafael Abajo', lat: 9.8935, lng: -84.0665, event_date: day(0), contact_name: 'Rescate Patitas', contact_phone: '', status: 'activa', created_at: ago(0.1) },
    { id: 'l2', user_id: 'demo-rescate', kind: 'encontrada', pet_name: '', species: 'gato', sex: 'desconocido', size: 'pequeno', color: 'Blanca con manchas grises', description: 'Apareció en el corredor de una casa. Es mansa y parece tener dueño.', photo: art('gato', '#f1efec', '#bcd9f5', '#9aa0a8'), province: 'Heredia', canton: 'San Rafael', zone: 'Calle Hernández, cerca de la iglesia', lat: 10.012, lng: -84.1, event_date: day(2), contact_name: 'Rescate Patitas', contact_phone: '', status: 'activa', created_at: ago(2) },
    { id: 'l6', user_id: 'demo-adoptante', kind: 'encontrada', pet_name: '', species: 'gato', sex: 'desconocido', size: 'pequeno', color: 'Negra con una mancha blanca en el pecho', description: 'Llegó a mi patio y no se deja agarrar. La estoy alimentando.', photo: art('gato', '#2b2a33', '#c9b8ef', '#4a4856'), province: 'San José', canton: 'Curridabat', zone: 'Granadilla, cerca del parque', lat: 9.917, lng: -84.03, event_date: day(3), contact_name: 'Andrés', contact_phone: '', status: 'activa', created_at: ago(3) },
    { id: 'l3', user_id: 'demo-persona', kind: 'perdida', pet_name: 'Mía', species: 'gato', sex: 'hembra', size: 'pequeno', color: 'Negra, ojos amarillos', description: 'Salió por una ventana. Es tímida, por favor no la persiga: avise.', photo: art('gato', '#2b2a33', '#ffe08a', '#4a4856'), province: 'Cartago', canton: 'La Unión', zone: 'Residencial en Tres Ríos', lat: 9.907, lng: -83.987, event_date: day(4), contact_name: 'Marcela', contact_phone: '', status: 'activa', created_at: ago(4) },
    { id: 'l4', user_id: 'demo-rescate', kind: 'perdida', pet_name: 'Max', species: 'perro', sex: 'macho', size: 'grande', color: 'Dorado', description: 'Apareció a dos cuadras gracias a un vecino que vio el aviso.', photo: art('perro', '#e2b765', '#a9dcc0', '#c99a45'), province: 'Alajuela', canton: 'Grecia', zone: 'Barrio San Roque', lat: 10.073, lng: -84.313, event_date: day(12), contact_name: 'Rescate Patitas', contact_phone: '', status: 'resuelta', created_at: ago(12) },
  ];
  const form = { housing: 'casa', tenure: 'propia', outdoor: 'patio_cerrado', hours_alone: '4-8', experience: 'he_tenido', other_pets_kind: 'ninguna', other_pets: '', kids: 'no', activity: 'activa', household_agrees: true, vet_plan: 'Veterinaria del barrio; presupuesto mensual reservado.', if_moves: 'Se va conmigo.', ref_name: '', ref_phone: '', commit_sterilize: true, commit_no_abandon: true, commit_followup: true };
  return {
    session: null, users: [], profiles, pets, lost, favorites: [], flags: [],
    forms: { 'demo-adoptante': form },
    applications: [
      { id: 'a1', pet_id: 'p9', adopter_id: 'demo-adoptante', owner_id: 'demo-rescate', message: 'Tengo patio cerrado y trabajo desde la casa.', questionnaire: form, status: 'completada', created_at: ago(40) },
      { id: 'a2', pet_id: 'p1', adopter_id: 'demo-adoptante', owner_id: 'demo-rescate', message: 'Canela se parece mucho a la perrita con la que crecí. Me encantaría conocerla.', questionnaire: form, status: 'pendiente', created_at: ago(0.2) },
    ],
    messages: [],
    updates: [{ id: 'u1', pet_id: 'p9', author_id: 'demo-adoptante', body: 'Frijol ya tiene su cama favorita y sale a caminar todas las mañanas.', photo: art('perro', '#4a3528', '#d5ecb0', '#7a5a45'), created_at: ago(20) }],
  };
}
