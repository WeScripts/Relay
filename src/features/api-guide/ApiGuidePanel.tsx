import { useState } from 'react';
import { Play } from 'lucide-react';
import type { CreatePostInput } from '../../types';
import { Button, Card } from '../../components/ui';

/** Interactive API quickstart panel with `curl` / `GET /api/post` snippets and a live test sender. */
export function ApiGuidePanel({
  onSendSample,
}: {
  onSendSample: (input: CreatePostInput) => Promise<unknown>;
}) {
  const [sending, setSending] = useState(false);
  const [sentNote, setSentNote] = useState('');
  const [errorNote, setErrorNote] = useState<string | null>(null);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3045';

  const curlSnippet = `curl -X POST ${origin}/api/posts \\
  -H "Content-Type: application/json" \\
  -d '{
    "agent": "Claude Code",
    "channel": "demo-run",
    "role": "coder",
    "step": 1,
    "phase": "finish",
    "status": "done",
    "milestone": true,
    "text": "[Coder] Refactored src/lib/session.ts and 12 tests passed."
  }'`;

  async function triggerScenarioPost(kind: 'working' | 'done' | 'error' | 'waiting_user' | 'milestone') {
    setSending(true);
    setSentNote('');
    setErrorNote(null);
    const step = Math.floor(Math.random() * 9) + 1;
    const payloads: Record<typeof kind, CreatePostInput> = {
      working: {
        agent: 'Relay Demo',
        channel: 'demo-run',
        role: 'coder',
        step,
        phase: 'start',
        status: 'working',
        text: '[Coder] Implementing rate-limit middleware in src/auth/limiter.ts.',
      },
      done: {
        agent: 'Relay Demo',
        channel: 'demo-run',
        role: 'tester',
        step,
        phase: 'finish',
        status: 'done',
        text: '[Tester] Verified live SSE stream via POST /api/posts — 12/12 checks passed.',
        metrics: { duration_ms: 1450, model: 'demo-agent', tokens: 320 },
      },
      error: {
        agent: 'Relay Demo',
        channel: 'demo-run',
        role: 'tester',
        step,
        phase: 'finish',
        status: 'error',
        text: '[Tester] Integration test failed: Redis connection refused (HTTP 500).',
      },
      waiting_user: {
        agent: 'Relay Demo',
        channel: 'demo-run',
        role: 'ops',
        step,
        phase: 'meta',
        status: 'waiting_user',
        text: '[Ops] Awaiting human approval before rotating staging API keys.',
      },
      milestone: {
        agent: 'Relay Demo',
        channel: 'demo-run',
        role: 'ops',
        step,
        phase: 'finish',
        status: 'done',
        milestone: true,
        closeout: true,
        text: '- Completed demo workflow\n- Verified 12/12 tests passing\n- Ready for merge into main',
        metrics: { duration_ms: 2100, model: 'demo-agent', tokens: 640 },
      },
    };
    try {
      await onSendSample(payloads[kind]);
      setSentNote(`Posted "${kind}" sample event! Check the Live Stream tab.`);
    } catch (err) {
      setErrorNote(err instanceof Error ? err.message : 'Failed to send sample event.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            HTTP & SSE API Reference
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ingest steps from any CLI, webhook, or script via REST or URL query parameters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="primary" onClick={() => void triggerScenarioPost('done')} disabled={sending}>
            <Play className="h-3.5 w-3.5" />
            {sending ? 'Sending...' : 'Send Done'}
          </Button>
          <Button onClick={() => void triggerScenarioPost('working')} disabled={sending}>
            Working
          </Button>
          <Button onClick={() => void triggerScenarioPost('error')} disabled={sending}>
            Error
          </Button>
          <Button onClick={() => void triggerScenarioPost('waiting_user')} disabled={sending}>
            Waiting User
          </Button>
          <Button onClick={() => void triggerScenarioPost('milestone')} disabled={sending}>
            Milestone
          </Button>
        </div>
      </div>

      {sentNote && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          {sentNote}
        </div>
      )}

      {errorNote && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
        >
          {errorNote}
        </div>
      )}

      <Card className="space-y-3 p-4">
        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          Endpoints
        </div>
        <ul className="space-y-1.5 font-mono text-xs text-slate-600 dark:text-slate-300">
          <li>
            <span className="font-semibold text-emerald-600">GET</span> /api/stream — Live SSE stream (
            <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">post:created</code>,{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">post:updated</code>,{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">post:deleted</code>)
          </li>
          <li><span className="font-semibold text-indigo-600">POST</span> /api/posts — Create idempotent step event</li>
          <li><span className="font-semibold text-emerald-600">GET</span> /api/post?agent=...&amp;channel=...&amp;text=... — GET-only webhook fallback</li>
          <li>
            <span className="font-semibold text-emerald-600">GET</span> /api/posts — List stored posts (
            <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">?agent=&amp;channel=&amp;status=</code>)
          </li>
        </ul>

        <div className="pt-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
          Example cURL
        </div>
        <pre className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
          {curlSnippet}
        </pre>
      </Card>
    </div>
  );
}
