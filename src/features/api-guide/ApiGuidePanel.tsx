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

  async function triggerTestPost() {
    setSending(true);
    setSentNote('');
    try {
      await onSendSample({
        agent: 'Relay Demo',
        channel: 'demo-run',
        role: 'tester',
        step: Math.floor(Math.random() * 9) + 1,
        phase: 'finish',
        status: 'done',
        milestone: true,
        text: '[Tester] Verified live SSE stream via POST /api/posts — all checks passed.',
        metrics: { duration_ms: 1450, model: 'demo-agent', tokens: 320 },
      });
      setSentNote('Sample step posted! Check the Live Stream tab.');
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

        <Button variant="primary" onClick={triggerTestPost} disabled={sending}>
          <Play className="h-3.5 w-3.5" />
          {sending ? 'Sending...' : 'Send Test Event'}
        </Button>
      </div>

      {sentNote && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          {sentNote}
        </div>
      )}

      <Card className="space-y-3 p-4">
        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          Endpoints
        </div>
        <ul className="space-y-1.5 font-mono text-xs text-slate-600 dark:text-slate-300">
          <li><span className="font-semibold text-emerald-600">GET</span> /api/stream — Live SSE stream (`post:created`, `post:updated`, `post:deleted`)</li>
          <li><span className="font-semibold text-indigo-600">POST</span> /api/posts — Create idempotent step event</li>
          <li><span className="font-semibold text-emerald-600">GET</span> /api/post?agent=...&amp;channel=...&amp;text=... — GET-only webhook fallback</li>
          <li><span className="font-semibold text-emerald-600">GET</span> /api/posts — List stored posts (`?agent=&amp;channel=&amp;status=`)</li>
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
