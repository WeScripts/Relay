import { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import type { ChannelRun } from '../../types';
import { formatDurationMs, formatRelativeTime, STATUS_META } from '../../lib/status';
import { buildMarkdownExport, buildRelayZipBundle, triggerDownload } from '../../lib/export';
import { Badge, Button, Card } from '../../components/ui';

/** Summarizes active and completed task runs grouped by `#channel` with MD/ZIP exports. */
export function ChannelRunsPanel({
  runs,
  onSelectChannel,
}: {
  runs: ChannelRun[];
  onSelectChannel: (channel: string) => void;
}) {
  const [compact, setCompact] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Channel Runs ({runs.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Active and completed agent sessions grouped by <code className="font-mono">#channel</code>.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setCompact(false)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
              !compact
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Comfortable
          </button>
          <button
            type="button"
            onClick={() => setCompact(true)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
              compact
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Compact
          </button>
        </div>
      </div>

      <Card className="overflow-hidden">
        {runs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No channel runs yet. Post a step update or copy a Start-of-Chat prompt to begin.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Channel</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Agents</th>
                  <th className="px-4 py-2.5 font-medium">Steps (Done / Err)</th>
                  <th className="px-4 py-2.5 font-medium">Duration</th>
                  <th className="px-4 py-2.5 font-medium">Updated</th>
                  <th className="px-4 py-2.5 text-right font-medium">Export</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {runs.map((run) => {
                  const meta = STATUS_META[run.latestStatus] || STATUS_META.note;
                  const pad = compact ? 'py-2' : 'py-3';
                  return (
                    <tr
                      key={run.channel}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className={`px-4 ${pad}`}>
                        <button
                          type="button"
                          onClick={() => onSelectChannel(run.channel)}
                          className="font-mono font-semibold text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                        >
                          #{run.channel}
                        </button>
                      </td>
                      <td className={`px-4 ${pad}`}>
                        <Badge className={meta.badgeClass}>
                          <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                          {meta.label}
                        </Badge>
                      </td>
                      <td className={`px-4 ${pad} text-slate-700 dark:text-slate-200`}>
                        {run.agents.join(', ')}
                      </td>
                      <td className={`px-4 ${pad} font-mono text-slate-600 dark:text-slate-300`}>
                        {run.totalSteps} ({run.doneSteps} /{' '}
                        <span className={run.errorSteps > 0 ? 'text-rose-600 font-semibold' : ''}>
                          {run.errorSteps}
                        </span>
                        )
                      </td>
                      <td className={`px-4 ${pad} text-slate-600 dark:text-slate-300`}>
                        {formatDurationMs(run.durationMs)}
                      </td>
                      <td className={`px-4 ${pad} text-slate-500`}>
                        {formatRelativeTime(run.updatedAt)}
                      </td>
                      <td className={`px-4 ${pad} text-right`}>
                        <div className="inline-flex items-center gap-1">
                          <Button
                            onClick={() =>
                              triggerDownload(
                                `relay-${run.channel}.md`,
                                buildMarkdownExport(run.posts, `#${run.channel} Run`),
                                'text/markdown;charset=utf-8'
                              )
                            }
                          >
                            <FileText className="h-3 w-3" />
                            MD
                          </Button>
                          <Button
                            onClick={() =>
                              triggerDownload(
                                `relay-${run.channel}.zip`,
                                buildRelayZipBundle(run.posts, run.channel),
                                'application/zip'
                              )
                            }
                          >
                            <Download className="h-3 w-3" />
                            ZIP
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
