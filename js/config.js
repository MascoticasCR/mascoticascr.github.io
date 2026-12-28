// Configuración de Mascoticas.
// Mientras estos dos valores estén vacíos, la página funciona en MODO DEMOSTRACIÓN:
// los datos son de ejemplo y se guardan solo en el navegador de cada persona.
// Para activar cuentas reales, pegue aquí los datos de su proyecto de Supabase
// (Project Settings → API). La "anon key" es pública por diseño: la seguridad
// la dan las reglas del archivo supabase/schema.sql.
export const CONFIG = {
  SUPABASE_URL: 'https://pvbersmffftijfzyluub.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_NQl5CsudnbhVpltPiWwvBw_1tSS0F8b',
  // Dirección pública para los enlaces y códigos QR. Vacía = la dirección donde se abre la página.
  // Si algún día la página pasa a un dominio propio, se puede fijar aquí (termina en /).
  PUBLIC_URL: 'https://mascoticascr.github.io/',
  // Solo para la vista previa privada en Claude. En la página real queda en false.
  PREVIEW: false,
};
