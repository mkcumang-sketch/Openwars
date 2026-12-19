-- OPENWAR Persistent Custom Account Storage Migration
-- Stores scrypt-hashed operator credentials exclusively for authoritative server (service_role) access.

CREATE TABLE IF NOT EXISTS public.operator_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  callsign TEXT NOT NULL UNIQUE CHECK (char_length(callsign) BETWEEN 2 AND 18 AND callsign ~ '^[A-Za-z0-9_-]+$'),
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_operator_accounts_email_lower ON public.operator_accounts (lower(email));
CREATE INDEX IF NOT EXISTS idx_operator_accounts_callsign_lower ON public.operator_accounts (lower(callsign));

-- Lock down Data API access completely: only service_role on the authoritative game server may read/write credentials
ALTER TABLE public.operator_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.operator_accounts FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.operator_accounts TO service_role;

-- Allow both Supabase Auth users and custom operator_accounts UUIDs to store career profiles
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;
