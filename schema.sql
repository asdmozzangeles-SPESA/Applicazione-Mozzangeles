-- =====================================================================
--  TORNEO DELLE LEVE · ASD Mozzangeles
--  Database per Supabase (PostgreSQL) · versione 6
--
--  Come si usa: Supabase > il tuo progetto > SQL Editor > New query,
--  incolla tutto questo file e premi "Run". Si può rieseguire in
--  qualsiasi momento senza perdere dati (aggiorna anche tutte le versioni precedenti).
--
--  Novità versione 3
--  - secondo colore delle squadre (teams.color2)
--  - cronometro automatico delle partite (matches.clock_start)
--  - formula della prima fase: gironi o girone unico (info.format)
--    e numero di squadre che passano alla fase finale (info.qualified)
--
--  Novità versione 4 (tanti utenti contemporaneamente)
--  - players.has_photo e teams.has_logo: l'app scarica le foto solo quando servono
--  - aggiornamenti in tempo reale solo per le tabelle leggere (partite, eventi, avvisi, giornate)
--
--  Novità versione 5 (gestionale sul web)
--  - il gestionale è una pagina del sito: gli organizzatori entrano con email
--    e password, la chiave segreta "service_role" non serve più
--  - azzeramento e indisponibilità salvati in un colpo solo
--
--  Novità versione 6 (il gestionale come editor)
--  - testi, colore e sezioni dell'app (info.app)
--  - giocatori mostrati per decisione dell'organizzazione (player_private.forced)
--  - migliore in campo scelto a mano (matches.mvp_id)
--  - punti aggiunti o tolti in classifica (teams.points_adj)
--
--  Chi può fare cosa
--  - Pubblico (app): legge squadre, gironi, giocatori tesserati, partite,
--    eventi, giornate, avvisi e totale voti. Vota tramite cast_vote.
--  - Capitani (app): solo tramite il codice squadra e le funzioni captain_*.
--  - Organizzatori (gestionale): accesso con email e password, e solo se
--    nominati qui con:  select nomina_organizzatore('email@esempio.it');
--
--  Tesseramento in 3 passi
--    1. domanda del capitano dall'app
--    2. verifica dei dati e inserimento sul portale CSI (associazione)
--    3. pagamento della quota
--  Il giocatore diventa "tesserato" (e visibile nell'app) solo dopo il 3.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tabelle
-- ---------------------------------------------------------------------

create table if not exists public.info (
  id            int primary key default 1 check (id = 1),
  announcement  text,
  updated_at    timestamptz not null default now()
);
alter table public.info add column if not exists fee_amount   numeric(8,2) not null default 0;
alter table public.info add column if not exists unavail_open boolean not null default true;
alter table public.info add column if not exists unavail_note text;
alter table public.info add column if not exists slots        text[] not null
  default array['19:30','20:30','21:30','22:30'];
alter table public.info add column if not exists format       text not null default 'gironi';
alter table public.info add column if not exists qualified    int  not null default 2;
do $$ begin
  alter table public.info add constraint info_format_check check (format in ('gironi','unico'));
exception when duplicate_object then null; end $$;
insert into public.info (id) values (1) on conflict do nothing;

create table if not exists public.teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (length(trim(name)) between 1 and 60),
  leva        text,
  color       text not null default '#f5a623',
  logo        text,
  created_at  timestamptz not null default now()
);
alter table public.teams add column if not exists group_name text;   -- girone: "A", "B", ...
alter table public.teams add column if not exists color2     text;   -- secondo colore della squadra
alter table public.teams add column if not exists has_logo   boolean generated always as (logo is not null) stored;

create table if not exists public.team_codes (
  team_id  uuid primary key references public.teams(id) on delete cascade,
  code     text not null unique
);

