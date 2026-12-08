-- =====================================================================
--  Point table status per player (Qualified / Eliminated / Banned / Rejected).
--  Set by an admin from Admin > Point Table; shown on the public table.
--  Run once in the Supabase SQL Editor. Safe to re-run.
-- =====================================================================

alter table public.players add column if not exists table_tag text;
alter table public.players drop constraint if exists players_table_tag_chk;
alter table public.players add constraint players_table_tag_chk check (
  table_tag is null or table_tag in ('qualified', 'eliminated', 'banned', 'rejected')
);

-- Public view: same columns as before, plus table_tag at the end.
create or replace view public.players_public as
select p.id,
       p.tournament_id,
       p.player_name,
       p.team_name,
       p.efootball_username,
       p.status,
       p.created_at,
       p.avatar_url,
       (p.squad_url is not null) as has_squad,
       p.table_tag
  from public.players p
  join public.tournaments t on t.id = p.tournament_id
 where p.status <> 'rejected'
   and (t.is_published or public.is_admin());

grant select on public.players_public to anon, authenticated;

notify pgrst, 'reload schema';
