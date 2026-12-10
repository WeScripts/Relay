import { useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import type { CreatePostInput, StepPhase, StepStatus } from '../../types';
import { Button, Card } from '../../components/ui';

interface PostComposerProps {
  agents: string[];
  channels: string[];
  onSubmit: (input: CreatePostInput) => Promise<unknown>;
}

/** Inline form for manually publishing a Protocol v2 step or note update to Relay. */
export function PostComposer({ agents, channels, onSubmit }: PostComposerProps) {
  const [agent, setAgent] = useState('Relay User');
  const [channel, setChannel] = useState('general');
  const [role, setRole] = useState('coder');
  const [status, setStatus] = useState<StepStatus>('note');
  const [phase, setPhase] = useState<StepPhase>('meta');
  const [milestone, setMilestone] = useState(false);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        agent: agent.trim() || 'Relay User',
        channel: channel.trim() || 'general',
        role,
        status,
        phase,
        milestone,
        text: text.trim(),
      });
      setText('');
      setMilestone(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post update.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="p-3.5">
      <form onSubmit={handleSubmit} className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <input
            list="relay-agents-list"
            value={agent}
            onChange={(e) => setAgent(e.target.value)}
            placeholder="Agent (e.g. Claude Code)"
            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <datalist id="relay-agents-list">
            {agents.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>

          <input
            list="relay-channels-list"
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            placeholder="Channel (e.g. auth-refactor)"
            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <datalist id="relay-channels-list">
            {channels.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>

          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="planner">role: planner</option>
            <option value="coder">role: coder</option>
            <option value="tester">role: tester</option>
            <option value="reviewer">role: reviewer</option>
            <option value="ops">role: ops</option>
            <option value="docs">role: docs</option>
          </select>

          <select
            value={status}
            onChange={(e) => {
              const val = e.target.value as StepStatus;
              setStatus(val);
              setPhase(val === 'working' ? 'start' : val === 'note' || val === 'blocked' || val === 'waiting_user' ? 'meta' : 'finish');
            }}
            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="note">status: note</option>
            <option value="working">status: working</option>
            <option value="done">status: done</option>
            <option value="error">status: error</option>
            <option value="blocked">status: blocked</option>
            <option value="waiting_user">status: waiting_user</option>
          </select>
        </div>

        <textarea
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Post a manual step update, note, or milestone..."
          className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        <div className="flex items-center justify-between">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={milestone}
              onChange={(e) => setMilestone(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            Mark as milestone
          </label>

          <Button type="submit" variant="primary" disabled={!text.trim() || submitting}>
            <Send className="h-3.5 w-3.5" />
            {submitting ? 'Posting...' : 'Post Update'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