create table if not exists public.players (
  id            uuid primary key default gen_random_uuid(),
  team_id       uuid not null references public.teams(id) on delete cascade,
  first_name    text not null check (length(trim(first_name)) between 1 and 60),
  last_name     text not null check (length(trim(last_name)) between 1 and 60),
  shirt_number  int  not null check (shirt_number between 0 and 99),
  role          text not null default 'Giocatore',
  photo         text check (photo is null or length(photo) < 400000),
  status        text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at    timestamptz not null default now(),
  unique (team_id, shirt_number)
);

alter table public.players add column if not exists has_photo boolean generated always as (photo is not null) stored;
create index if not exists players_team_idx on public.players(team_id);

create table if not exists public.player_private (
  player_id       uuid primary key references public.players(id) on delete cascade,
  birth_date      date,
  tax_code        text check (tax_code is null or tax_code ~ '^[A-Z0-9]{16}$'),
  medical_expiry  date,
  consent         boolean not null default false,
  consent_at      timestamptz,
  updated_at      timestamptz not null default now()
);
-- passo 2: portale CSI
alter table public.player_private add column if not exists csi_ok      boolean not null default false;
alter table public.player_private add column if not exists csi_number  text;
alter table public.player_private add column if not exists csi_at      date;
-- passo 3: quota
alter table public.player_private add column if not exists paid        boolean not null default false;
alter table public.player_private add column if not exists paid_amount numeric(8,2);
alter table public.player_private add column if not exists paid_at     date;
alter table public.player_private add column if not exists paid_method text;
alter table public.player_private add column if not exists admin_note  text;   -- nota visibile al capitano

create table if not exists public.matches (
  id          uuid primary key default gen_random_uuid(),
  phase       text not null default 'Girone A',
  round       int  not null default 1,
  home_id     uuid not null references public.teams(id) on delete cascade,
  away_id     uuid not null references public.teams(id) on delete cascade,
  kickoff     timestamptz,
  venue       text,
  status      text not null default 'scheduled' check (status in ('scheduled','live','finished')),
  minute      int  not null default 0,
  home_pens   int,
  away_pens   int,
  vote_open   boolean not null default false,
  check (home_id <> away_id)
);
alter table public.matches add column if not exists nominees uuid[];   -- i 4 candidati migliore in campo
-- Cronometro: minuto = minute + minuti trascorsi da clock_start (null = tempo fermo, es. intervallo)
alter table public.matches add column if not exists clock_start timestamptz;

create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  match_id    uuid not null references public.matches(id) on delete cascade,
  team_id     uuid not null references public.teams(id) on delete cascade,
  player_id   uuid references public.players(id) on delete set null,
  assist_id   uuid references public.players(id) on delete set null,
  type        text not null check (type in ('goal','own_goal','yellow','red')),
  minute      int  not null default 0 check (minute between 0 and 150),
  created_at  timestamptz not null default now()
);
create index if not exists events_match_idx on public.events(match_id);

