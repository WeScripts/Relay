import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';
import type { CreatePostInput, FeedPost, StepPhase, StepStatus } from './src/types.js';

dotenv.config();

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Supported persistence backends for Relay feed storage. */
export type StorageBackend = 'json' | 'sqlite';

/** Runtime configuration resolved from environment variables and `relay.config.json`. */
export interface RelayConfig {
  port: number;
  host: string;
  dataFile: string;
  sqliteFile: string;
  storage: StorageBackend;
  maxPosts: number;
  apiKey?: string;
}

function readCliPort(): number | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--port' && args[i + 1]) {
      const n = Number(args[i + 1]);
      if (Number.isFinite(n) && n > 0) return n;
    } else if (args[i].startsWith('--port=')) {
      const n = Number(args[i].slice('--port='.length));
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  return undefined;
}

/**
 * Loads Relay server configuration, giving CLI `--port` and environment variables
 * precedence over `relay.config.json` defaults.
 */
export function loadConfig(): RelayConfig {
  const configPath = path.resolve(__dirname, 'relay.config.json');
  let fileConfig: Partial<RelayConfig> = {};
  if (fs.existsSync(configPath)) {
    try {
      fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch {
      fileConfig = {};
    }
  }

  const rawStorage = (process.env.RELAY_STORAGE || fileConfig.storage || 'json').toLowerCase();
  const storage: StorageBackend = rawStorage === 'sqlite' ? 'sqlite' : 'json';

  return {
    port: readCliPort() || Number(process.env.PORT || fileConfig.port || 3045),
    host: process.env.HOST || fileConfig.host || '0.0.0.0',
    dataFile: process.env.RELAY_DATA_FILE || fileConfig.dataFile || 'data/feed.json',
    sqliteFile: process.env.RELAY_SQLITE_FILE || fileConfig.sqliteFile || 'data/feed.db',
    storage,
    maxPosts: Number(process.env.RELAY_MAX_POSTS || fileConfig.maxPosts || 500),
    apiKey: process.env.RELAY_API_KEY || undefined,
  };
}

const VALID_PHASES = new Set<StepPhase>(['start', 'finish', 'meta']);
const VALID_STATUSES = new Set<StepStatus>([
  'working',
  'done',
  'error',
  'blocked',
  'waiting_user',
  'skipped',
  'canceled',
  'note',
]);

/**
 * Scrubs common secret patterns (Bearer tokens, API keys, inline credentials,
 * and basic-auth URLs) before posts are persisted or broadcast.
 */
export function redactSecrets(input: string): string {
  return input
    .replace(/(Bearer\s+)[A-Za-z0-9._\-+=/]+/gi, '$1[REDACTED]')
    .replace(/\b(?:sk-|sk_live_|sk_test_)[A-Za-z0-9_-]{12,}\b/g, '[REDACTED_KEY]')
    .replace(/\bAKIA[0-9A-Z]{12,}\b/g, '[REDACTED_KEY]')
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_KEY]')
    .replace(/\bnpm_[A-Za-z0-9]{16,}\b/g, '[REDACTED_TOKEN]')
    .replace(/\b(ghp|gho|ghu|ghs|glpat|xoxb|xoxp|xoxa|xoxr)-[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_TOKEN]')
    .replace(
      /\b(password|passwd|secret|api_key|apikey|access_token|auth_token)\s*[:=]\s*(?:"[^"\n]*"|'[^'\n]*'|[^\s'"]+)/gi,
      '$1=[REDACTED]'
    )
    .replace(
      /((?:https?|postgres(?:ql)?|redis|mongodb(?:\+srv)?|amqps?):\/\/)([^:\s/@]*):([^@\s/]+)@/gi,
      '$1[REDACTED]:[REDACTED]@'
    );
}

/** Normalizes incoming text, replaces replacement chars, redacts secrets, and caps length. */
export function sanitizeText(input: unknown): string {
  if (typeof input !== 'string') return '';
  return redactSecrets(input.replace(/\uFFFD+/g, ' · ')).slice(0, 10000);
}

