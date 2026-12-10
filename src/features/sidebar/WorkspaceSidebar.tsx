import { ChevronDown, ChevronRight, Flag, Pin, Star, Trash2, X } from 'lucide-react';
import type { FeedPost, StepStatus } from '../../types';
import { STATUS_META } from '../../lib/status';

export type SidebarSectionKey = 'agents' | 'channels' | 'statuses' | 'quickViews' | 'options';

export const DEFAULT_SIDEBAR_SECTIONS: Record<SidebarSectionKey, boolean> = {
  agents: true,
  channels: true,
  statuses: true,
  quickViews: true,
  options: true,
};

interface WorkspaceSidebarProps {
  open: boolean;
  onClose: () => void;
  posts: FeedPost[];
  uniqueAgents: string[];
  uniqueChannels: string[];
  uniqueStatuses: StepStatus[];
  selectedAgents: string[];
  selectedChannels: string[];
  selectedStatuses: StepStatus[];
  onToggleAgent: (agent: string) => void;
  onToggleChannel: (channel: string) => void;
  onToggleStatus: (status: StepStatus) => void;
  milestoneOnly: boolean;
  onToggleMilestoneOnly: () => void;
  pinnedOnly: boolean;
  onTogglePinnedOnly: () => void;
  starredOnly: boolean;
  onToggleStarredOnly: () => void;
  pinnedFirst: boolean;
  onChangePinnedFirst: (next: boolean) => void;
  showArchived: boolean;
  onChangeShowArchived: (next: boolean) => void;
  openSections: Record<SidebarSectionKey, boolean>;
  onToggleSection: (key: SidebarSectionKey) => void;
  onClearFeed: () => void;
}

/**
 * Collapsible accordion sidebar (and mobile slide-over drawer) for filtering
 * Relay streams by agent, channel, status, and Quick Views.
 */
export function WorkspaceSidebar({
  open,
  onClose,
  posts,
  uniqueAgents,
  uniqueChannels,
  uniqueStatuses,
  selectedAgents,
  selectedChannels,
  selectedStatuses,
  onToggleAgent,
  onToggleChannel,
  onToggleStatus,
  milestoneOnly,
  onToggleMilestoneOnly,
  pinnedOnly,
  onTogglePinnedOnly,
  starredOnly,
  onToggleStarredOnly,
  pinnedFirst,
  onChangePinnedFirst,
  showArchived,
  onChangeShowArchived,
  openSections,
  onToggleSection,
  onClearFeed,
}: WorkspaceSidebarProps) {
  if (!open) return null;

  return (
    <>
      {/* Mobile Sidebar Backdrop */}
      <div
        className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-xs md:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] shrink-0 overflow-y-auto border-r border-slate-200 bg-white p-4 shadow-xl md:static md:z-auto md:w-64 md:bg-white/70 md:shadow-none dark:border-slate-800 dark:bg-slate-900 dark:md:bg-slate-900/50">
        <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5 md:hidden dark:border-slate-800">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Filters &amp; Views
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Agents Accordion */}
          <div>
            <button
              type="button"
              onClick={() => onToggleSection('agents')}
              aria-expanded={openSections.agents}
              className="mb-2 flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
            >
              <span>Agents ({uniqueAgents.length})</span>
              {openSections.agents ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
            {openSections.agents && (
              <div className="space-y-1">
                {uniqueAgents.length === 0 ? (
                  <div className="text-xs text-slate-500 dark:text-slate-400">No agents yet</div>
                ) : (
                  uniqueAgents.map((agent) => {
                    const active = selectedAgents.includes(agent);
                    return (
                      <button
                        key={agent}
                        type="button"
                        onClick={() => onToggleAgent(agent)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                          active
                            ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="truncate">{agent}</span>
                        <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {posts.filter((p) => p.agent === agent).length}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Channels Accordion */}
          <div>
            <button
              type="button"
              onClick={() => onToggleSection('channels')}
              aria-expanded={openSections.channels}
              className="mb-2 flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
            >
              <span>Channels ({uniqueChannels.length})</span>
              {openSections.channels ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
            {openSections.channels && (
              <div className="space-y-1">
                {uniqueChannels.length === 0 ? (
                  <div className="text-xs text-slate-500 dark:text-slate-400">No channels yet</div>
                ) : (
                  uniqueChannels.map((ch) => {
                    const active = selectedChannels.includes(ch);
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => onToggleChannel(ch)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-mono text-xs cursor-pointer ${
                          active
                            ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="truncate">#{ch}</span>
                        <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {posts.filter((p) => p.channel === ch).length}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Statuses Accordion */}
          {uniqueStatuses.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => onToggleSection('statuses')}
                aria-expanded={openSections.statuses}
                className="mb-2 flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                <span>Statuses ({uniqueStatuses.length})</span>
                {openSections.statuses ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
              {openSections.statuses && (
                <div className="space-y-1">
                  {uniqueStatuses.map((st) => {
                    const active = selectedStatuses.includes(st);
                    const meta = STATUS_META[st] || STATUS_META.note;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onToggleStatus(st)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                          active
                            ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                          {meta.label}
                        </span>
                        <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {posts.filter((p) => p.status === st).length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Quick Views Accordion */}
          <div>
            <button
              type="button"
              onClick={() => onToggleSection('quickViews')}
              aria-expanded={openSections.quickViews}
              className="mb-2 flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
            >
              <span>Quick Views</span>
              {openSections.quickViews ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
            {openSections.quickViews && (
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={onToggleMilestoneOnly}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                    milestoneOnly
                      ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Flag className="h-3.5 w-3.5 text-amber-500" />
                    Milestones
                  </span>
                  <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {posts.filter((p) => p.milestone && (showArchived || !p.archived)).length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onTogglePinnedOnly}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                    pinnedOnly
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Pin className="h-3.5 w-3.5 text-indigo-500" />
                    Pinned
                  </span>
                  <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {posts.filter((p) => p.pinned && (showArchived || !p.archived)).length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onToggleStarredOnly}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                    starredOnly
                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Star className="h-3.5 w-3.5 text-amber-400" />
                    Starred
                  </span>
                  <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {posts.filter((p) => p.starred && (showArchived || !p.archived)).length}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Options Accordion */}
          <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onToggleSection('options')}
              aria-expanded={openSections.options}
              className="mb-2 flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
            >
              <span>Options</span>
              {openSections.options ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
            {openSections.options && (
              <div>
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pinnedFirst}
                    onChange={(e) => onChangePinnedFirst(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  Pin pinned posts to top
                </label>

                <label className="mt-2 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showArchived}
                    onChange={(e) => onChangeShowArchived(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  Show archived posts
                </label>

                {posts.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearFeed}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear Feed
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
