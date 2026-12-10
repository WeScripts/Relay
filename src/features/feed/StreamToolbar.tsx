import type { RefObject } from 'react';
import {
  Check,
  CheckSquare,
  Filter,
  Flag,
  LayoutGrid,
  Link2,
  MessageSquarePlus,
  Pin,
  Search,
  Star,
  Table2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui';
import { STATUS_META } from '../../lib/status';
import type { StepStatus, StreamViewMode, TimeWindow } from '../../types';

interface StreamToolbarProps {
  searchInputRef: RefObject<HTMLInputElement | null>;
  search: string;
  onChangeSearch: (next: string) => void;
  timeWindow: TimeWindow;
  onChangeTimeWindow: (next: TimeWindow) => void;
  streamView: StreamViewMode;
  onChangeStreamView: (next: StreamViewMode) => void;
  milestoneOnly: boolean;
  onToggleMilestoneOnly: () => void;
  pinnedOnly: boolean;
  onClearPinnedOnly: () => void;
  starredOnly: boolean;
  onClearStarredOnly: () => void;
  selectedAgents: string[];
  onToggleAgent: (agent: string) => void;
  selectedChannels: string[];
  onToggleChannel: (channel: string) => void;
  selectedStatuses: StepStatus[];
  onToggleStatus: (status: StepStatus) => void;
  hasItems: boolean;
  totalFiltered: number;
  allFilteredSelected: boolean;
  onToggleSelectPage: () => void;
  onToggleSelectAllFiltered: () => void;
  composerOpen: boolean;
  onToggleComposer: () => void;
  hasFilters: boolean;
  onClearFilters: () => void;
}

/**
 * Stream search/filter toolbar with Cards|Table switch, Milestones toggle,
 * visible-page selection, Compose toggle, and shareable active filter chips.
 */
export function StreamToolbar({
  searchInputRef,
  search,
  onChangeSearch,
  timeWindow,
  onChangeTimeWindow,
  streamView,
  onChangeStreamView,
  milestoneOnly,
  onToggleMilestoneOnly,
  pinnedOnly,
  onClearPinnedOnly,
  starredOnly,
  onClearStarredOnly,
  selectedAgents,
  onToggleAgent,
  selectedChannels,
  onToggleChannel,
  selectedStatuses,
  onToggleStatus,
  hasItems,
  totalFiltered,
  allFilteredSelected,
  onToggleSelectPage,
  onToggleSelectAllFiltered,
  composerOpen,
  onToggleComposer,
  hasFilters,
  onClearFilters,
}: StreamToolbarProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const copyFilterUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedLink(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
          <input
            ref={searchInputRef}
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Search steps, agents, #channels, or press /..."
            className="h-8.5 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <Filter className="h-3.5 w-3.5 text-slate-400" />
          <select
            value={timeWindow}
            onChange={(e) => onChangeTimeWindow(e.target.value as TimeWindow)}
            className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">All time</option>
            <option value="5m">Last 5m</option>
            <option value="15m">Last 15m</option>
            <option value="1h">Last 1h</option>
            <option value="6h">Last 6h</option>
            <option value="24h">Last 24h</option>
            <option value="7d">Last 7d</option>
          </select>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => onChangeStreamView('cards')}
            title="Card View"
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium cursor-pointer ${
              streamView === 'cards'
                ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="max-sm:hidden">Cards</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeStreamView('table')}
            title="Table View"
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium cursor-pointer ${
              streamView === 'table'
                ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            <span className="max-sm:hidden">Table</span>
          </button>
        </div>

        <Button
          variant={milestoneOnly ? 'primary' : 'secondary'}
          onClick={onToggleMilestoneOnly}
          title="Toggle Milestones Only"
        >
          <Flag className="h-3.5 w-3.5" />
          <span className="max-sm:hidden">Milestones</span>
        </Button>

        {hasItems && (
          <>
            <Button
              variant="secondary"
              onClick={onToggleSelectPage}
              title="Select or deselect visible page"
            >
              <CheckSquare className="h-3.5 w-3.5" />
              <span className="max-md:hidden">Page</span>
            </Button>
            <Button
              variant={allFilteredSelected ? 'primary' : 'secondary'}
              onClick={onToggleSelectAllFiltered}
              title={`Select or deselect all ${totalFiltered} matching items`}
            >
              <CheckSquare className="h-3.5 w-3.5" />
              <span>{allFilteredSelected ? 'Deselect All' : `Select All (${totalFiltered})`}</span>
            </Button>
          </>
        )}

        <Button
          variant={composerOpen ? 'primary' : 'secondary'}
          onClick={onToggleComposer}
        >
          <MessageSquarePlus className="h-3.5 w-3.5" />
          {composerOpen ? 'Hide Composer' : 'Compose'}
        </Button>
      </div>

      {/* Active Filter Chips */}
      {hasFilters && (
        <div className="flex flex-wrap items-center gap-1.5">
          {selectedAgents.map((a) => (
            <button
              key={`a-${a}`}
              type="button"
              onClick={() => onToggleAgent(a)}
              className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 cursor-pointer"
            >
              agent: {a} <X className="h-3 w-3" />
            </button>
          ))}
          {selectedChannels.map((c) => (
            <button
              key={`c-${c}`}
              type="button"
              onClick={() => onToggleChannel(c)}
              className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 font-mono text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              #{c} <X className="h-3 w-3" />
            </button>
          ))}
          {milestoneOnly && (
            <button
              type="button"
              onClick={onToggleMilestoneOnly}
              className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 cursor-pointer"
            >
              <Flag className="h-3 w-3" /> Milestones <X className="h-3 w-3" />
            </button>
          )}
          {pinnedOnly && (
            <button
              type="button"
              onClick={onClearPinnedOnly}
              className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 cursor-pointer"
            >
              <Pin className="h-3 w-3" /> Pinned <X className="h-3 w-3" />
            </button>
          )}
          {starredOnly && (
            <button
              type="button"
              onClick={onClearStarredOnly}
              className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 cursor-pointer"
            >
              <Star className="h-3 w-3" /> Starred <X className="h-3 w-3" />
            </button>
          )}
          {selectedStatuses.map((st) => (
            <button
              key={`s-${st}`}
              type="button"
              onClick={() => onToggleStatus(st)}
              className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              {STATUS_META[st]?.label || st} <X className="h-3 w-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={() => void copyFilterUrl()}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            title="Copy shareable filter link"
          >
            {copiedLink ? <Check className="h-3 w-3 text-emerald-500" /> : <Link2 className="h-3 w-3" />}
            {copiedLink ? 'Copied Link' : 'Copy Link'}
          </button>
          <button
            type="button"
            onClick={onClearFilters}
            className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
