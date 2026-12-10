// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApiApp, redactSecrets } from './server';

const tempDirs: string[] = [];

function makeTempDataFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-test-'));
  tempDirs.push(dir);
  return path.join(dir, 'feed.json');
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('Relay API server', () => {
  it('redacts bearer tokens, API keys, and credential URLs', () => {
    const input =
      'Authorization: Bearer secret/token+123 sk-1234567890abcdef1234 sk_live_abcdef12345678 AKIAIOSFODNN7EXAMPLE xoxb-123456-abcdef AIzaSyDaGmWKa4JsXZ-1234567 npm_1234567890abcdef12 password="my secret" postgres://dbuser:dbpass@localhost:5432/app redis://:rpass@cache:6379 mongodb://muser:mpass@mongo:27017 amqp://quser:qpass@rabbit:5672 https://alice:hunter2@example.com/api';
    const redacted = redactSecrets(input);
    expect(redacted).not.toContain('secret/token+123');
    expect(redacted).not.toContain('sk-1234567890abcdef1234');
    expect(redacted).not.toContain('sk_live_abcdef12345678');
    expect(redacted).not.toContain('AKIAIOSFODNN7EXAMPLE');
    expect(redacted).not.toContain('xoxb-123456-abcdef');
    expect(redacted).not.toContain('AIzaSyDaGmWKa4JsXZ-1234567');
    expect(redacted).not.toContain('npm_1234567890abcdef12');
    expect(redacted).not.toContain('my secret');
    expect(redacted).not.toContain('dbpass');
    expect(redacted).not.toContain('rpass');
    expect(redacted).not.toContain('mpass');
    expect(redacted).not.toContain('qpass');
    expect(redacted).not.toContain('hunter2');
    expect(redacted).toContain('[REDACTED]');
  });

  it('creates, deduplicates by idempotency_key, filters, updates, and deletes posts', async () => {
    const app = createApiApp({ dataFile: makeTempDataFile() });

    const created = await request(app).post('/api/posts').send({
      agent: 'Claude Code',
      channel: 'auth-flow',
      role: 'coder',
      step: 1,
      phase: 'finish',
      status: 'done',
      milestone: true,
      text: '[Coder] Implemented session token validation.',
      idempotency_key: 'auth-flow:1:finish',
    });

    expect(created.status).toBe(201);
    expect(created.body.deduplicated).toBe(false);
    expect(created.body.post.closeout).toBe(true);

    const dup = await request(app).post('/api/posts').send({
      agent: 'Claude Code',
      channel: 'auth-flow',
      step: 1,
      phase: 'finish',
      text: 'Retry',
      idempotency_key: 'auth-flow:1:finish',
    });

    expect(dup.status).toBe(200);
    expect(dup.body.deduplicated).toBe(true);

    const list = await request(app).get('/api/posts?channel=auth-flow');
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);

    const id = created.body.post.id;
    const patched = await request(app).patch(`/api/posts/${id}`).send({ pinned: true });
    expect(patched.status).toBe(200);
    expect(patched.body.post.pinned).toBe(true);

    const deleted = await request(app).delete(`/api/posts/${id}`);
    expect(deleted.status).toBe(200);

    const afterDelete = await request(app).get('/api/posts');
    expect(afterDelete.body.total).toBe(0);
  });

  it('enforces Bearer token and x-relay-key when apiKey is configured and sets security headers', async () => {
    const app = createApiApp({ dataFile: makeTempDataFile(), apiKey: 'top-secret' });

    const unauthorizedPost = await request(app).post('/api/posts').send({ text: 'hello' });
    expect(unauthorizedPost.status).toBe(401);
    expect(unauthorizedPost.headers['x-content-type-options']).toBe('nosniff');
    expect(unauthorizedPost.headers['x-frame-options']).toBe('DENY');
    expect(unauthorizedPost.headers['referrer-policy']).toBe('same-origin');

    const unauthorizedGet = await request(app).get('/api/posts');
    expect(unauthorizedGet.status).toBe(401);

    const authorizedBearer = await request(app)
      .post('/api/posts')
      .set('Authorization', 'Bearer top-secret')
      .send({ agent: 'Cursor', channel: 'ui', text: 'hello' });
    expect(authorizedBearer.status).toBe(201);

    const authorizedHeader = await request(app)
      .get('/api/posts')
      .set('x-relay-key', 'top-secret');
    expect(authorizedHeader.status).toBe(200);
    expect(authorizedHeader.body.total).toBe(1);
  });

  it('supports bulk updates via PATCH /api/posts/bulk', async () => {
    const app = createApiApp({ dataFile: makeTempDataFile() });

    const p1 = await request(app).post('/api/posts').send({ agent: 'A', channel: 'c1', step: 1, text: 'One' });
    const p2 = await request(app).post('/api/posts').send({ agent: 'B', channel: 'c1', step: 2, text: 'Two' });
    const ids = [p1.body.post.id, p2.body.post.id];

    const bulk = await request(app).patch('/api/posts/bulk').send({
      ids,
      patch: { pinned: true, milestone: true },
    });
    expect(bulk.status).toBe(200);
    expect(bulk.body.posts).toHaveLength(2);
    expect(bulk.body.posts.every((p: { pinned: boolean; milestone: boolean }) => p.pinned && p.milestone)).toBe(true);
  });

  it('supports optional SQLite storage backend and reports storage in /api/health', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-sqlite-'));
    tempDirs.push(dir);
    const dbPath = path.join(dir, 'feed.db');

    const app = createApiApp({ storage: 'sqlite', sqliteFile: dbPath });
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(['sqlite', 'json']).toContain(health.body.storage);

    const created = await request(app).post('/api/posts').send({
      agent: 'Antigravity',
      channel: 'sqlite-test',
      text: '[Coder] Persisted to optional SQLite store.',
    });
    expect(created.status).toBe(201);

    const appReloaded = createApiApp({ storage: 'sqlite', sqliteFile: dbPath });
    const listed = await request(appReloaded).get('/api/posts');
    expect(listed.status).toBe(200);
    expect(listed.body.total).toBe(1);
    expect(listed.body.posts[0].channel).toBe('sqlite-test');

    app.locals.closeStore?.();
    appReloaded.locals.closeStore?.();
  });
});
