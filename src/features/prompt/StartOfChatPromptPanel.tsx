import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button, Card } from '../../components/ui';

const AGENT_PRESETS = ['Antigravity', 'Claude Code', 'Cursor', 'Codex', 'Windsurf', 'Custom'];
type Verbosity = 'minimal' | 'standard' | 'full';
type AiScenario = 'single' | 'parallel' | 'recovery' | 'ci';

/** Interactive generator for copy-pasteable Protocol v2 Start-of-Chat AI prompts. */
export function StartOfChatPromptPanel() {
  const [agent, setAgent] = useState('Claude Code');
  const [customAgent, setCustomAgent] = useState('');
  const [channel, setChannel] = useState('feature-work');
  const [verbosity, setVerbosity] = useState<Verbosity>('standard');
  const [scenario, setScenario] = useState<AiScenario>('single');
  const [includeAuth, setIncludeAuth] = useState(false);
  const [includeGetFallback, setIncludeGetFallback] = useState(true);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const effectiveAgent = agent === 'Custom' ? customAgent.trim() || 'AI Agent' : agent;
  const cleanChannel = channel.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-') || 'general';
  const endpoint =
    typeof window !== 'undefined' ? `${window.location.origin}/api/posts` : 'http://localhost:3045/api/posts';

  const promptText = useMemo(() => {
    const cadenceRule =
      verbosity === 'minimal'
        ? '- Post only on major milestones, errors, or waiting_user prompts.'
        : verbosity === 'standard'
          ? '- Post phase: "start" (working) when beginning a step and phase: "finish" (done|error) when completing it.'
          : '- Post phase: "start" (working), phase: "finish" (done|error|skipped), and phase: "meta" notes with duration_ms & token estimates.';

    const scenarioRules =
      scenario === 'parallel'
        ? `- Before editing shared files: post phase: "meta", status: "note" with text "[Coder] Locks: <paths>".\n- If another agent/task is locking your target files, post status: "blocked" (phase: "meta") and wait.`
        : scenario === 'recovery'
          ? `- On step N failure: finish step N with status: "error", then start step N+1 with parent_step: N.\n- Two consecutive status: "error" finishes -> post status: "blocked" (phase: "meta"), stop, and ask the human.`
          : scenario === 'ci'
            ? `- Do not pause for waiting_user unless modifying secrets/CI; emit a final milestone: true, closeout: true summary on completion.`
            : `- Summarize completed stages with milestone: true and closeout: true.`;

    const authHeader = includeAuth ? `\nAuthorization: Bearer <RELAY_API_KEY>` : '';
    const getOrigin = endpoint.replace(/\/api\/posts$/, '');
    const getFallbackBlock = includeGetFallback
      ? `\n\nGET Fallback (for curl-only / sandboxed environments):\nGET ${getOrigin}/api/post?agent=${encodeURIComponent(effectiveAgent)}&channel=${encodeURIComponent(cleanChannel)}&status=note&phase=meta&text=<urlencoded>`
      : '';

    return `Before or after each step you perform, post a live progress update to my Relay feed so I can monitor your work in real time.

Identity & Channel:
- agent: "${effectiveAgent}"
- channel: "${cleanChannel}" (keeps this chat isolated from concurrent AI sessions)
- task_id: "${cleanChannel}"

Protocol Rules:
${cadenceRule}
${scenarioRules}
- Consuming steps use idempotency_key: "<task_id>:<step>:<phase>".
- Non-consuming notes (note|waiting_user|blocked) use phase: "meta" and idempotency_key: "<task_id>:<step>:meta:<nonce>".
- Security: Never post tokens, passwords, .env contents, or secrets.

POST ${endpoint}
Content-Type: application/json${authHeader}
Body:
{
  "schema": 2,
  "task_id": "${cleanChannel}",
  "agent": "${effectiveAgent}",
  "channel": "${cleanChannel}",
  "role": "planner|coder|tester|reviewer|ops|docs",
  "step": <integer>,
  "phase": "start|finish|meta",
  "parent_step": null,
  "status": "working|done|error|blocked|waiting_user|skipped|canceled|note",
  "milestone": <boolean>,
  "closeout": <boolean>,
  "text": "<concise step summary>",
  "created_at": "<ISO-8601 UTC>",
  "idempotency_key": "${cleanChannel}:<step>:<phase>"
}${getFallbackBlock}`;
  }, [cleanChannel, effectiveAgent, endpoint, includeAuth, includeGetFallback, scenario, verbosity]);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Start-of-Chat Prompt Generator
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Paste this prompt at the start of any AI coding session (or into your global agent rules) to stream steps live into Relay.
        </p>
      </div>

      <Card className="space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {AGENT_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setAgent(preset)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                agent === preset
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {agent === 'Custom' && (
            <label className="block text-xs">
              <span className="mb-1 block font-medium text-slate-600 dark:text-slate-300">
                Custom Agent Name
              </span>
              <input
                value={customAgent}
                onChange={(e) => setCustomAgent(e.target.value)}
                placeholder="My Agent"
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
          )}

          <label className="block text-xs">
            <span className="mb-1 block font-medium text-slate-600 dark:text-slate-300">
              Task Channel (#channel)
            </span>
            <input
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              placeholder="feature-work"
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </label>

          <label className="block text-xs">
            <span className="mb-1 block font-medium text-slate-600 dark:text-slate-300">
              AI Usage Scenario
            </span>
            <select
              value={scenario}
              onChange={(e) => setScenario(e.target.value as AiScenario)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="single">Single Agent (Default)</option>
              <option value="parallel">Multi-Agent / File Locks</option>
              <option value="recovery">Error Recovery &amp; Escalation</option>
              <option value="ci">CI / Headless Runner</option>
            </select>
          </label>

          <label className="block text-xs">
            <span className="mb-1 block font-medium text-slate-600 dark:text-slate-300">
              Logging Verbosity
            </span>
            <select
              value={verbosity}
              onChange={(e) => setVerbosity(e.target.value as Verbosity)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="minimal">Minimal (Milestones &amp; Errors)</option>
              <option value="standard">Standard (Start &amp; Finish per Step)</option>
              <option value="full">Full (Steps + Meta Notes + Metrics)</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeGetFallback}
              onChange={(e) => setIncludeGetFallback(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            Include GET fallback snippet
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeAuth}
              onChange={(e) => setIncludeAuth(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            Include Bearer auth header
          </label>
        </div>

        <div className="relative">
          <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-800 sm:whitespace-pre sm:p-4 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
            {promptText}
          </pre>
          <div className="mt-3 flex justify-end">
            <Button variant="primary" size="md" onClick={copyPrompt}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied Prompt!' : 'Copy Start-of-Chat Prompt'}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
