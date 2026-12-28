-- Mascoticas · esquema de base de datos para Supabase
-- Cómo usarlo: Supabase → SQL Editor → New query → pegar TODO este archivo → Run.
-- Se ejecuta una sola vez en un proyecto nuevo.

-- ───────────────────────────── Tablas ─────────────────────────────

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  account_type text not null default 'persona' check (account_type in ('persona', 'organizacion')),
  province text,
  canton text,
  bio text check (bio is null or char_length(bio) <= 600),
  avatar_url text,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

-- Cuestionario de adopción: privado, solo lo ve su dueño.
-- Quien publica una mascota recibe una copia dentro de cada solicitud.
create table public.adopter_forms (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  species text not null check (species in ('perro', 'gato', 'otro')),
  sex text not null check (sex in ('macho', 'hembra', 'desconocido')),
  size text not null check (size in ('pequeno', 'mediano', 'grande')),
  age_group text not null check (age_group in ('cachorro', 'joven', 'adulto', 'senior')),
  energy text check (energy in ('baja', 'media', 'alta')),
  breed text,
  province text not null,
  canton text,
  description text not null check (char_length(description) <= 2000),
  photos text[] not null default '{}' check (array_length(photos, 1) between 1 and 4),
  vaccinated boolean not null default false,
  sterilized boolean not null default false,
  dewormed boolean not null default false,
  good_with_kids boolean not null default false,
  good_with_dogs boolean not null default false,
  good_with_cats boolean not null default false,
  special_needs text,
  status text not null default 'disponible' check (status in ('disponible', 'en_proceso', 'adoptado')),
  -- Anuncios importados con permiso (ver actualizar-2026-12-28.sql). Solo desde el panel.
  source_name text check (source_name is null or char_length(source_name) <= 120),
  source_url text check (source_url is null or source_url ~ '^https?://'),
  source_contact text check (source_contact is null or char_length(source_contact) <= 200),
  expires_at timestamptz not null default 'infinity',
  created_at timestamptz not null default now()
);
create index pets_expires on public.pets (expires_at);
create index pets_status_created on public.pets (status, created_at desc);
create index pets_owner on public.pets (owner_id);

create table public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  pet_id uuid not null references public.pets(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, pet_id)
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets(id) on delete cascade,
  adopter_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  message text check (message is null or char_length(message) <= 1500),
  questionnaire jsonb not null,
  status text not null default 'pendiente' check (status in ('pendiente', 'aceptada', 'rechazada', 'completada', 'retirada')),
  created_at timestamptz not null default now(),
  unique (pet_id, adopter_id),
  check (adopter_id <> owner_id)
);
create index applications_owner on public.applications (owner_id);
create index applications_adopter on public.applications (adopter_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index messages_app on public.messages (application_id, created_at);

create table public.lost_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('perdida', 'encontrada')),
  pet_name text,
  species text not null check (species in ('perro', 'gato', 'otro')),
  sex text not null default 'desconocido' check (sex in ('macho', 'hembra', 'desconocido')),
  size text check (size in ('pequeno', 'mediano', 'grande')),
  color text,
  description text check (description is null or char_length(description) <= 1500),
  photo text,
  province text not null,
  canton text,
  zone text not null,
  lat double precision,
  lng double precision,
  event_date date not null,
  contact_name text not null,
  contact_phone text not null,
  status text not null default 'activa' check (status in ('activa', 'resuelta')),
  created_at timestamptz not null default now()
);
create index lost_status_created on public.lost_reports (status, created_at desc);

-- Reportes de publicaciones sospechosas. Solo se leen desde el panel de Supabase.
create table public.flags (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('pet', 'lost', 'profile')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 3 and 1000),
  created_at timestamptz not null default now()
);

-- "Finales felices": novedades después de la adopción.
create table public.pet_updates (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 600),
  photo text,
  created_at timestamptz not null default now()
);

-- ─────────────────────── Funciones y disparadores ───────────────────────

