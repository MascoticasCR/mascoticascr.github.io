# Mascoticas

Plataforma costarricense, sin fines de lucro, para **adoptar**, **dar en adopción** y publicar avisos de **mascotas perdidas o encontradas**. Funciona en computadora y en celular, y se puede instalar como app (PWA).

## Qué incluye

- Catálogo con filtros y modo "Descubrir" (tarjetas deslizables).
- Cuentas de persona y de organización, con insignia de rescatista verificado.
- Cuestionario de adopción (sin preguntar ingresos), solicitudes, match y chat privado.
- Avisos de mascotas perdidas y encontradas con mapa (OpenStreetMap) y afiche descargable.
- Favoritos, reportes de publicaciones, "Finales felices", guías y normas.
- Sin rastreadores ni servicios de Google: fuentes, mapa y librerías van dentro del repositorio.

## Estado actual: modo demostración

Mientras `js/config.js` esté vacío, la página usa **datos de ejemplo** que se guardan solo en el navegador de cada visitante. Sirve para probar todo, pero nadie ve lo que publica otra persona. Para tener cuentas reales hay que conectar Supabase (10 minutos, gratis).

## Activar cuentas reales con Supabase

1. Cree una cuenta en [supabase.com](https://supabase.com) y un proyecto nuevo (región más cercana: East US).
2. En **SQL Editor → New query**, pegue todo el contenido de `supabase/schema.sql` y presione **Run**.
3. En **Authentication → URL Configuration**, ponga en *Site URL* la dirección de la página
   (`https://disociadocr.github.io/Mascoticas/`) y agréguela también en *Redirect URLs*.
4. En **Project Settings → API**, copie *Project URL* y la llave *anon public* y péguelas en `js/config.js`.
5. Suba el cambio. La franja de "Modo demostración" desaparece y la página queda con cuentas reales.

La llave *anon* es pública por diseño. Lo que protege los datos son las reglas de seguridad por filas de `schema.sql`. **Nunca** ponga en el repositorio la llave `service_role`.

## Publicar en GitHub Pages

**Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save.**
En uno o dos minutos la página queda en `https://disociadocr.github.io/Mascoticas/`.

## Administración (por ahora, desde el panel de Supabase)

- **Verificar a un rescatista:** Table Editor → `profiles` → poner `verified` en `true`.
- **Revisar reportes:** Table Editor → `flags`. Cada fila indica el tipo (`pet`, `lost`, `profile`) y el id reportado.
- **Borrar una publicación o cuenta:** eliminar la fila en `pets` / `lost_reports`, o el usuario en Authentication → Users.

## Límites conocidos de esta versión

- No hay notificaciones por correo ni push: las respuestas se ven al entrar a "Solicitudes".
- Los enlaces compartidos muestran la vista previa general del sitio, no la foto de cada mascota (limitación de una página estática).
- El plan gratuito de Supabase pausa el proyecto tras una semana sin actividad.
- No hay panel de administración propio todavía.

## Estructura

```
index.html            página única
css/styles.css        estilos
js/config.js          llaves de Supabase (vacío = demostración)
js/db.js              capa de datos (Supabase o local)
js/views-*.js         pantallas
supabase/schema.sql   tablas y reglas de seguridad
sw.js, manifest       instalación como app
vendor/, fonts/       librerías y fuentes alojadas aquí
```

Para probar en su computadora: `python -m http.server` dentro de la carpeta y abrir `http://localhost:8000`.