create table if not exists public.votes (
  match_id    uuid not null references public.matches(id) on delete cascade,
  voter       text not null check (length(voter) between 8 and 64),
  player_id   uuid not null references public.players(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (match_id, voter)
);

-- Giornate del torneo (es. lun/mer/ven) con la fase di appartenenza
create table if not exists public.tournament_days (
  day    date primary key,
  phase  text not null default 'Prima fase'
);

-- Indisponibilità delle squadre: slot '*' = tutto il giorno, altrimenti l'orario (es. '20:30')
create table if not exists public.unavailability (
  team_id     uuid not null references public.teams(id) on delete cascade,
  day         date not null references public.tournament_days(day) on delete cascade,
  slot        text not null default '*',
  created_at  timestamptz not null default now(),
  primary key (team_id, day, slot)
);

create or replace view public.vote_totals as
  select match_id, player_id, count(*)::int as votes
  from public.votes
  group by match_id, player_id;

-- Versione 6
alter table public.info    add column if not exists app         jsonb not null default '{}'::jsonb;
alter table public.teams   add column if not exists points_adj  int  not null default 0;
alter table public.teams   add column if not exists points_note text;
alter table public.matches add column if not exists mvp_id      uuid references public.players(id) on delete set null;
alter table public.player_private add column if not exists forced boolean not null default false;

-- ---------------------------------------------------------------------
-- Stato del giocatore sempre coerente con i 3 passi
-- ---------------------------------------------------------------------
create or replace function public._sync_player_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update players set status = case
      when new.forced or (new.csi_ok and new.paid) then 'approved'
      when status = 'rejected'     then 'rejected'
      else 'pending' end
  where id = new.player_id;
  return new;
end $$;

drop trigger if exists sync_player_status on public.player_private;
create trigger sync_player_status
  after insert or update of csi_ok, paid, forced on public.player_private
  for each row execute function public._sync_player_status();

-- ---------------------------------------------------------------------
-- Sicurezza (Row Level Security)
-- ---------------------------------------------------------------------

alter table public.info            enable row level security;
alter table public.teams           enable row level security;
alter table public.team_codes      enable row level security;
alter table public.players         enable row level security;
alter table public.player_private  enable row level security;
alter table public.matches         enable row level security;
alter table public.events          enable row level security;
alter table public.votes           enable row level security;
alter table public.tournament_days enable row level security;
alter table public.unavailability  enable row level security;

drop policy if exists "lettura pubblica" on public.info;
create policy "lettura pubblica" on public.info            for select to anon, authenticated using (true);
drop policy if exists "lettura pubblica" on public.teams;
create policy "lettura pubblica" on public.teams           for select to anon, authenticated using (true);
drop policy if exists "lettura pubblica" on public.matches;
create policy "lettura pubblica" on public.matches         for select to anon, authenticated using (true);
drop policy if exists "lettura pubblica" on public.events;
create policy "lettura pubblica" on public.events          for select to anon, authenticated using (true);
drop policy if exists "lettura pubblica" on public.tournament_days;
create policy "lettura pubblica" on public.tournament_days for select to anon, authenticated using (true);
drop policy if exists "solo approvati" on public.players;
create policy "solo approvati"   on public.players         for select to anon, authenticated using (status = 'approved');

-- Pubblico: sola lettura delle tabelle visibili nell'app
revoke all on
  public.info, public.teams, public.players, public.matches, public.events, public.tournament_days,
  public.team_codes, public.player_private, public.votes, public.unavailability, public.vote_totals
  from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on
  public.info, public.teams, public.players, public.matches, public.events, public.tournament_days,
  public.vote_totals
  to anon, authenticated;

-- ---------------------------------------------------------------------
-- Organizzatori: utenti di Supabase (Authentication > Users) nominati qui.
-- Chi si registra da solo senza essere nominato vede solo ciò che vede
-- il pubblico.
-- ---------------------------------------------------------------------
create table if not exists public.organizers (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  email       text,
  created_at  timestamptz not null default now()
);
alter table public.organizers enable row level security;
revoke all on public.organizers from anon, authenticated;

create or replace function public.is_organizer()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from organizers where user_id = auth.uid())
$$;
revoke all on function public.is_organizer() from public, anon;
grant execute on function public.is_organizer() to authenticated;

-- Da usare SOLO nel SQL Editor (il sito non può chiamarla)
create or replace function public.nomina_organizzatore(p_email text)
returns text language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(trim(p_email));
  if v_id is null then
    raise exception 'Nessun utente con email %. Crealo prima in Authentication > Users > Add user', p_email;
  end if;
  insert into organizers (user_id, email) values (v_id, lower(trim(p_email))) on conflict do nothing;
  return 'Fatto: ' || lower(trim(p_email)) || ' ora può entrare nel gestionale';
