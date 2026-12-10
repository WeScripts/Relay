import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AgentVelocityStat } from '../../types';
import { formatDurationMs, formatRelativeTime } from '../../lib/status';
import { Card } from '../../components/ui';
import { AgentAvatar } from '../feed/AgentAvatar';
import { AgentSparkline } from '../feed/AgentSparkline';

/** Recharts stacked outcome chart and per-agent throughput/token telemetry table. */
export function AgentVelocityDashboard({ stats }: { stats: AgentVelocityStat[] }) {
  const chartData = stats.map((s) => ({
    name: s.agent,
    Done: s.doneCount,
    Errors: s.errorCount,
    Other: Math.max(0, s.totalPosts - s.doneCount - s.errorCount),
  }));

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Agent Velocity & Cadence
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Side-by-side throughput, error rates, average step duration, and token consumption per agent.
        </p>
      </div>

      {stats.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate-500">
          No agent telemetry yet.
        </Card>
      ) : (
        <>
          <Card className="p-4">
            <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Step Outcomes by Agent
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgba(15, 23, 42, 0.95)',
                      borderColor: 'rgba(148, 163, 184, 0.25)',
                      borderRadius: '0.5rem',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                    itemStyle={{ color: '#e2e8f0' }}
                    labelStyle={{ color: '#f8fafc', fontWeight: 600 }}
                  />
                  <Legend />
                  <Bar dataKey="Done" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Other" stackId="a" fill="#6366f1" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Errors" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Agent</th>
                    <th className="px-4 py-2.5 font-medium">Steps</th>
                    <th className="px-4 py-2.5 font-medium">Velocity</th>
                    <th className="px-4 py-2.5 font-medium">Avg Duration</th>
                    <th className="px-4 py-2.5 font-medium">Tokens</th>
                    <th className="px-4 py-2.5 font-medium">Pulse</th>
                    <th className="px-4 py-2.5 font-medium">Last Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {stats.map((s) => (
                    <tr key={s.agent} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <AgentAvatar agent={s.agent} size="sm" />
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {s.agent}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {s.totalPosts} ({s.doneCount} done · {s.errorCount} err)
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                        {s.stepsPerMinute} steps/min
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-600 dark:text-slate-300">
                        {s.avgDurationMs > 0 ? formatDurationMs(s.avgDurationMs) : '—'}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {s.totalTokens > 0 ? s.totalTokens.toLocaleString() : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <AgentSparkline values={s.sparkline} />
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-500 dark:text-slate-400">
                        {formatRelativeTime(s.lastActiveAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
