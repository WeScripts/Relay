const PALETTE = [
  'bg-indigo-600 text-white',
  'bg-emerald-600 text-white',
  'bg-amber-600 text-white',
  'bg-sky-600 text-white',
  'bg-violet-600 text-white',
  'bg-rose-600 text-white',
  'bg-teal-600 text-white',
];

function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

/** Deterministic colored monogram avatar derived from the agent name. */
export function AgentAvatar({ agent, size = 'md' }: { agent: string; size?: 'sm' | 'md' }) {
  const initials = agent
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const color = PALETTE[hashString(agent) % PALETTE.length];
  const dims = size === 'sm' ? 'h-6 w-6 text-[10px]' : 'h-8 w-8 text-xs';

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-lg font-semibold ${dims} ${color}`}
      title={agent}
    >
      {initials || 'AI'}
    </div>
  );
}
