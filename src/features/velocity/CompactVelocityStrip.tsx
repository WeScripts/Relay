import type { AgentVelocityStat } from '../../types';
import { STATUS_META } from '../../lib/status';
import { AgentAvatar } from '../feed/AgentAvatar';
import { AgentSparkline } from '../feed/AgentSparkline';

/** Horizontal quick-filter strip displaying each active agent's status and sparkline. */
export function CompactVelocityStrip({
  stats,
  onSelectAgent,
}: {
  stats: AgentVelocityStat[];
  onSelectAgent: (agent: string) => void;
}) {
  if (stats.length === 0) return null;

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1">
      {stats.slice(0, 6).map((stat) => {
        const meta = STATUS_META[stat.latestStatus] || STATUS_META.note;
        return (
          <button
            key={stat.agent}
            type="button"
            onClick={() => onSelectAgent(stat.agent)}
            className="flex shrink-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left transition-colors hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700 cursor-pointer"
          >
            <AgentAvatar agent={stat.agent} size="sm" />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {stat.agent}
                </span>
                <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
              </div>
              <div className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                {stat.totalPosts} steps · {stat.stepsPerMinute}/m
              </div>
            </div>
            <AgentSparkline values={stat.sparkline} />
          </button>
        );
      })}
    </div>
  );
}
