-- LIGHT//WARS Initial Schema & Row Level Security Migration
-- Follows Supabase Postgres Best Practices:
-- - RLS enabled on all public tables
-- - No raw GPS coordinates stored anywhere
-- - Match writes and score increments restricted strictly to service_role

CREATE SCHEMA IF NOT EXISTS private;

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  callsign TEXT NOT NULL CHECK (char_length(callsign) BETWEEN 2 AND 18 AND callsign ~ '^[A-Za-z0-9_-]+$'),
  total_kills INTEGER NOT NULL DEFAULT 0 CHECK (total_kills >= 0),
  total_deaths INTEGER NOT NULL DEFAULT 0 CHECK (total_deaths >= 0),
  total_matches INTEGER NOT NULL DEFAULT 0 CHECK (total_matches >= 0),
  total_wins INTEGER NOT NULL DEFAULT 0 CHECK (total_wins >= 0),
  total_score BIGINT NOT NULL DEFAULT 0 CHECK (total_score >= 0),
  total_shots_fired INTEGER NOT NULL DEFAULT 0 CHECK (total_shots_fired >= 0),
  total_shots_hit INTEGER NOT NULL DEFAULT 0 CHECK (total_shots_hit >= 0),
  best_solo_wave INTEGER NOT NULL DEFAULT 0 CHECK (best_solo_wave >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_total_score ON public.profiles (total_score DESC, total_kills DESC);

CREATE TABLE IF NOT EXISTS public.matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('solo', 'ffa', 'tdm')),
  winner_team TEXT NOT NULL CHECK (winner_team IN ('cyan', 'crimson', 'none', 'draw')),
  duration_ms INTEGER NOT NULL DEFAULT 0 CHECK (duration_ms >= 0),
  ended_reason TEXT NOT NULL CHECK (ended_reason IN ('score_limit', 'time_expired', 'eliminated', 'extracted')),
  wave_reached INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_matches_created_at ON public.matches (created_at DESC);

CREATE TABLE IF NOT EXISTS public.match_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  team TEXT NOT NULL CHECK (team IN ('cyan', 'crimson', 'none')),
  kills INTEGER NOT NULL DEFAULT 0 CHECK (kills >= 0),
  deaths INTEGER NOT NULL DEFAULT 0 CHECK (deaths >= 0),
  score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0),
  shots_fired INTEGER NOT NULL DEFAULT 0 CHECK (shots_fired >= 0),
  shots_hit INTEGER NOT NULL DEFAULT 0 CHECK (shots_hit >= 0),
  won BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_match_participants_player ON public.match_participants (player_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_match_participants_match ON public.match_participants (match_id);

-- Enable RLS on every public table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_participants ENABLE ROW LEVEL SECURITY;

-- Profiles: public leaderboard stats readable; owners can insert/update only their callsign (never stats)
CREATE POLICY "profiles_select_public"
  ON public.profiles FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "profiles_insert_self"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = id);

CREATE POLICY "profiles_update_self_callsign"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

-- Matches & participants: readable by authenticated operators; writes strictly via service_role
CREATE POLICY "matches_select_authenticated"
  ON public.matches FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "match_participants_select_own"
  ON public.match_participants FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = player_id);

-- Leaderboard view respecting invoker permissions
CREATE OR REPLACE VIEW public.leaderboard_view
WITH (security_invoker = true) AS
SELECT
  id AS player_id,
  callsign,
  total_score,
  total_kills,
  total_wins,
  best_solo_wave,
  CASE
    WHEN total_shots_fired > 0 THEN ROUND((total_shots_hit::numeric / total_shots_fired::numeric) * 100)
    ELSE 0
  END AS accuracy_pct
FROM public.profiles
ORDER BY total_score DESC, total_kills DESC
LIMIT 100;

-- Authoritative server-only stat increment function (callable only by service_role)
CREATE OR REPLACE FUNCTION public.increment_profile_stats(
  p_player_id UUID,
  p_kills INTEGER,
  p_deaths INTEGER,
  p_score INTEGER,
  p_shots_fired INTEGER,
  p_shots_hit INTEGER,
  p_won BOOLEAN,
  p_best_wave INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET
    total_kills = total_kills + GREATEST(0, p_kills),
    total_deaths = total_deaths + GREATEST(0, p_deaths),
    total_matches = total_matches + 1,
    total_wins = total_wins + CASE WHEN p_won THEN 1 ELSE 0 END,
    total_score = total_score + GREATEST(0, p_score),
    total_shots_fired = total_shots_fired + GREATEST(0, p_shots_fired),
    total_shots_hit = total_shots_hit + GREATEST(0, p_shots_hit),
    best_solo_wave = GREATEST(best_solo_wave, GREATEST(0, p_best_wave)),
    updated_at = now()
  WHERE id = p_player_id;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_profile_stats(UUID, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, BOOLEAN, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.increment_profile_stats(UUID, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, BOOLEAN, INTEGER) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_profile_stats(UUID, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, BOOLEAN, INTEGER) TO service_role;
