import { useState } from 'react';
import { Archive, ChevronDown, ChevronUp, Eye, Flag, Pin, Star } from 'lucide-react';
import type { FeedPost, StreamDensity, StreamFontSize } from '../../types';
import { formatRelativeTime, STATUS_META } from '../../lib/status';
import { highlightStepText, normalizeEscapedNewlines } from '../../lib/highlight';
import { Badge } from '../../components/ui';
import { AgentAvatar } from './AgentAvatar';

interface TimelineItemProps {
  post: FeedPost;
  selected: boolean;
  focused: boolean;
  density?: StreamDensity;
  fontSize?: StreamFontSize;
  colorCoded?: boolean;
  onToggleSelect: (id: string) => void;
  onInspect: (post: FeedPost) => void;
  onTogglePin: (post: FeedPost) => void;
  onToggleStar: (post: FeedPost) => void;
  onToggleMilestone: (post: FeedPost) => void;
  onToggleArchive: (post: FeedPost) => void;
  onFilterAgent: (agent: string) => void;
  onFilterChannel: (channel: string) => void;
}

const DENSITY_CLASSES: Record<
  StreamDensity,
  { card: string; row: string; footer: string }
> = {
  tight: {
    card: 'rounded-lg p-2',
    row: 'gap-2',
    footer: 'mt-1',
  },
  cozy: {
    card: 'rounded-xl p-2.5',
    row: 'gap-2.5',
    footer: 'mt-1.5',
  },
  normal: {
    card: 'rounded-xl p-3.5',
    row: 'gap-3',
    footer: 'mt-2',
  },
  relaxed: {
    card: 'rounded-xl p-4.5',
    row: 'gap-3.5',
    footer: 'mt-2.5',
  },
};

const FONT_SIZE_CLASSES: Record<StreamFontSize, string> = {
  xs: 'mt-1 text-[11.5px] leading-snug',
  sm: 'mt-1.5 text-[13px] leading-relaxed',
  base: 'mt-1.5 text-[14.5px] leading-relaxed',
  lg: 'mt-2 text-base leading-relaxed',
};

export function TimelineItem({
  post,
  selected,
  focused,
  density = 'normal',
  fontSize = 'sm',
  colorCoded = true,
  onToggleSelect,
  onInspect,
  onTogglePin,
  onToggleStar,
  onToggleMilestone,
  onToggleArchive,
  onFilterAgent,
  onFilterChannel,
}: TimelineItemProps) {
  const [expanded, setExpanded] = useState(false);
  const statusMeta = STATUS_META[post.status] || STATUS_META.note;
  const normalizedText = normalizeEscapedNewlines(post.text);
  const isLong = normalizedText.length > 360 || normalizedText.split('\n').length > 6;
  const displayText = isLong && !expanded ? `${normalizedText.slice(0, 340)}…` : normalizedText;
  const dc = DENSITY_CLASSES[density];
  const fsClass = FONT_SIZE_CLASSES[fontSize];
  const cardSurface = colorCoded
    ? statusMeta.cardAccentClass
    : 'bg-white dark:bg-slate-900/90 border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700';

  return (
    <article
      className={`group border transition-colors ${dc.card} ${cardSurface} ${
        focused
          ? 'ring-2 ring-indigo-500/30 border-indigo-400 dark:border-indigo-500'
          : post.milestone
            ? 'ring-1 ring-amber-400/50 dark:ring-amber-600/40'
            : ''
      }`}
    >
      <div className={`flex items-start ${dc.row}`}>
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onToggleSelect(post.id)}
          aria-label={`Select step ${post.step} by ${post.agent}`}
          className="mt-1.5 h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />

        <AgentAvatar agent={post.agent} />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onFilterAgent(post.agent)}
              className="text-xs font-semibold text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400 cursor-pointer"
            >
              {post.agent}
            </button>

            <button
              type="button"
              onClick={() => onFilterChannel(post.channel)}
              className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-indigo-950/60 cursor-pointer"
            >
              #{post.channel}
            </button>

            <Badge className={statusMeta.badgeClass}>
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </Badge>

            <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              step {post.step} · {post.phase}
            </span>

            {post.milestone && (
              <Badge className="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                <Flag className="h-3 w-3" />
                Milestone
              </Badge>
            )}

            {post.pinned && (
              <Badge className="border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                <Pin className="h-3 w-3" />
                Pinned
              </Badge>
            )}

            {post.starred && (
              <Badge className="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                <Star className="h-3 w-3 fill-current" />
                Starred
              </Badge>
            )}

            <span
              className="ml-auto text-[11px] tabular-nums text-slate-500 dark:text-slate-400"
              title={post.created_at}
            >
              {formatRelativeTime(post.created_at)}
            </span>
          </div>

          <div className={`whitespace-pre-wrap text-slate-700 dark:text-slate-200 ${fsClass}`}>
            {highlightStepText(displayText)}
          </div>

          {isLong && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 cursor-pointer"
            >
              {expanded ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" /> Show less
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" /> Show full update
                </>
              )}
            </button>
          )}

          <div className={`${dc.footer} flex flex-wrap items-center justify-between gap-2`}>
            <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {post.metrics?.model && (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono dark:bg-slate-800">
                  {post.metrics.model}
                </span>
              )}
              {typeof post.metrics?.duration_ms === 'number' && (
                <span>{(post.metrics.duration_ms / 1000).toFixed(1)}s</span>
              )}
              {typeof post.metrics?.tokens === 'number' && (
                <span>{post.metrics.tokens.toLocaleString()} tok</span>
              )}
            </div>

            <div className="flex items-center gap-1 opacity-75 transition-opacity group-hover:opacity-100">
              <button
                type="button"
                onClick={() => onTogglePin(post)}
                title={post.pinned ? 'Unpin' : 'Pin'}
                aria-label={post.pinned ? 'Unpin post' : 'Pin post'}
                className={`rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                  post.pinned ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Pin className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onToggleStar(post)}
                title={post.starred ? 'Unstar' : 'Star'}
                aria-label={post.starred ? 'Unstar post' : 'Star post'}
                className={`rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                  post.starred ? 'text-amber-500' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Star className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onToggleMilestone(post)}
                title={post.milestone ? 'Remove milestone flag' : 'Mark as milestone'}
                aria-label={post.milestone ? 'Remove milestone flag' : 'Mark as milestone'}
                className={`rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                  post.milestone ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onToggleArchive(post)}
                title={post.archived ? 'Unarchive' : 'Archive'}
                aria-label={post.archived ? 'Unarchive post' : 'Archive post'}
                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Archive className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onInspect(post)}
                title="Inspect JSON & details"
                aria-label="Inspect JSON and details"
                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