/** Converts an arbitrary string into a URL-safe lowercase slug. */
export function normalizeSlug(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

/** Optional overrides for constructing an isolated Relay Express app (used in tests). */
export interface ApiAppOptions {
  dataFile?: string;
  sqliteFile?: string;
  storage?: StorageBackend;
  maxPosts?: number;
  apiKey?: string;
}

interface SqliteDbLike {
  exec(sql: string): void;
  close?: () => void;
  prepare(sql: string): {
    all(...params: unknown[]): Array<Record<string, unknown>>;
    run(...params: unknown[]): void;
  };
}

function tryOpenSqlite(dbPath: string): SqliteDbLike | null {
  try {
    const mod = require('node:sqlite') as { DatabaseSync?: new (p: string) => SqliteDbLike };
    if (typeof mod?.DatabaseSync !== 'function') return null;
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const db = new mod.DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE IF NOT EXISTS posts (
        id TEXT PRIMARY KEY,
        idempotency_key TEXT UNIQUE,
        created_at TEXT NOT NULL,
        payload TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_posts_created_at ON posts(created_at DESC);
    `);
    return db;
  } catch {
    return null;
  }
}

/**
 * Creates and configures the Relay Express application with JSON or optional SQLite
 * persistence, SSE live streaming (`/api/stream` with `Last-Event-ID` replay),
 * optional Bearer auth, and CRUD endpoints.
 */
export function createApiApp(options: ApiAppOptions = {}) {
  const config = loadConfig();
  const dataFile = path.resolve(__dirname, options.dataFile ?? config.dataFile);
  const sqliteFile = path.resolve(__dirname, options.sqliteFile ?? config.sqliteFile);
  const requestedStorage = options.storage ?? config.storage;
  const maxPosts = options.maxPosts ?? config.maxPosts;
  const apiKey = options.apiKey ?? config.apiKey;

  const sqliteDb = requestedStorage === 'sqlite' ? tryOpenSqlite(sqliteFile) : null;
  const activeStorage: StorageBackend = sqliteDb ? 'sqlite' : 'json';

  const app = express();
  app.locals.closeStore = () => {
    try {
      sqliteDb?.close?.();
    } catch {
      // ignore close errors
    }
  };
  app.use(express.json({ limit: '1mb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  const sseClients = new Set<Response>();
  const sseHistory: Array<{ id: number; event: string; payload: string }> = [];
  let eventSeq = 0;
  let posts: FeedPost[] = [];

  function ensureDataDir() {
    const dir = path.dirname(dataFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  function loadPosts() {
    if (sqliteDb) {
      try {
        const rows = sqliteDb
          .prepare('SELECT payload FROM posts ORDER BY created_at DESC LIMIT ?')
          .all(maxPosts);
        posts = rows
          .map((r) => {
            try {
              return JSON.parse(String(r.payload)) as FeedPost;
            } catch {
              return null;
            }
          })
          .filter((p): p is FeedPost => p !== null);
        return;
      } catch {
        posts = [];
        return;
      }
    }

    try {
      if (fs.existsSync(dataFile)) {
        const raw = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
        if (Array.isArray(raw)) {
          posts = raw;
        }
      }
    } catch {
      posts = [];
    }
  }

  function savePosts() {
    const sliced = posts.slice(0, maxPosts);
    if (sqliteDb) {
      try {
        sqliteDb.exec('BEGIN');
        sqliteDb.exec('DELETE FROM posts');
        const insert = sqliteDb.prepare(
          'INSERT OR REPLACE INTO posts (id, idempotency_key, created_at, payload) VALUES (?, ?, ?, ?)'
        );
        for (const p of sliced) {
          insert.run(p.id, p.idempotency_key, p.created_at, JSON.stringify(p));
        }
        sqliteDb.exec('COMMIT');
        return;
      } catch {
        try {
          sqliteDb.exec('ROLLBACK');
        } catch {
          // ignore rollback errors
        }
      }
    }

    ensureDataDir();
    fs.writeFileSync(dataFile, JSON.stringify(sliced, null, 2), 'utf8');
  }

  function broadcast(event: string, data: unknown) {
    eventSeq += 1;
    const frame = `id: ${eventSeq}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    sseHistory.push({ id: eventSeq, event, payload: frame });
    if (sseHistory.length > 200) {
      sseHistory.shift();
    }
    for (const res of sseClients) {
      try {
        res.write(frame);
      } catch {
        sseClients.delete(res);
      }
    }
  }

  function timingSafeEqualStrings(a: string, b: string): boolean {
    const hashA = crypto.createHash('sha256').update(a).digest();
    const hashB = crypto.createHash('sha256').update(b).digest();
    return crypto.timingSafeEqual(hashA, hashB);
  }

  function requireAuth(req: Request, res: Response, next: NextFunction) {
    if (!apiKey) return next();
    const header = req.headers.authorization || '';
    const bearerToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const relayKey = req.headers['x-relay-key'];
    const headerToken = typeof relayKey === 'string' ? relayKey.trim() : '';
    const candidate = bearerToken || headerToken;
    if (!candidate || !timingSafeEqualStrings(candidate, apiKey)) {
      return res.status(401).json({ error: 'Unauthorized: invalid or missing API key' });
    }
    next();
  }

  loadPosts();

  function createAndStorePost(input: CreatePostInput): { post: FeedPost; deduplicated: boolean } {
    const agent = sanitizeText(input.agent || 'AI Agent').trim() || 'AI Agent';
    const channel = normalizeSlug(input.channel, 'general');
    const task_id = normalizeSlug(input.task_id, channel);
    const role = (
      typeof input.role === 'string' && input.role.trim() ? input.role.trim().toLowerCase() : 'coder'
    ).slice(0, 48);
    const step = Number.isFinite(Number(input.step)) ? Math.max(0, Math.floor(Number(input.step))) : 1;
    const phase: StepPhase = VALID_PHASES.has(input.phase as StepPhase)
      ? (input.phase as StepPhase)
      : 'finish';
    const status: StepStatus = VALID_STATUSES.has(input.status as StepStatus)
      ? (input.status as StepStatus)
      : phase === 'start'
        ? 'working'
        : phase === 'meta'
          ? 'note'
          : 'done';
    const parent_step =
      input.parent_step !== undefined && input.parent_step !== null && Number.isFinite(Number(input.parent_step))
        ? Math.floor(Number(input.parent_step))
        : null;
    const milestone = Boolean(input.milestone);
    const closeout = Boolean(input.closeout) || (milestone && (status === 'done' || status === 'canceled'));
    const text = sanitizeText(input.text).trim();
    const created_at =
      typeof input.created_at === 'string' && !Number.isNaN(Date.parse(input.created_at))
        ? new Date(input.created_at).toISOString()
        : new Date().toISOString();
    const received_at = new Date().toISOString();

    const defaultKey =
      phase === 'meta'
        ? `${task_id}:${step}:meta:${crypto.randomUUID().slice(0, 8)}`
        : `${task_id}:${step}:${phase}`;
    const idempotency_key = (
      typeof input.idempotency_key === 'string' && input.idempotency_key.trim()
        ? input.idempotency_key.trim()
        : defaultKey
    ).slice(0, 128);

    const existing = posts.find((p) => p.idempotency_key === idempotency_key);
    if (existing) {
      return { post: existing, deduplicated: true };
    }

    const post: FeedPost = {
      id: crypto.randomUUID(),
      schema: Number(input.schema) || 1,
      task_id,
      agent,
      channel,
      role,
      step,
      phase,
      parent_step,
      status,
      milestone,
      closeout,
      text,
      metrics: input.metrics && typeof input.metrics === 'object' ? input.metrics : undefined,
      pinned: false,
      starred: false,
      archived: false,
      created_at,
      received_at,
      idempotency_key,
    };

    posts = [post, ...posts].sort(
      (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
    );
    if (posts.length > maxPosts) {
      posts = posts.slice(0, maxPosts);
    }

    savePosts();
    broadcast('post:created', post);
    return { post, deduplicated: false };
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'relay',
      posts: posts.length,
      storage: activeStorage,
      authRequired: Boolean(apiKey),
    });
  });

  app.get('/api/stream', requireAuth, (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(': connected\n\n');

    const lastIdRaw = req.header('last-event-id') || req.query.lastEventId;
    const lastId = typeof lastIdRaw === 'string' ? Number(lastIdRaw) : NaN;
    if (Number.isFinite(lastId) && lastId >= 0) {
      for (const entry of sseHistory) {
        if (entry.id > lastId) {
          res.write(entry.payload);
        }
      }
    }

    sseClients.add(res);
    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  app.get('/api/posts', requireAuth, (req, res) => {
    const { agent, channel, status, limit } = req.query;
    let filtered = posts;

    if (typeof agent === 'string' && agent.trim()) {
      const target = agent.trim().toLowerCase();
      filtered = filtered.filter((p) => p.agent.toLowerCase() === target);
    }
    if (typeof channel === 'string' && channel.trim()) {
      const target = channel.trim().toLowerCase();
      filtered = filtered.filter((p) => p.channel.toLowerCase() === target);
    }
    if (typeof status === 'string' && status.trim()) {
      const target = status.trim().toLowerCase();
      filtered = filtered.filter((p) => p.status.toLowerCase() === target);
    }
    const parsedLimit = Number(limit);
    if (Number.isFinite(parsedLimit) && parsedLimit > 0) {
      filtered = filtered.slice(0, parsedLimit);
    }

    res.json({ posts: filtered, total: filtered.length });
  });

  app.post('/api/posts', requireAuth, (req, res) => {
    const body = req.body as Partial<CreatePostInput>;
    if (!body || typeof body.text !== 'string' || !body.text.trim()) {
      return res.status(400).json({ error: '`text` is required and must be a non-empty string.' });
    }

    const { post, deduplicated } = createAndStorePost(body as CreatePostInput);
    res.status(deduplicated ? 200 : 201).json({ post, deduplicated });
  });

  app.get('/api/post', requireAuth, (req, res) => {
    const text = typeof req.query.text === 'string' ? req.query.text : '';
    if (!text.trim()) {
      return res.status(400).json({ error: '`text` query parameter is required.' });
    }

    const { post, deduplicated } = createAndStorePost({
      agent: typeof req.query.agent === 'string' ? req.query.agent : 'AI Agent',
      channel: typeof req.query.channel === 'string' ? req.query.channel : 'general',
      task_id: typeof req.query.task_id === 'string' ? req.query.task_id : undefined,
      role: typeof req.query.role === 'string' ? req.query.role : 'coder',
      step: req.query.step ? Number(req.query.step) : 1,
      phase: (typeof req.query.phase === 'string' ? req.query.phase : 'finish') as StepPhase,
      status: (typeof req.query.status === 'string' ? req.query.status : 'done') as StepStatus,
      milestone: req.query.milestone === 'true',
      text,
      idempotency_key:
        typeof req.query.idempotency_key === 'string' ? req.query.idempotency_key : undefined,
    });

    res.status(deduplicated ? 200 : 201).json({ post, deduplicated });
  });

  app.patch('/api/posts/bulk', requireAuth, (req, res) => {
    const { ids, patch } = req.body as {
      ids?: string[];
      patch?: Partial<Pick<FeedPost, 'pinned' | 'starred' | 'archived' | 'milestone'>>;
    };

    if (!Array.isArray(ids) || ids.length === 0 || !patch || typeof patch !== 'object') {
      return res.status(400).json({ error: '`ids` array and `patch` object are required.' });
    }

    const idSet = new Set(ids);
    const updated: FeedPost[] = [];

    posts = posts.map((p) => {
      if (!idSet.has(p.id)) return p;
      const next: FeedPost = {
        ...p,
        ...(typeof patch.pinned === 'boolean' ? { pinned: patch.pinned } : {}),
        ...(typeof patch.starred === 'boolean' ? { starred: patch.starred } : {}),
        ...(typeof patch.archived === 'boolean' ? { archived: patch.archived } : {}),
        ...(typeof patch.milestone === 'boolean' ? { milestone: patch.milestone } : {}),
      };
      updated.push(next);
      return next;
    });

    savePosts();
    broadcast('posts:updated', updated);
    res.json({ posts: updated });
  });

  app.patch('/api/posts/:id', requireAuth, (req, res) => {
    const { id } = req.params;
    const idx = posts.findIndex((p) => p.id === id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    const body = req.body as Partial<FeedPost>;
    const current = posts[idx];
    const next: FeedPost = {
      ...current,
      ...(typeof body.pinned === 'boolean' ? { pinned: body.pinned } : {}),
      ...(typeof body.starred === 'boolean' ? { starred: body.starred } : {}),
      ...(typeof body.archived === 'boolean' ? { archived: body.archived } : {}),
      ...(typeof body.milestone === 'boolean' ? { milestone: body.milestone } : {}),
      ...(typeof body.text === 'string' ? { text: sanitizeText(body.text) } : {}),
      ...(VALID_STATUSES.has(body.status as StepStatus) ? { status: body.status as StepStatus } : {}),
    };

    posts[idx] = next;
    savePosts();
    broadcast('post:updated', next);
    res.json({ post: next });
  });

  app.delete('/api/posts/:id', requireAuth, (req, res) => {
    const { id } = req.params;
    const exists = posts.some((p) => p.id === id);
    if (!exists) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    posts = posts.filter((p) => p.id !== id);
    savePosts();
    broadcast('post:deleted', { id });
    res.json({ ok: true, id });
  });

  app.delete('/api/posts', requireAuth, (_req, res) => {
    posts = [];
    savePosts();
    broadcast('feed:cleared', { clearedAt: new Date().toISOString() });
    res.json({ ok: true });
  });

  return app;
}

async function startServer() {
  const config = loadConfig();
  const app = createApiApp();

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(config.port, config.host, () => {
    console.log(`Relay listening on http://localhost:${config.port}`);
  });
}

if (process.env.VITEST !== 'true' && process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer().catch((err) => {
    console.error('Failed to start Relay server:', err);
    process.exit(1);
  });
}
