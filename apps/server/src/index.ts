import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { Server as SocketIOServer } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import {
  GuestAuthSchema,
  LoginAuthSchema,
  NearbyRegisterSchema,
  RegisterAuthSchema,
  SubmitSoloResultSchema,
  isValidCoarseGeohash,
} from '@lightwars/shared';
import { config, isOriginAllowed } from './config.js';
import {
  issueGuestToken,
  loginAccount,
  registerAccount,
  verifySessionToken,
} from './auth.js';
import { GeohashPresenceStore } from './geohashStore.js';
import { PersistenceService } from './persistence.js';
import { MatchManager } from './simulation/MatchManager.js';
import { registerSocketHandlers } from './socket/registerSocketHandlers.js';

export async function buildServer() {
  const fastify = Fastify({ logger: false });

  await fastify.register(helmet, {
    contentSecurityPolicy: false,
  });

  await fastify.register(cors, {
    origin: (origin, cb) => {
      // Never pass an Error to cb here — passing an Error causes Fastify to return HTTP 500
      if (isOriginAllowed(origin)) {
        cb(null, true);
      } else {
        cb(null, false);
      }
    },
    credentials: true,
  });

  fastify.addHook('onRequest', async (request, reply) => {
    const origin = request.headers.origin;
    if (origin && !isOriginAllowed(origin)) {
      return reply.code(403).send({ error: 'Origin not allowed.' });
    }
  });

  fastify.setErrorHandler((error, _request, reply) => {
    const statusCode =
      typeof (error as { statusCode?: unknown }).statusCode === 'number'
        ? (error as { statusCode: number }).statusCode
        : 500;
    if (statusCode >= 500) {
      console.error('[OPENWAR Server Error]', error);
      return reply.code(500).send({ error: 'Server error while processing request.' });
    }
    const message = error instanceof Error ? error.message : 'Request failed.';
    return reply.code(statusCode).send({ error: message });
  });

  await fastify.register(rateLimit, {
    max: 120,
    timeWindow: '1 minute',
  });

  const persistence = new PersistenceService();
  const geohashStore = new GeohashPresenceStore();
  const matchManager = new MatchManager(persistence);

  async function requireAuth(authHeader: string | undefined) {
    if (!authHeader?.startsWith('Bearer ')) return null;
    const token = authHeader.slice('Bearer '.length).trim();
    return verifySessionToken(token);
  }

  fastify.get('/health', async () => ({
    status: 'ok',
    service: 'lightwars-server',
    uptimeSec: Math.round(process.uptime()),
    activeRooms: matchManager.allRooms().length,
    supabaseConfigured: Boolean(config.supabaseUrl && config.supabaseServiceRoleKey),
    redisConfigured: Boolean(config.redisUrl),
  }));

  fastify.post('/api/auth/guest', async (request, reply) => {
    const parsed = GuestAuthSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues[0]?.message ?? 'Invalid callsign' });
    }
    const { token, operator } = issueGuestToken(parsed.data.callsign);
    await persistence.ensureProfile(operator.id, operator.callsign, true);
    return { token, operator };
  });

  fastify.post(
    '/api/auth/register',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
    const parsed = RegisterAuthSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: parsed.error.issues[0]?.message ?? 'Invalid registration payload' });
    }
    const res = await registerAccount(
      parsed.data.email,
      parsed.data.callsign,
      parsed.data.password
    );
    if (!res.ok) {
      return reply.code(res.status).send({ error: res.error });
    }
    await persistence.ensureProfile(res.operator.id, res.operator.callsign, false);
    return { token: res.token, operator: res.operator };
  });

  fastify.post(
    '/api/auth/login',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
    const parsed = LoginAuthSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: parsed.error.issues[0]?.message ?? 'Invalid login payload' });
    }
    const res = await loginAccount(parsed.data.identifier, parsed.data.password);
    if (!res.ok) {
      return reply.code(res.status).send({ error: res.error });
    }
    await persistence.ensureProfile(res.operator.id, res.operator.callsign, false);
    return { token: res.token, operator: res.operator };
  });

  fastify.get('/api/profile/me', async (request, reply) => {
    const operator = await requireAuth(request.headers.authorization);
    if (!operator) return reply.code(401).send({ error: 'Unauthorized' });
    return persistence.getProfile(operator.id, operator.callsign, operator.isGuest);
  });

  fastify.get('/api/leaderboard', async () => {
    const entries = await persistence.getLeaderboard(25);
    return { entries };
  });

  fastify.get('/api/rooms/public', async () => {
    return { rooms: matchManager.listPublicRooms() };
  });

  fastify.post('/api/nearby/register', async (request, reply) => {
    const operator = await requireAuth(request.headers.authorization);
    if (!operator) return reply.code(401).send({ error: 'Unauthorized' });

    const parsed = NearbyRegisterSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Invalid location payload' });
    }

    const reg = geohashStore.registerPlayerLocation(operator.id, parsed.data);
    if (!reg.ok) {
      return reply.code(429).send({ error: reg.error });
    }

    const activeRooms = matchManager.listPublicRooms({
      cell: reg.geohashCell,
      radiusKm: parsed.data.radiusKm,
    });
    const nearbyPlayersCount = geohashStore.countNearbyPlayers(reg.neighborCells, operator.id);

    return {
      geohashCell: reg.geohashCell,
      neighborCells: reg.neighborCells,
      activeRooms,
      nearbyPlayersCount,
      radiusKm: parsed.data.radiusKm,
    };
  });

  fastify.delete('/api/nearby/register', async (request, reply) => {
    const operator = await requireAuth(request.headers.authorization);
    if (!operator) return reply.code(401).send({ error: 'Unauthorized' });
    geohashStore.clearPlayer(operator.id);
    return { ok: true };
  });

  fastify.get('/api/nearby/rooms', async (request, reply) => {
    const operator = await requireAuth(request.headers.authorization);
    if (!operator) return reply.code(401).send({ error: 'Unauthorized' });
    const q = request.query as { cell?: string; radiusKm?: string };
    const cell = q.cell?.toLowerCase() ?? '';
    if (!isValidCoarseGeohash(cell)) {
      return reply.code(400).send({ error: 'Valid coarse geohash cell required' });
    }
    const radiusKm = q.radiusKm === '5' ? 5 : 15;
    const rooms = matchManager.listPublicRooms({ cell, radiusKm });
    return { rooms };
  });

  fastify.post('/api/solo/result', async (request, reply) => {
    const operator = await requireAuth(request.headers.authorization);
    if (!operator) return reply.code(401).send({ error: 'Unauthorized' });

    const parsed = SubmitSoloResultSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: parsed.error.issues[0]?.message ?? 'Invalid solo match summary' });
    }
    await persistence.recordSoloResult(
      operator.id,
      operator.callsign,
      operator.isGuest,
      parsed.data
    );
    return { ok: true };
  });

  const io = new SocketIOServer(fastify.server, {
    cors: {
      origin: (origin, cb) => {
        if (isOriginAllowed(origin)) cb(null, true);
        else cb(new Error('Origin denied'), false);
      },
      credentials: true,
    },
    allowRequest: (req, callback) => {
      const origin = req.headers.origin;
      if (!isOriginAllowed(origin)) {
        callback('Forbidden origin', false);
        return;
      }
      callback(null, true);
    },
    connectionStateRecovery: {
      maxDisconnectionDuration: 20_000,
      skipMiddlewares: false,
    },
    pingInterval: 10_000,
    pingTimeout: 8_000,
  });

  let pubClient: ReturnType<typeof createClient> | null = null;
  let subClient: ReturnType<typeof createClient> | null = null;

  if (config.redisUrl) {
    pubClient = createClient({ url: config.redisUrl });
    subClient = pubClient.duplicate();
    await Promise.all([pubClient.connect(), subClient.connect()]);
    io.adapter(createAdapter(pubClient, subClient));
  }

  const tickTimer = registerSocketHandlers(io, matchManager, persistence);

  fastify.addHook('onClose', async () => {
    clearInterval(tickTimer);
    await io.close();
    if (pubClient) await pubClient.quit();
    if (subClient) await subClient.quit();
  });

  return { fastify, io, matchManager, geohashStore, persistence };
}

const isEntrypoint =
  process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js');

if (isEntrypoint) {
  buildServer()
    .then(async ({ fastify }) => {
      await fastify.listen({ port: config.port, host: config.host });
      console.log(`LIGHT//WARS authoritative server listening on http://${config.host}:${config.port}`);
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}
