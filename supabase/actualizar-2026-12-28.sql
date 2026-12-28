-- Mascoticas · anuncios importados con permiso de un refugio o de quien los publicó.
-- Solo se cargan desde el panel de Supabase; nadie puede ponerse "fuente" desde la página.

alter table public.pets
  add column if not exists source_name text check (source_name is null or char_length(source_name) <= 120),
  add column if not exists source_url text check (source_url is null or source_url ~ '^https?://'),
  add column if not exists source_contact text check (source_contact is null or char_length(source_contact) <= 200),
  add column if not exists expires_at timestamptz not null default 'infinity';

create index if not exists pets_expires on public.pets (expires_at);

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

drop trigger if exists pets_protect_source on public.pets;
create trigger pets_protect_source
  before insert or update on public.pets
  for each row execute function public.protect_pet_source();
