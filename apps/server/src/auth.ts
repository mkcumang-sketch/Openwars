import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { config } from './config.js';

const scryptAsync = promisify(crypto.scrypt);

export interface AuthenticatedOperator {
  id: string;
  callsign: string;
  isGuest: boolean;
}

interface OperatorTokenPayload {
  sub: string;
  callsign: string;
  isGuest: boolean;
  exp: number;
}

interface StoredAccount {
  id: string;
  email: string;
  callsign: string;
  salt: string;
  password_hash: string;
}

// Ephemeral in-memory fallback strictly for local dev/testing when Supabase is unconfigured.
// Production strictly uses PostgreSQL (public.operator_accounts) and never JSON files.
const devMemoryAccounts = new Map<string, StoredAccount>();

let supabaseAdmin: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient | null {
  if (supabaseAdmin) return supabaseAdmin;
  if (!config.supabaseUrl || !config.supabaseServiceRoleKey) return null;
  supabaseAdmin = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return supabaseAdmin;
}

function signData(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', config.tokenSecret)
    .update(encodedPayload)
    .digest('base64url');
}

export function issueOperatorToken(
  id: string,
  callsign: string,
  isGuest: boolean
): { token: string; operator: AuthenticatedOperator } {
  const payload: OperatorTokenPayload = {
    sub: id,
    callsign,
    isGuest,
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signData(encoded);
  return {
    token: `lw1.${encoded}.${sig}`,
    operator: { id, callsign, isGuest },
  };
}

export function issueGuestToken(callsign: string): { token: string; operator: AuthenticatedOperator } {
  return issueOperatorToken(`op_${crypto.randomUUID()}`, callsign, true);
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return derived.toString('hex');
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

export async function registerAccount(
  email: string,
  callsign: string,
  password: string
): Promise<
  | { ok: true; token: string; operator: AuthenticatedOperator }
  | { ok: false; status: number; error: string }
> {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCallsign = callsign.trim();
  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = await hashPassword(password, salt);

  const admin = getSupabaseAdmin();
  if (admin) {
    const { data: existingEmail, error: emailErr } = await admin
      .from('operator_accounts')
      .select('id')
      .ilike('email', escapeLikePattern(normalizedEmail))
      .maybeSingle();

    if (emailErr) {
      return { ok: false, status: 503, error: 'Account database error.' };
    }
    if (existingEmail) {
      return { ok: false, status: 409, error: 'An account with this email already exists.' };
    }

    const { data: existingCallsign, error: csErr } = await admin
      .from('operator_accounts')
      .select('id')
      .ilike('callsign', escapeLikePattern(normalizedCallsign))
      .maybeSingle();

    if (csErr) {
      return { ok: false, status: 503, error: 'Account database error.' };
    }
    if (existingCallsign) {
      return { ok: false, status: 409, error: 'This callsign is already registered.' };
    }

    const { data: created, error: insertErr } = await admin
      .from('operator_accounts')
      .insert({
        email: normalizedEmail,
        callsign: normalizedCallsign,
        salt,
        password_hash: passwordHash,
      })
      .select('id, callsign')
      .single();

    if (insertErr || !created) {
      return { ok: false, status: 503, error: 'Unable to create account in database.' };
    }

    return { ok: true, ...issueOperatorToken(created.id, created.callsign, false) };
  }

  if (config.isProduction) {
    return { ok: false, status: 503, error: 'Persistent database is not configured.' };
  }

  for (const acc of devMemoryAccounts.values()) {
    if (acc.email === normalizedEmail) {
      return { ok: false, status: 409, error: 'An account with this email already exists.' };
    }
    if (acc.callsign.toLowerCase() === normalizedCallsign.toLowerCase()) {
      return { ok: false, status: 409, error: 'This callsign is already registered.' };
    }
  }

  const id = crypto.randomUUID();
  devMemoryAccounts.set(id, {
    id,
    email: normalizedEmail,
    callsign: normalizedCallsign,
    salt,
    password_hash: passwordHash,
  });

  return { ok: true, ...issueOperatorToken(id, normalizedCallsign, false) };
}

export async function loginAccount(
  identifier: string,
  password: string
): Promise<
  | { ok: true; token: string; operator: AuthenticatedOperator }
  | { ok: false; status: number; error: string }
> {
  const needle = identifier.trim().toLowerCase();
  const admin = getSupabaseAdmin();
  let matched: StoredAccount | null = null;

  if (admin) {
    // Query parameterized columns separately to avoid PostgREST .or() string-filter injection
    // Escape LIKE wildcards (%, _, \) so user input performs exact case-insensitive matching
    const escapedNeedle = escapeLikePattern(needle);
    const { data: byEmail, error: emailErr } = await admin
      .from('operator_accounts')
      .select('id, email, callsign, salt, password_hash')
      .ilike('email', escapedNeedle)
      .maybeSingle();

    if (emailErr) {
      return { ok: false, status: 503, error: 'Account database error.' };
    }
    if (byEmail) {
      matched = byEmail as StoredAccount;
    } else {
      const { data: byCallsign, error: csErr } = await admin
        .from('operator_accounts')
        .select('id, email, callsign, salt, password_hash')
        .ilike('callsign', escapedNeedle)
        .maybeSingle();
      if (csErr) {
        return { ok: false, status: 503, error: 'Account database error.' };
      }
      if (byCallsign) {
        matched = byCallsign as StoredAccount;
      }
    }
  } else {
    if (config.isProduction) {
      return { ok: false, status: 503, error: 'Persistent database is not configured.' };
    }
    for (const acc of devMemoryAccounts.values()) {
      if (acc.email === needle || acc.callsign.toLowerCase() === needle) {
        matched = acc;
        break;
      }
    }
  }

  if (!matched) {
    await hashPassword(password, '0000000000000000');
    return { ok: false, status: 401, error: 'Invalid credentials.' };
  }

  const computed = Buffer.from(await hashPassword(password, matched.salt), 'hex');
  const expected = Buffer.from(matched.password_hash, 'hex');
  if (computed.length !== expected.length || !crypto.timingSafeEqual(computed, expected)) {
    return { ok: false, status: 401, error: 'Invalid credentials.' };
  }

  return { ok: true, ...issueOperatorToken(matched.id, matched.callsign, false) };
}

export async function verifySessionToken(token: string | undefined): Promise<AuthenticatedOperator | null> {
  if (!token || typeof token !== 'string') return null;

  // 1. Server-issued HMAC operator token (prefix lw1.)
  if (token.startsWith('lw1.')) {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [, encoded, sig] = parts;
    const expected = signData(encoded);
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    try {
      const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as OperatorTokenPayload;
      if (!parsed.sub || !parsed.callsign || parsed.exp < Date.now()) return null;
      return {
        id: parsed.sub,
        callsign: parsed.callsign,
        isGuest: Boolean(parsed.isGuest),
      };
    } catch {
      return null;
    }
  }

  // 2. Supabase JWT verification via Supabase Auth API
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  try {
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return null;
    const metadataCallsign =
      typeof data.user.user_metadata?.callsign === 'string'
        ? data.user.user_metadata.callsign
        : data.user.email?.split('@')[0] ?? 'OPERATOR';
    const cleanCallsign = metadataCallsign.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 18) || 'OPERATOR';
    return {
      id: data.user.id,
      callsign: cleanCallsign,
      isGuest: false,
    };
  } catch {
    return null;
  }
}
