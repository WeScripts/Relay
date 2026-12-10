/**
 * Simulates a diverse, multi-agent, multi-channel Relay stream covering all
 * Protocol v2 roles, phases, statuses, retry lineage, file locks, pinned/starred
 * highlights, HTTP codes, short git SHAs, and milestone closeouts.
 *
 * Usage:
 *   npm run simulate
 *   npm run simulate -- http://localhost:3045
 *   npm run simulate -- --clear
 */

const args = process.argv.slice(2);
const shouldClear = args.includes('--clear');
const urlArg = args.find((a) => /^https?:\/\//i.test(a));
const baseUrl = (urlArg || process.env.RELAY_URL || 'http://localhost:3045').replace(/\/$/, '');

const now = Date.now();
const iso = (offsetSec: number) => new Date(now + offsetSec * 1000).toISOString();

interface DemoEvent {
  schema: number;
  task_id: string;
  agent: string;
  channel: string;
  role: string;
  step: number;
  phase: 'start' | 'finish' | 'meta';
  parent_step: number | null;
  status: 'working' | 'done' | 'error' | 'blocked' | 'waiting_user' | 'skipped' | 'canceled' | 'note';
  milestone: boolean;
  closeout: boolean;
  text: string;
  metrics?: { duration_ms?: number; model?: string; tokens?: number; files_touched?: number };
  created_at: string;
  idempotency_key: string;
  pinAfter?: boolean;
  starAfter?: boolean;
}

const events: DemoEvent[] = [
  // 1. Antigravity on #relay-core — full feature lifecycle, file lock, pinned note, milestone
  {
    schema: 2,
    task_id: 'feat-sse-replay',
    agent: 'Antigravity',
    channel: 'relay-core',
    role: 'planner',
    step: 1,
    phase: 'start',
    parent_step: null,
    status: 'working',
    milestone: false,
    closeout: false,
    text: '[Planner] Auditing EventSource reconnect & Last-Event-ID replay in src/hooks/useFeedStream.ts.',
    created_at: iso(-1800),
    idempotency_key: 'demo-relay:1:start',
  },
  {
    schema: 2,
    task_id: 'feat-sse-replay',
    agent: 'Antigravity',
    channel: 'relay-core',
    role: 'planner',
    step: 1,
    phase: 'finish',
    parent_step: null,
    status: 'done',
    milestone: false,
    closeout: false,
    text: '[Planner] Scoped 200-event SSE ring buffer in server.ts and auto-resync on reconnect.',
    metrics: { duration_ms: 1420, model: 'gemini-2.5-pro', tokens: 1850, files_touched: 2 },
    created_at: iso(-1740),
    idempotency_key: 'demo-relay:1:finish',
  },
  {
    schema: 2,
    task_id: 'feat-sse-replay',
    agent: 'Antigravity',
    channel: 'relay-core',
    role: 'coder',
    step: 2,
    phase: 'meta',
    parent_step: null,
    status: 'note',
    milestone: false,
    closeout: false,
    text: '[Coder] Locks: server.ts, src/hooks/useFeedStream.ts (protocol v2 shared-file guard)',
    created_at: iso(-1680),
    idempotency_key: 'demo-relay:2:meta:1',
    pinAfter: true,
  },
  {
    schema: 2,
    task_id: 'feat-sse-replay',
    agent: 'Antigravity',
    channel: 'relay-core',
    role: 'coder',
    step: 2,
    phase: 'finish',
    parent_step: null,
    status: 'done',
    milestone: false,
    closeout: false,
    text: '[Coder] Implemented GET /api/stream replay (HTTP 200) and SQLite storage option in relay.config.json.',
    metrics: { duration_ms: 3840, model: 'gemini-2.5-pro', tokens: 4120, files_touched: 3 },
    created_at: iso(-1560),
    idempotency_key: 'demo-relay:2:finish',
  },
  {
    schema: 2,
    task_id: 'feat-sse-replay',
    agent: 'Antigravity',
    channel: 'relay-core',
    role: 'tester',
    step: 3,
    phase: 'finish',
    parent_step: null,
    status: 'done',
    milestone: true,
    closeout: true,
    text: '- Added Last-Event-ID SSE replay & optional SQLite backend\n- Verified 14/14 Vitest specs passing with 0 errors\n- Merged commit a1b2c3d into main (https://github.com/WeScripts/Relay)',
    metrics: { duration_ms: 2150, model: 'gemini-2.5-pro', tokens: 980, files_touched: 1 },
    created_at: iso(-1480),
    idempotency_key: 'demo-relay:3:finish',
    starAfter: true,
  },

  // 2. Claude Code on #auth-rate-limit — failure -> retry recovery (parent_step) -> reviewer approval
  {
    schema: 2,
    task_id: 'feat-rate-limit',
    agent: 'Claude Code',
    channel: 'auth-rate-limit',
    role: 'coder',
    step: 1,
    phase: 'finish',
    parent_step: null,
    status: 'done',
    milestone: false,
    closeout: false,
    text: '[Coder] Added sliding-window limiter middleware to POST /api/auth/login.',
    metrics: { duration_ms: 2950, model: 'claude-sonnet-4', tokens: 3200, files_touched: 2 },
    created_at: iso(-1320),
    idempotency_key: 'demo-auth:1:finish',
  },
  {
    schema: 2,
    task_id: 'feat-rate-limit',
    agent: 'Claude Code',
    channel: 'auth-rate-limit',
    role: 'tester',
    step: 2,
    phase: 'finish',
    parent_step: null,
    status: 'error',
    milestone: false,
    closeout: false,
    text: '[Tester] Integration test failed: Redis pipeline returned HTTP 500 on burst > 10 req/s.',
    metrics: { duration_ms: 1900, model: 'claude-sonnet-4', tokens: 1100, files_touched: 1 },
    created_at: iso(-1200),
    idempotency_key: 'demo-auth:2:finish',
  },
  {
    schema: 2,
    task_id: 'feat-rate-limit',
    agent: 'Claude Code',
    channel: 'auth-rate-limit',
    role: 'coder',
    step: 3,
    phase: 'start',
    parent_step: 2,
    status: 'working',
    milestone: false,
    closeout: false,
    text: '[Coder] Retrying Redis INCR/EXPIRE atomicity fix in src/auth/limiter.ts.',
    created_at: iso(-1140),
    idempotency_key: 'demo-auth:3:start',
  },
  {
    schema: 2,
    task_id: 'feat-rate-limit',
    agent: 'Claude Code',
    channel: 'auth-rate-limit',
    role: 'coder',
    step: 3,
    phase: 'finish',
    parent_step: 2,
    status: 'done',
    milestone: false,
    closeout: false,
    text: '[Coder] Fixed atomic Lua script in src/auth/limiter.ts; HTTP 429 burst protection verified.',
    metrics: { duration_ms: 2400, model: 'claude-sonnet-4', tokens: 2650, files_touched: 2 },
    created_at: iso(-1020),
    idempotency_key: 'demo-auth:3:finish',
  },
  {
    schema: 2,
    task_id: 'feat-rate-limit',
    agent: 'Claude Code',
    channel: 'auth-rate-limit',
    role: 'reviewer',
    step: 4,
    phase: 'finish',
    parent_step: null,
    status: 'done',
    milestone: true,
    closeout: true,
    text: '- Sliding-window limiter active on POST /api/auth/login\n- Recovered from step 2 Redis burst failure\n- Approved by reviewer (commit f9e8d7c, 12/12 tests passing)',
    metrics: { duration_ms: 1600, model: 'claude-sonnet-4', tokens: 1450, files_touched: 0 },
    created_at: iso(-900),
    idempotency_key: 'demo-auth:4:finish',
    starAfter: true,
  },

  // 3. Cursor on #payments-stripe — skipped step & waiting_user secret rotation gate
  {
    schema: 2,
    task_id: 'stripe-webhook-v2',
    agent: 'Cursor',
    channel: 'payments-stripe',
    role: 'coder',
    step: 1,
    phase: 'finish',
    parent_step: null,
    status: 'done',
    milestone: false,
    closeout: false,
    text: '[Coder] Added Stripe webhook signature verification on POST /api/webhooks/stripe.',
    metrics: { duration_ms: 3100, model: 'gpt-4.1', tokens: 2780, files_touched: 1 },
    created_at: iso(-780),
    idempotency_key: 'demo-pay:1:finish',
  },
  {
    schema: 2,
    task_id: 'stripe-webhook-v2',
    agent: 'Cursor',
    channel: 'payments-stripe',
    role: 'docs',
    step: 2,
    phase: 'finish',
    parent_step: null,
    status: 'skipped',
    milestone: false,
    closeout: false,
    text: '[Docs] Skipped OpenAPI schema regeneration; webhook payload unchanged.',
    created_at: iso(-720),
    idempotency_key: 'demo-pay:2:finish',
  },
  {
    schema: 2,
    task_id: 'stripe-webhook-v2',
    agent: 'Cursor',
    channel: 'payments-stripe',
    role: 'ops',
    step: 3,
    phase: 'meta',
    parent_step: null,
    status: 'waiting_user',
    milestone: false,
    closeout: false,
    text: '[Ops] Awaiting human approval to rotate STRIPE_WEBHOOK_SECRET in .env.example & staging.',
    created_at: iso(-600),
    idempotency_key: 'demo-pay:3:meta:1',
    pinAfter: true,
  },

  // 4. Windsurf on #db-migration — dry-run, schema migration, zero-downtime check
  {
    schema: 2,
    task_id: 'db-idx-posts',
    agent: 'Windsurf',
    channel: 'db-migration',
    role: 'planner',
    step: 1,
    phase: 'finish',
    parent_step: null,
    status: 'done',
    milestone: false,
    closeout: false,
    text: '[Planner] Planned concurrent index migration on posts(created_at DESC) with 0 warnings.',
    metrics: { duration_ms: 1120, model: 'o3-mini', tokens: 940, files_touched: 1 },
    created_at: iso(-520),
    idempotency_key: 'demo-db:1:finish',
  },
  {
    schema: 2,
    task_id: 'db-idx-posts',
    agent: 'Windsurf',
    channel: 'db-migration',
    role: 'ops',
    step: 2,
    phase: 'finish',
    parent_step: null,
    status: 'done',
    milestone: true,
    closeout: false,
    text: '[Ops] Applied migration 004_idx_posts.sql cleanly; query latency dropped from 48ms to 2ms.',
    metrics: { duration_ms: 2680, model: 'o3-mini', tokens: 1320, files_touched: 2 },
    created_at: iso(-420),
    idempotency_key: 'demo-db:2:finish',
  },

  // 5. GitHub Actions on #docs-api — CI lint, typecheck, build, and bundle export verification
  {
    schema: 2,
    task_id: 'ci-verify-main',
    agent: 'GitHub Actions',
    channel: 'docs-api',
    role: 'tester',
    step: 1,
    phase: 'finish',
    parent_step: null,
    status: 'done',
    milestone: false,
    closeout: false,
    text: '[Tester] CI workflow .github/workflows/ci.yml: tsc --noEmit, vitest, and vite build passed.',
    metrics: { duration_ms: 18400, model: 'ubuntu-latest', tokens: 0, files_touched: 0 },
    created_at: iso(-300),
    idempotency_key: 'demo-ci:1:finish',
  },
  {
    schema: 2,
    task_id: 'ci-verify-main',
    agent: 'GitHub Actions',
    channel: 'docs-api',
    role: 'docs',
    step: 2,
    phase: 'finish',
    parent_step: null,
    status: 'done',
    milestone: true,
    closeout: true,
    text: '- Verified README.md links & DESIGN.md tokens\n- Exported JSON, NDJSON, CSV, Markdown, and ZIP bundle artifacts\n- 0 errors across Node 20.x & 22.x',
    metrics: { duration_ms: 4200, model: 'ubuntu-latest', tokens: 0, files_touched: 2 },
    created_at: iso(-220),
    idempotency_key: 'demo-ci:2:finish',
  },

  // 6. Codex & Antigravity on #k8s-deploy — canceled, blocked (HTTP 403), and active working recovery
  {
    schema: 2,
    task_id: 'k8s-canary-rollout',
    agent: 'Codex',
    channel: 'k8s-deploy',
    role: 'ops',
    step: 1,
    phase: 'finish',
    parent_step: null,
    status: 'canceled',
    milestone: false,
    closeout: false,
    text: '[Ops] Canceled stale canary job build-418 prior to fresh rollout.',
    created_at: iso(-160),
    idempotency_key: 'demo-deploy:1:finish',
  },
  {
    schema: 2,
    task_id: 'k8s-canary-rollout',
    agent: 'Codex',
    channel: 'k8s-deploy',
    role: 'ops',
    step: 2,
    phase: 'meta',
    parent_step: null,
    status: 'blocked',
    milestone: false,
    closeout: false,
    text: '[Ops] Blocked: container registry returned HTTP 403 on image push (token expired).',
    created_at: iso(-110),
    idempotency_key: 'demo-deploy:2:meta:1',
  },
  {
    schema: 2,
    task_id: 'k8s-canary-rollout',
    agent: 'Antigravity',
    channel: 'k8s-deploy',
    role: 'ops',
    step: 3,
    phase: 'start',
    parent_step: 2,
    status: 'working',
    milestone: false,
    closeout: false,
    text: '[Ops] Refreshing registry credentials and retrying canary rollout (commit 7c8d9e0).',
    created_at: iso(-25),
    idempotency_key: 'demo-deploy:3:start',
  },
];

async function main() {
  if (shouldClear) {
    const del = await fetch(`${baseUrl}/api/posts`, { method: 'DELETE' });
    if (!del.ok) {
      throw new Error(`DELETE ${baseUrl}/api/posts failed (${del.status})`);
    }
    console.log(`Cleared existing posts at ${baseUrl}`);
  }

  let ok = 0;
  for (const event of events) {
    const { pinAfter, starAfter, ...payload } = event;
    const res = await fetch(`${baseUrl}/api/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`POST ${baseUrl}/api/posts failed (${res.status}): ${text}`);
    }
    const body = (await res.json()) as { post?: { id: string } };
    if (body.post?.id && (pinAfter || starAfter)) {
      await fetch(`${baseUrl}/api/posts/${body.post.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(pinAfter ? { pinned: true } : {}),
          ...(starAfter ? { starred: true } : {}),
        }),
      });
    }
    ok += 1;
  }
  console.log(`Simulated ${ok} diverse Protocol v2 events across 6 agents & 6 channels to ${baseUrl}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
