import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';
import type { CreatePostInput, FeedPost, StepPhase, StepStatus } from './src/types.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Runtime configuration resolved from environment variables and `relay.config.json`. */
export interface RelayConfig {
  port: number;
  host: string;
  dataFile: string;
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

  return {
    port: readCliPort() || Number(process.env.PORT || fileConfig.port || 3045),
    host: process.env.HOST || fileConfig.host || '0.0.0.0',
    dataFile: process.env.RELAY_DATA_FILE || fileConfig.dataFile || 'data/feed.json',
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
    .replace(/(Bearer\s+)[A-Za-z0-9._\-+=]+/gi, '$1[REDACTED]')
    .replace(/\bsk-[A-Za-z0-9_-]{16,}\b/g, '[REDACTED_KEY]')
    .replace(/\b(ghp|gho|ghu|ghs|glpat)-[A-Za-z0-9_-]{12,}\b/g, '[REDACTED_TOKEN]')
    .replace(
      /\b(password|passwd|secret|api_key|apikey|access_token|auth_token)\s*[:=]\s*(['"]?)[^\s'"]+\2/gi,
      '$1=[REDACTED]'
    )
    .replace(/(https?:\/\/)([^:\s/@]+):([^@\s/]+)@/gi, '$1[REDACTED]:[REDACTED]@');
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
  maxPosts?: number;
  apiKey?: string;
}

/**
 * Creates and configures the Relay Express application with JSON persistence,
 * SSE live streaming (`/api/stream`), optional Bearer/header auth, and CRUD endpoints.
 */
export function createApiApp(options: ApiAppOptions = {}) {
  const config = loadConfig();
  const dataFile = path.resolve(__dirname, options.dataFile ?? config.dataFile);
  const maxPosts = options.maxPosts ?? config.maxPosts;
  const apiKey = options.apiKey ?? config.apiKey;

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const sseClients = new Set<Response>();
  let posts: FeedPost[] = [];

  function ensureDataDir() {
    const dir = path.dirname(dataFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  function loadPosts() {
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
    ensureDataDir();
    fs.writeFileSync(dataFile, JSON.stringify(posts.slice(0, maxPosts), null, 2), 'utf8');
  }

  function broadcast(event: string, data: unknown) {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(payload);
      } catch {
        sseClients.delete(res);
      }
    }
  }

  function requireAuth(req: Request, res: Response, next: NextFunction) {
    if (!apiKey) return next();
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (token !== apiKey) {
      return res.status(401).json({ error: 'Unauthorized: invalid or missing Bearer token' });
    }
    next();
  }

  loadPosts();

  function createAndStorePost(input: CreatePostInput): { post: FeedPost; deduplicated: boolean } {
    const agent = sanitizeText(input.agent || 'AI Agent').trim() || 'AI Agent';
    const channel = normalizeSlug(input.channel, 'general');
    const task_id = normalizeSlug(input.task_id, channel);
    const role = typeof input.role === 'string' && input.role.trim() ? input.role.trim().toLowerCase() : 'coder';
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
    const idempotency_key =
      typeof input.idempotency_key === 'string' && input.idempotency_key.trim()
        ? input.idempotency_key.trim()
        : defaultKey;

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
      authRequired: Boolean(apiKey),
    });
  });

  app.get('/api/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(': connected\n\n');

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

  app.get('/api/posts', (req, res) => {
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
