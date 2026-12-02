-- =====================================================================
--  eFootball Tournament Manager — Squad screenshots (step 4)
--  Players upload a screenshot of their eFootball squad from My Profile;
--  everyone can view it from the Player List.
--  Run this once in the Supabase SQL Editor. Safe to re-run.
--  (Already included in setup_all.sql for new installs.)
-- =====================================================================

-- Squad screenshot: a compressed JPEG/PNG/WebP data URL (max ~1.1 MB image).
alter table public.players add column if not exists squad_url text;
alter table public.players add column if not exists squad_updated_at timestamptz;
alter table public.players drop constraint if exists players_squad_url_chk;
alter table public.players add constraint players_squad_url_chk check (
  squad_url is null
  or (char_length(squad_url) <= 1500000 and squad_url ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$')
);

-- Public player list: add has_squad (the image itself is fetched on demand).
create or replace view public.players_public as
select p.id,
       p.tournament_id,
       p.player_name,
       p.team_name,
       p.efootball_username,
       p.status,
       p.created_at,
       p.avatar_url,
       (p.squad_url is not null) as has_squad
  from public.players p
  join public.tournaments t on t.id = p.tournament_id
 where p.status <> 'rejected'
   and (t.is_published or public.is_admin());

grant select on public.players_public to anon, authenticated;

-- Read one player's squad screenshot (published tournaments only).
create or replace function public.get_player_squad(p_player_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.squad_url
    from public.players as p
    join public.tournaments as t on t.id = p.tournament_id
   where p.id = p_player_id
     and p.status <> 'rejected'
     and (t.is_published or public.is_admin());
$$;

-- Upload / replace / remove (null) the squad using the registration email,
-- the same way name, username and DP are edited without signing in.
create or replace function public.update_player_squad_by_email(p_email text, p_squad_url text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_squad text := nullif(p_squad_url, '');
  v_updated integer;
begin
  if char_length(v_email) > 254 or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then
    raise exception 'INVALID_EMAIL' using errcode = '22023';
  end if;
  if v_squad is not null and (
       char_length(v_squad) > 1500000
       or v_squad !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
     ) then
    raise exception 'INVALID_SQUAD' using errcode = '22023';
  end if;

  update public.players
     set squad_url = v_squad,
         squad_updated_at = case when v_squad is null then null else now() end
   where lower(email) = v_email
     and status <> 'rejected';

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    raise exception 'PLAYER_PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;
  return v_updated;
end;
$$;

-- Same, for a player signed in with a verified email.
create or replace function public.update_my_player_squad(p_squad_url text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_squad text := nullif(p_squad_url, '');
  v_updated integer;
begin
  select lower(u.email) into v_email
    from auth.users as u
   where u.id = auth.uid()
     and u.email_confirmed_at is not null;
  if v_email is null then
    raise exception 'PLAYER_EMAIL_NOT_VERIFIED' using errcode = '42501';
  end if;
  if v_squad is not null and (
       char_length(v_squad) > 1500000
       or v_squad !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
     ) then
    raise exception 'INVALID_SQUAD' using errcode = '22023';
  end if;

  update public.players
     set squad_url = v_squad,
         squad_updated_at = case when v_squad is null then null else now() end
   where lower(email) = v_email
     and status <> 'rejected';

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    raise exception 'PLAYER_PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;
  return v_updated;
end;
$$;

revoke execute on function public.get_player_squad(uuid) from public;
revoke execute on function public.update_player_squad_by_email(text, text) from public;
revoke execute on function public.update_my_player_squad(text) from public, anon;
grant  execute on function public.get_player_squad(uuid) to anon, authenticated;
grant  execute on function public.update_player_squad_by_email(text, text) to anon, authenticated;
grant  execute on function public.update_my_player_squad(text) to authenticated;

notify pgrst, 'reload schema';
