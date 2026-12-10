import { Archive, Eye, Flag, Pin, Star } from 'lucide-react';
import type { FeedPost, StepStatus, StreamDensity, StreamFontSize } from '../../types';
import { formatRelativeTime, STATUS_META } from '../../lib/status';
import { highlightStepText, normalizeEscapedNewlines } from '../../lib/highlight';
import { Badge } from '../../components/ui';

interface StreamTableProps {
  posts: FeedPost[];
  selectedIds: string[];
  focusedIndex: number;
  density: StreamDensity;
  fontSize: StreamFontSize;
  colorCoded: boolean;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll?: () => void;
  onInspect: (post: FeedPost) => void;
  onTogglePin: (post: FeedPost) => void;
  onToggleStar: (post: FeedPost) => void;
  onToggleMilestone: (post: FeedPost) => void;
  onToggleArchive: (post: FeedPost) => void;
  onFilterAgent: (agent: string) => void;
  onFilterChannel: (channel: string) => void;
}

const ROW_ACCENT: Record<StepStatus, string> = {
  working: 'border-l-4 border-l-sky-500 bg-sky-50/20 dark:bg-sky-950/15',
  done: 'border-l-4 border-l-emerald-500 bg-emerald-50/15 dark:bg-emerald-950/10',
  error: 'border-l-4 border-l-rose-500 bg-rose-50/30 dark:bg-rose-950/20',
  blocked: 'border-l-4 border-l-amber-500 bg-amber-50/25 dark:bg-amber-950/15',
  waiting_user: 'border-l-4 border-l-violet-500 bg-violet-50/25 dark:bg-violet-950/15',
  skipped: 'border-l-4 border-l-slate-400',
  canceled: 'border-l-4 border-l-zinc-400 opacity-80',
  note: 'border-l-4 border-l-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/15',
};

const CELL_PADDING: Record<StreamDensity, string> = {
  tight: 'px-2.5 py-1.5',
  cozy: 'px-3 py-2',
  normal: 'px-3.5 py-2.5',
  relaxed: 'px-4 py-3.5',
};

const FONT_SIZE_CLASS: Record<StreamFontSize, string> = {
  xs: 'text-[11.5px] leading-snug',
  sm: 'text-[13px] leading-normal',
  base: 'text-[14.5px] leading-relaxed',
  lg: 'text-base leading-relaxed',
};

/**
 * Tabular stream view for scanning high-volume Relay updates with status color coding,
 * adjustable density/font size, and inline row actions.
 */
export function StreamTable({
  posts,
  selectedIds,
  focusedIndex,
  density,
  fontSize,
  colorCoded,
  onToggleSelect,
  onToggleSelectAll,
  onInspect,
  onTogglePin,
  onToggleStar,
  onToggleMilestone,
  onToggleArchive,
  onFilterAgent,
  onFilterChannel,
}: StreamTableProps) {
  const cp = CELL_PADDING[density];
  const fs = FONT_SIZE_CLASS[fontSize];

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/90">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
            <th className={`${cp} w-8`}>
              {onToggleSelectAll ? (
                <input
                  type="checkbox"
                  checked={posts.length > 0 && posts.every((p) => selectedIds.includes(p.id))}
                  onChange={onToggleSelectAll}
                  aria-label="Select all visible rows"
                  title="Select or deselect all visible rows"
                  className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
              ) : (
                'Sel'
              )}
            </th>
            <th className={`${cp} whitespace-nowrap`}>Agent / Channel</th>
            <th className={`${cp} whitespace-nowrap`}>Status / Step</th>
            <th className={cp}>Update</th>
            <th className={`${cp} whitespace-nowrap text-right`}>When</th>
            <th className={`${cp} whitespace-nowrap text-right`}>Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
          {posts.map((post, index) => {
            const statusMeta = STATUS_META[post.status] || STATUS_META.note;
            const selected = selectedIds.includes(post.id);
            const focused = index === focusedIndex;
            const accent = colorCoded ? ROW_ACCENT[post.status] || '' : '';
            const text = normalizeEscapedNewlines(post.text);

            return (
              <tr
                key={post.id}
                className={`group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${accent} ${
                  focused ? 'ring-2 ring-inset ring-indigo-500/40' : ''
                }`}
              >
                <td className={`${cp} align-top`}>
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => onToggleSelect(post.id)}
                    aria-label={`Select step ${post.step} by ${post.agent}`}
                    className="mt-1 h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </td>

                <td className={`${cp} align-top whitespace-nowrap`}>
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => onFilterAgent(post.agent)}
                      className="text-left text-xs font-semibold text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400 cursor-pointer"
                    >
                      {post.agent}
                    </button>
                    <button
                      type="button"
                      onClick={() => onFilterChannel(post.channel)}
                      className="w-fit rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                    >
                      #{post.channel}
                    </button>
                  </div>
                </td>

                <td className={`${cp} align-top whitespace-nowrap`}>
                  <div className="flex flex-col gap-1">
                    <Badge className={statusMeta.badgeClass}>
                      <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                      {statusMeta.label}
                    </Badge>
                    <span className="font-mono text-[11px] text-slate-400">
                      step {post.step} · {post.phase}
                    </span>
                  </div>
                </td>

                <td className={`${cp} align-top min-w-[260px]`}>
                  <div className={`whitespace-pre-wrap text-slate-700 dark:text-slate-200 ${fs}`}>
                    {highlightStepText(text)}
                  </div>
                </td>

                <td
                  className={`${cp} align-top whitespace-nowrap text-right text-[11px] text-slate-400`}
                  title={post.created_at}
                >
                  {formatRelativeTime(post.created_at)}
                </td>

                <td className={`${cp} align-top whitespace-nowrap text-right`}>
                  <div className="inline-flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onTogglePin(post)}
                      title={post.pinned ? 'Unpin' : 'Pin'}
                      className={`rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                        post.pinned ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleStar(post)}
                      title={post.starred ? 'Unstar' : 'Star'}
                      className={`rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                        post.starred ? 'text-amber-500' : 'text-slate-400'
                      }`}
                    >
                      <Star className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleMilestone(post)}
                      title={post.milestone ? 'Remove milestone flag' : 'Mark as milestone'}
                      className={`rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                        post.milestone ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'
                      }`}
                    >
                      <Flag className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleArchive(post)}
                      title={post.archived ? 'Unarchive' : 'Archive'}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspect(post)}
                      title="Inspect JSON & details"
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