-- Crea el perfil público cuando alguien se registra.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_name text := left(trim(coalesce(new.raw_user_meta_data->>'name', '')), 80);
begin
  if char_length(v_name) < 2 then v_name := 'Usuario'; end if;
  insert into public.profiles (id, name, account_type)
  values (
    new.id, v_name,
    case when new.raw_user_meta_data->>'account_type' = 'organizacion' then 'organizacion' else 'persona' end
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Nadie puede verificarse a sí mismo ni cambiar su tipo de cuenta desde la página.
-- La verificación se cambia solo desde el panel de Supabase (ahí auth.uid() es nulo).
create function public.protect_profile() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null then
    new.verified := old.verified;
    new.account_type := old.account_type;
  end if;
  return new;
end $$;

create or replace function public.protect_pet_source() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.source_name := null; new.source_url := null; new.source_contact := null; new.expires_at := 'infinity';
    else
      new.source_name := old.source_name; new.source_url := old.source_url;
      new.source_contact := old.source_contact; new.expires_at := old.expires_at;
    end if;
  end if;
  return new;
end $$;

create trigger pets_protect_source
  before insert or update on public.pets
  for each row execute function public.protect_pet_source();

create trigger profiles_protect
  before update on public.profiles
  for each row execute function public.protect_profile();

-- En una solicitud solo cambia el estado, y cada parte solo puede lo que le toca:
-- quien adopta puede retirarla; quien publica puede aceptarla, rechazarla o completarla.
create function public.guard_application_update() returns trigger
language plpgsql as $$
begin
  if auth.uid() is null then return new; end if;
  if new.pet_id <> old.pet_id or new.adopter_id <> old.adopter_id or new.owner_id <> old.owner_id
     or new.message is distinct from old.message or new.questionnaire is distinct from old.questionnaire
     or new.created_at <> old.created_at then
    raise exception 'Solo se puede cambiar el estado de la solicitud.';
  end if;
  if new.status = old.status then return new; end if;
  if auth.uid() = old.adopter_id and new.status <> 'retirada' then
    raise exception 'Quien adopta solo puede retirar su solicitud.';
  end if;
  if auth.uid() = old.owner_id and new.status not in ('aceptada', 'rechazada', 'completada') then
    raise exception 'Estado no permitido.';
  end if;
  return new;
end $$;

create trigger applications_guard
  before update on public.applications
  for each row execute function public.guard_application_update();

-- ─────────────────────── Seguridad por filas (RLS) ───────────────────────

alter table public.profiles enable row level security;
alter table public.adopter_forms enable row level security;
alter table public.pets enable row level security;
alter table public.favorites enable row level security;
alter table public.applications enable row level security;
alter table public.messages enable row level security;
alter table public.lost_reports enable row level security;
alter table public.flags enable row level security;
alter table public.pet_updates enable row level security;

-- Permisos de la API. Los proyectos nuevos de Supabase ya no los dan solos;
-- las políticas de abajo siguen decidiendo qué filas ve o cambia cada quien.
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.pets, public.lost_reports, public.pet_updates to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

create policy "perfiles: lectura publica" on public.profiles for select using (true);
create policy "perfiles: editar el propio" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "cuestionario: solo el propio" on public.adopter_forms for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "mascotas: lectura publica" on public.pets for select using (true);
create policy "mascotas: publicar" on public.pets for insert to authenticated with check (owner_id = auth.uid());
create policy "mascotas: editar las propias" on public.pets for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "mascotas: borrar las propias" on public.pets for delete to authenticated using (owner_id = auth.uid());

create policy "favoritos: solo los propios" on public.favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "solicitudes: las ven sus dos partes" on public.applications for select to authenticated
  using (adopter_id = auth.uid() or owner_id = auth.uid());
create policy "solicitudes: enviar" on public.applications for insert to authenticated
  with check (
    adopter_id = auth.uid()
    and status = 'pendiente'
    and owner_id = (select p.owner_id from public.pets p where p.id = pet_id)
    and exists (select 1 from public.pets p where p.id = pet_id and p.status in ('disponible', 'en_proceso'))
  );
create policy "solicitudes: cambiar estado" on public.applications for update to authenticated
  using (adopter_id = auth.uid() or owner_id = auth.uid())
  with check (adopter_id = auth.uid() or owner_id = auth.uid());

-- El chat existe solo cuando la solicitud fue aceptada.
create policy "mensajes: leer los de mis solicitudes" on public.messages for select to authenticated
  using (exists (
    select 1 from public.applications a
    where a.id = application_id and (a.adopter_id = auth.uid() or a.owner_id = auth.uid())
  ));
create policy "mensajes: escribir tras el match" on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.applications a
      where a.id = application_id
        and (a.adopter_id = auth.uid() or a.owner_id = auth.uid())
        and a.status in ('aceptada', 'completada')
    )
  );

create policy "avisos: lectura publica" on public.lost_reports for select using (true);
create policy "avisos: publicar" on public.lost_reports for insert to authenticated with check (user_id = auth.uid());
create policy "avisos: editar los propios" on public.lost_reports for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "avisos: borrar los propios" on public.lost_reports for delete to authenticated using (user_id = auth.uid());

create policy "reportes: enviar" on public.flags for insert to authenticated with check (reporter_id = auth.uid());

create policy "novedades: lectura publica" on public.pet_updates for select using (true);
create policy "novedades: publicar quien adopto o quien publico" on public.pet_updates for insert to authenticated
  with check (
    author_id = auth.uid()
    and (
      exists (select 1 from public.pets p where p.id = pet_id and p.owner_id = auth.uid())
      or exists (
        select 1 from public.applications a
        where a.pet_id = pet_updates.pet_id and a.adopter_id = auth.uid() and a.status = 'completada'
      )
    )
  );

-- ───────────────────────────── Fotos ─────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "fotos: lectura publica" on storage.objects for select using (bucket_id = 'fotos');
create policy "fotos: subir a la carpeta propia" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "fotos: borrar las propias" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ───────────────────────── Chat en tiempo real ─────────────────────────

alter publication supabase_realtime add table public.messages;
