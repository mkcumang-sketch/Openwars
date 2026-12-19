import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config({ path: '../../.env' });
dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

const defaultDevOrigins = [
  'http://localhost:5173',
  'https://localhost:5173',
  'http://127.0.0.1:5173',
  'https://127.0.0.1:5173',
  'http://localhost:4173',
  'https://localhost:4173',
  'http://127.0.0.1:4173',
  'https://127.0.0.1:4173',
];

const DEV_LAN_ORIGIN_RE =
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}|[a-z0-9-]+\.local)(:\d{2,5})?$/i;

const parsedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const rawSecret = process.env.SERVER_TOKEN_SECRET?.trim() ?? '';
const supabaseUrl = process.env.SUPABASE_URL?.trim() || '';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
const port = Number(process.env.PORT ?? 4000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port between 1 and 65535.');
}

if (isProduction) {
  if (parsedOrigins.length === 0) {
    throw new Error('ALLOWED_ORIGINS must be configured in production.');
  }
  for (const origin of parsedOrigins) {
    if (origin === '*' || !origin.startsWith('https://')) {
      throw new Error(`Invalid production origin in ALLOWED_ORIGINS: ${origin}. Must use https://.`);
    }
  }
  if (
    rawSecret.length < 32 ||
    rawSecret === 'replace-with-a-32-char-random-secret-in-production'
  ) {
    throw new Error(
      'SERVER_TOKEN_SECRET must be a unique random string of at least 32 characters in production.'
    );
  }
  if (!supabaseUrl || !supabaseServiceRoleKey) {
    throw new Error(
      'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production for persistent database auth.'
    );
  }
}

export const config = {
  port,
  host: process.env.HOST ?? '0.0.0.0',
  isProduction,
  allowedOrigins: new Set(parsedOrigins.length > 0 ? parsedOrigins : defaultDevOrigins),
  tokenSecret: rawSecret || crypto.randomBytes(32).toString('hex'),
  redisUrl: process.env.REDIS_URL?.trim() || '',
  supabaseUrl,
  supabaseServiceRoleKey,
};

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) {
    // Allow non-browser / server-to-server clients only in non-production test environments
    return !config.isProduction;
  }
  if (config.allowedOrigins.has(origin)) {
    return true;
  }
  if (!config.isProduction && DEV_LAN_ORIGIN_RE.test(origin)) {
    return true;
  }
  return false;
}
