-- Joni's Mahjong — base de datos del modo Online (Supabase)
-- Pégalo entero en Supabase → SQL Editor → New query → Run. Se puede ejecutar varias veces.

-- Perfiles: uno por usuario registrado. Nadie juega online hasta que el admin lo aprueba.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text not null default 'Jugador',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  is_admin boolean not null default false,
  balance numeric(12, 2) not null default 1000,
  last_refill date,
  games_played int not null default 0,
  games_won int not null default 0,
  created_at timestamptz not null default now()
);

-- Al registrarse, crear su perfil en estado "pendiente"
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Salas
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  host uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'finished')),
  -- [{ "user_id": uuid | null, "name": text, "bot": "facil" | "medio" | "dificil" | null }] × 4
  seats jsonb not null,
  -- { totalHands, minPoints, stake, mode: "points" | "pot", botLevel, turnSeconds }
  settings jsonb not null,
  version int not null default 0,
  result jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Estado completo de la partida (con las manos de todos y el muro).
-- Solo lo lee el servidor (clave secreta). Los jugadores reciben su vista por la API.
create table if not exists public.room_state (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  state jsonb not null,
  version int not null default 0,
  deadline timestamptz,
  -- Relojes: banco de tiempo, avisos y descalificados por asiento
  clock jsonb
);
alter table public.room_state add column if not exists clock jsonb;

-- Movimientos de dinero ficticio
create table if not exists public.money_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  room_id uuid references public.rooms (id) on delete set null,
  amount numeric(12, 2) not null,
  reason text not null,
  created_at timestamptz not null default now()
);

-- ¿El usuario actual está aprobado? (función aparte para evitar recursión en las políticas)
create or replace function public.is_approved()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'approved');
$$;

-- Seguridad por filas
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_state enable row level security;
alter table public.money_ledger enable row level security;

drop policy if exists "perfil propio" on public.profiles;
create policy "perfil propio" on public.profiles for select using (auth.uid() = id);

drop policy if exists "aprobados ven perfiles" on public.profiles;
create policy "aprobados ven perfiles" on public.profiles for select using (public.is_approved());

-- Los jugadores aprobados ven las salas (necesario para el tiempo real); los cambios van por la API.
drop policy if exists "aprobados ven salas" on public.rooms;
create policy "aprobados ven salas" on public.rooms for select using (public.is_approved());

drop policy if exists "mis movimientos" on public.money_ledger;
create policy "mis movimientos" on public.money_ledger for select using (auth.uid() = user_id);

-- room_state: sin políticas → ningún cliente puede leerlo ni escribirlo.

-- Tiempo real: avisar a los jugadores cuando cambia su sala
do $$
begin
  if not exists (
    select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;
end $$;

-- Permisos de la API (por si el proyecto no los concede automáticamente)
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select on public.profiles, public.rooms, public.money_ledger to authenticated;
grant execute on function public.is_approved() to authenticated;
