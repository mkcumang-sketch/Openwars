-- OPENWAR Security Hardening: Lock down public.profiles RLS & column privileges
-- Prevents authenticated clients from forging stats (total_score, total_kills, total_wins, etc.)
-- directly via the Supabase REST API. Only service_role (authoritative server) may modify stats.

-- Restrict UPDATE on public.profiles strictly to the callsign column
REVOKE UPDATE ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
GRANT UPDATE (callsign) ON TABLE public.profiles TO authenticated;

-- Restrict INSERT on public.profiles strictly to (id, callsign) and enforce zeroed initial stats via RLS
REVOKE INSERT ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
GRANT INSERT (id, callsign) ON TABLE public.profiles TO authenticated;

DROP POLICY IF EXISTS "profiles_insert_self" ON public.profiles;
CREATE POLICY "profiles_insert_self"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    (select auth.uid()) = id
    AND total_kills = 0
    AND total_deaths = 0
    AND total_matches = 0
    AND total_wins = 0
    AND total_score = 0
    AND total_shots_fired = 0
    AND total_shots_hit = 0
    AND best_solo_wave = 0
  );

DROP POLICY IF EXISTS "profiles_update_self_callsign" ON public.profiles;
CREATE POLICY "profiles_update_self_callsign"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

-- Ensure authoritative game server (service_role) retains full access
GRANT ALL ON TABLE public.profiles TO service_role;