end $$;
revoke all on function public.nomina_organizzatore(text) from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['info','teams','team_codes','players','player_private','matches','events',
                           'votes','tournament_days','unavailability'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "organizzatori" on public.%I', t);
    execute format('create policy "organizzatori" on public.%I for all to authenticated
                    using ((select public.is_organizer())) with check ((select public.is_organizer()))', t);
  end loop;
end $$;

-- Sostituisce le indisponibilità delle squadre indicate:
-- p_items = {"<id squadra>": [["2027-05-24","*"],["2027-05-26","20:30"]], ...}
create or replace function public.admin_save_unavailability(p_items jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_team text; v_list jsonb;
begin
  if not is_organizer() then raise exception 'Operazione riservata agli organizzatori'; end if;
  for v_team, v_list in select key, value from jsonb_each(p_items) loop
    delete from unavailability where team_id = v_team::uuid;
    insert into unavailability (team_id, day, slot)
    select v_team::uuid, (x->>0)::date, x->>1 from jsonb_array_elements(v_list) x
    on conflict do nothing;
  end loop;
  return true;
end $$;

-- Azzeramento: o riesce tutto o non cancella niente
create or replace function public.admin_reset(p_kind text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not is_organizer() then raise exception 'Operazione riservata agli organizzatori'; end if;
  if p_kind not in ('risultati','partite','tutto') then raise exception 'Scelta non valida'; end if;
  delete from votes where match_id is not null;
  delete from events where id is not null;
  if p_kind = 'risultati' then
    update matches set status = 'scheduled', minute = 0, clock_start = null, home_pens = null,
                       away_pens = null, nominees = null, vote_open = false, mvp_id = null where id is not null;
    update teams set points_adj = 0, points_note = null where points_adj <> 0 or points_note is not null;
    return true;
  end if;
  delete from matches where id is not null;
  if p_kind = 'tutto' then
    delete from teams where id is not null;              -- con codici, giocatori, dati e indisponibilità
    delete from tournament_days where day is not null;
    update info set announcement = null, unavail_open = true, unavail_note = null,
                    format = 'gironi', qualified = 2, updated_at = now() where id = 1;
  end if;
  return true;
end $$;
revoke all on function public.admin_save_unavailability(jsonb), public.admin_reset(text) from public, anon;
grant execute on function public.admin_save_unavailability(jsonb), public.admin_reset(text) to authenticated;

-- ---------------------------------------------------------------------
-- Funzioni per i capitani e per il voto
-- ---------------------------------------------------------------------

create or replace function public._team_by_code(p_code text)
returns uuid language sql stable security definer set search_path = public as $$
  select team_id from team_codes where code = upper(trim(coalesce(p_code, '')))
$$;

create or replace function public.captain_login(p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare v_team uuid := _team_by_code(p_code); r json;
begin
  if v_team is null then
    perform pg_sleep(1);
    return null;
  end if;
  select json_build_object('id', t.id, 'name', t.name, 'leva', t.leva, 'color', t.color,
                           'color2', t.color2, 'logo', t.logo, 'group_name', t.group_name)
    into r from teams t where t.id = v_team;
  return r;
end $$;

-- Rosa completa con i 3 passi del tesseramento
create or replace function public.captain_players(p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare v_team uuid := _team_by_code(p_code);
begin
  if v_team is null then
    perform pg_sleep(1);
    raise exception 'Codice squadra non valido';
  end if;
  return coalesce((
    select json_agg(json_build_object(
      'id', p.id, 'first_name', p.first_name, 'last_name', p.last_name,
      'shirt_number', p.shirt_number, 'role', p.role, 'photo', p.photo, 'status', p.status,
      'birth_date', pp.birth_date, 'tax_code', pp.tax_code,
      'medical_expiry', pp.medical_expiry, 'consent', coalesce(pp.consent, false),
      'csi_ok', coalesce(pp.csi_ok, false), 'csi_number', pp.csi_number,
      'paid', coalesce(pp.paid, false), 'paid_amount', pp.paid_amount, 'paid_at', pp.paid_at,
      'admin_note', pp.admin_note
    ) order by p.shirt_number)
    from players p left join player_private pp on pp.player_id = p.id
    where p.team_id = v_team), '[]'::json);
end $$;

-- Quota, giornate, fasce orarie e indisponibilità già inserite dalla squadra
create or replace function public.captain_info(p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare v_team uuid := _team_by_code(p_code);
begin
  if v_team is null then
    perform pg_sleep(1);
    raise exception 'Codice squadra non valido';
  end if;
  return json_build_object(
    'fee', (select fee_amount from info where id = 1),
    'unavail_open', (select unavail_open from info where id = 1),
    'unavail_note', (select unavail_note from info where id = 1),
    'slots', (select slots from info where id = 1),
    'days', coalesce((select json_agg(json_build_object('day', day, 'phase', phase) order by day)
                      from tournament_days), '[]'::json),
    'unavailability', coalesce((select json_agg(json_build_object('day', day, 'slot', slot))
                                from unavailability where team_id = v_team), '[]'::json)
  );
end $$;

-- Nuova domanda (senza "id") o modifica (con "id").
-- Dopo l'inserimento sul portale CSI il capitano può cambiare solo numero, ruolo e foto.
create or replace function public.captain_save_player(p_code text, p_player jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_team    uuid := _team_by_code(p_code);
  v_id      uuid := nullif(p_player->>'id', '')::uuid;
  v_num     int  := (p_player->>'shirt_number')::int;
  v_tax     text := nullif(upper(trim(coalesce(p_player->>'tax_code', ''))), '');
  v_locked  boolean := false;
begin
  if v_team is null then
    perform pg_sleep(1);
    raise exception 'Codice squadra non valido';
  end if;

  if v_id is not null then
    select coalesce(pp.csi_ok, false) into v_locked
    from players p left join player_private pp on pp.player_id = p.id
    where p.id = v_id and p.team_id = v_team;
    if not found then raise exception 'Giocatore non trovato in questa squadra'; end if;
  end if;

  if v_locked then
    update players set
      shirt_number = v_num,
      role         = coalesce(nullif(p_player->>'role', ''), role),
      photo        = case when p_player ? 'photo' then nullif(p_player->>'photo', '') else photo end
    where id = v_id and team_id = v_team;
    return v_id;
  end if;

  if not coalesce((p_player->>'consent')::boolean, false) then
    raise exception 'Serve il consenso privacy del giocatore';
  end if;

  if v_id is null then
    insert into players (team_id, first_name, last_name, shirt_number, role, photo)
    values (v_team, trim(p_player->>'first_name'), trim(p_player->>'last_name'), v_num,
            coalesce(nullif(p_player->>'role', ''), 'Giocatore'), nullif(p_player->>'photo', ''))
    returning id into v_id;
  else
    update players set
      first_name   = trim(p_player->>'first_name'),
      last_name    = trim(p_player->>'last_name'),
      shirt_number = v_num,
      role         = coalesce(nullif(p_player->>'role', ''), 'Giocatore'),
      photo        = case when p_player ? 'photo' then nullif(p_player->>'photo', '') else photo end,
      status       = case when status = 'rejected' then 'pending' else status end
    where id = v_id and team_id = v_team;
  end if;

  insert into player_private (player_id, birth_date, tax_code, medical_expiry, consent, consent_at, updated_at)
  values (v_id, nullif(p_player->>'birth_date', '')::date, v_tax,
          nullif(p_player->>'medical_expiry', '')::date, true, now(), now())
  on conflict (player_id) do update set
    birth_date = excluded.birth_date, tax_code = excluded.tax_code,
    medical_expiry = excluded.medical_expiry, consent = true, updated_at = now();

  return v_id;
exception
  when unique_violation then
    raise exception 'Il numero % è già usato da un altro giocatore della squadra', v_num;
  when check_violation then
    raise exception 'Dati non validi: controlla nome e numero di maglia (0-99)';
end $$;

-- Il capitano può ritirare solo domande non ancora inserite sul portale CSI
create or replace function public.captain_delete_player(p_code text, p_player_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_team uuid := _team_by_code(p_code);
begin
  if v_team is null then
    perform pg_sleep(1);
    raise exception 'Codice squadra non valido';
  end if;
  delete from players p
  where p.id = p_player_id and p.team_id = v_team
    and not exists (select 1 from player_private pp where pp.player_id = p.id and (pp.csi_ok or pp.paid or pp.forced));
  return found;
end $$;

-- Indisponibilità: p_items = {"2027-05-24": ["*"], "2027-05-26": ["20:30","21:30"], ...}
-- Una giornata con lista vuota = disponibile. Sostituisce le indisponibilità delle giornate inviate.
create or replace function public.captain_save_unavailability(p_code text, p_items jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_team  uuid := _team_by_code(p_code);
  v_day   text;
  v_slots jsonb;
  v_valid text[];
begin
  if v_team is null then
    perform pg_sleep(1);
    raise exception 'Codice squadra non valido';
  end if;
  if not (select unavail_open from info where id = 1) then
    raise exception 'La raccolta delle indisponibilità è stata chiusa dall''organizzazione';
  end if;
  select slots into v_valid from info where id = 1;

  for v_day, v_slots in select key, value from jsonb_each(coalesce(p_items, '{}'::jsonb)) loop
    if not exists (select 1 from tournament_days where day = v_day::date) then
      raise exception 'La data % non è una giornata del torneo', v_day;
    end if;
    delete from unavailability where team_id = v_team and day = v_day::date;
    if v_slots ? '*' then
      insert into unavailability (team_id, day, slot) values (v_team, v_day::date, '*');
    else
      insert into unavailability (team_id, day, slot)
      select v_team, v_day::date, s from jsonb_array_elements_text(v_slots) s
      where s = any (v_valid)
      on conflict do nothing;
    end if;
  end loop;
  return true;
end $$;

-- Voto migliore in campo: solo tra i candidati scelti dall'organizzazione
create or replace function public.cast_vote(p_match uuid, p_player uuid, p_voter text)
returns boolean language plpgsql security definer set search_path = public as $$
declare m matches%rowtype;
begin
  select * into m from matches where id = p_match;
  if not found or m.status <> 'finished' or not m.vote_open then
    raise exception 'La votazione per questa partita è chiusa';
  end if;
  if m.nominees is null or not (p_player = any (m.nominees)) then
    raise exception 'Puoi votare solo uno dei candidati';
  end if;
  insert into votes (match_id, voter, player_id) values (p_match, p_voter, p_player)
  on conflict do nothing;
  return found;
end $$;

revoke all on function public._team_by_code(text) from public, anon, authenticated;
revoke all on function public._sync_player_status() from public, anon, authenticated;
revoke all on function public.captain_login(text), public.captain_players(text), public.captain_info(text),
  public.captain_save_player(text, jsonb), public.captain_delete_player(text, uuid),
  public.captain_save_unavailability(text, jsonb), public.cast_vote(uuid, uuid, text) from public;
grant execute on function public.captain_login(text), public.captain_players(text), public.captain_info(text),
  public.captain_save_player(text, jsonb), public.captain_delete_player(text, uuid),
  public.captain_save_unavailability(text, jsonb), public.cast_vote(uuid, uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Aggiornamenti in tempo reale verso l'app
-- Solo tabelle leggere: squadre e giocatori (con foto e stemmi) li
-- riscarica l'app ogni tanto, così un cambio di foto non viene spedito
-- a tutti i telefoni collegati.
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['players','teams'] loop
    begin
      execute format('alter publication supabase_realtime drop table public.%I', t);
    exception when others then null;
    end;
  end loop;
  foreach t in array array['matches','events','info','tournament_days'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object or undefined_object then null;
    end;
  end loop;
end $$;
