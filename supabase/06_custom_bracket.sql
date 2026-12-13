-- =====================================================================
--  Custom semi-final / final point table configuration.
--  Run once in the Supabase SQL Editor for an existing installation.
--  Safe to re-run.
-- =====================================================================

alter table public.tournaments add column if not exists custom_bracket jsonb;

notify pgrst, 'reload schema';
