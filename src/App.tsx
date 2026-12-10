import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Archive,
  Command,
  Download,
  FileText,
  Filter,
  Flag,
  Layers,
  MessageSquarePlus,
  Moon,
  PanelLeft,
  Pause,
  Pin,
  Play,
  Radio,
  Search,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import type { FeedPost, RelayTab, StepStatus, TimeWindow } from './types';
import { useFeedStream } from './hooks/useFeedStream';
import { computeAgentVelocity, computeChannelRuns, filterPostsByWindow } from './lib/analytics';
import {
  buildMarkdownExport,
  buildRelayZipBundle,
  triggerDownload,
} from './lib/export';
import { Button, CommandPalette, type CommandItem } from './components/ui';
import { TimelineItem } from './features/feed/TimelineItem';
import { PostComposer } from './features/feed/PostComposer';
import { PostInspectorDrawer } from './features/feed/PostInspectorDrawer';
import { CompactVelocityStrip } from './features/velocity/CompactVelocityStrip';
import { ApiTokenModal } from './features/auth/ApiTokenModal';

const ChannelRunsPanel = lazy(() =>
  import('./features/runs/ChannelRunsPanel').then((m) => ({ default: m.ChannelRunsPanel }))
);
const AgentVelocityDashboard = lazy(() =>
  import('./features/velocity/AgentVelocityDashboard').then((m) => ({
    default: m.AgentVelocityDashboard,
  }))
);
const StartOfChatPromptPanel = lazy(() =>
  import('./features/prompt/StartOfChatPromptPanel').then((m) => ({
    default: m.StartOfChatPromptPanel,
  }))
);
const ApiGuidePanel = lazy(() =>
  import('./features/api-guide/ApiGuidePanel').then((m) => ({ default: m.ApiGuidePanel }))
);

function parseTabFromHash(): RelayTab {
  if (typeof window === 'undefined') return 'stream';
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  if (raw === 'runs' || raw === 'velocity' || raw === 'prompt' || raw === 'api') return raw;
  return 'stream';
}

export default function App() {
  const {
    posts,
    loading,
    offline,
    connected,
    autoRefresh,
    queuedCount,
    authRequired,
    setAuthRequired,
    reload,
    toggleAutoRefresh,
    addPost,
    patchPost,
    batchPatchPosts,
    removePost,
    clearFeed,
  } = useFeedStream();

  const [tab, setTab] = useState<RelayTab>(parseTabFromHash);
  const [dark, setDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [selectedAgents, setSelectedAgents] = useState<string[]>([]);
  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<StepStatus[]>([]);
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('all');
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [inspectedPost, setInspectedPost] = useState<FeedPost | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onHashChange = () => setTab(parseTabFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTab = (next: RelayTab) => {
    setTab(next);
    window.location.hash = `#/${next}`;
  };

  const toggleTheme = () => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem('relay_theme', next ? 'dark' : 'light');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const uniqueAgents = useMemo(
    () => Array.from(new Set(posts.map((p) => p.agent))).sort(),
    [posts]
  );
  const uniqueChannels = useMemo(
    () => Array.from(new Set(posts.map((p) => p.channel))).sort(),
    [posts]
  );

  const filteredPosts = useMemo(() => {
    const windowed = filterPostsByWindow(posts, timeWindow);
    const q = search.trim().toLowerCase();

    return windowed.filter((p) => {
      if (!showArchived && p.archived) return false;
      if (selectedAgents.length > 0 && !selectedAgents.includes(p.agent)) return false;
      if (selectedChannels.length > 0 && !selectedChannels.includes(p.channel)) return false;
      if (selectedStatuses.length > 0 && !selectedStatuses.includes(p.status)) return false;
      if (q) {
        const hay = `${p.agent} ${p.channel} ${p.role} ${p.text}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [posts, timeWindow, search, showArchived, selectedAgents, selectedChannels, selectedStatuses]);

  const runs = useMemo(() => computeChannelRuns(posts), [posts]);
  const velocityStats = useMemo(() => computeAgentVelocity(posts), [posts]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'c') {
        e.preventDefault();
        setComposerOpen((v) => !v);
      } else if (e.key === 'b') {
        setSidebarOpen((v) => !v);
      } else if (e.key === 'j' && tab === 'stream' && filteredPosts.length > 0) {
        setFocusedIndex((i) => Math.min(filteredPosts.length - 1, i + 1));
      } else if (e.key === 'k' && tab === 'stream' && filteredPosts.length > 0) {
        setFocusedIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && focusedIndex >= 0 && filteredPosts[focusedIndex]) {
        setInspectedPost(filteredPosts[focusedIndex]);
      } else if (e.key === 'x' && focusedIndex >= 0 && filteredPosts[focusedIndex]) {
        const id = filteredPosts[focusedIndex].id;
        setSelectedIds((prev) =>
          prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
      } else if (e.key === 'p' && focusedIndex >= 0 && filteredPosts[focusedIndex]) {
        const target = filteredPosts[focusedIndex];
        void patchPost(target.id, { pinned: !target.pinned });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filteredPosts, focusedIndex, patchPost, tab]);

  const toggleFilter = <T,>(list: T[], value: T, setter: (next: T[]) => void) => {
    setter(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const clearFilters = () => {
    setSelectedAgents([]);
    setSelectedChannels([]);
    setSelectedStatuses([]);
    setTimeWindow('all');
    setSearch('');
  };

  const exportTargetPosts = useMemo(() => {
    if (selectedIds.length > 0) {
      const idSet = new Set(selectedIds);
      return filteredPosts.filter((p) => idSet.has(p.id));
    }
    return filteredPosts;
  }, [filteredPosts, selectedIds]);

  const commandItems: CommandItem[] = [
    { id: 'tab-stream', label: 'Go to Live Stream', hint: '#/stream', onSelect: () => navigateTab('stream') },
    { id: 'tab-runs', label: 'Go to Channel Runs', hint: '#/runs', onSelect: () => navigateTab('runs') },
    { id: 'tab-velocity', label: 'Go to Agent Velocity', hint: '#/velocity', onSelect: () => navigateTab('velocity') },
    { id: 'tab-prompt', label: 'Go to Start-of-Chat Prompt', hint: '#/prompt', onSelect: () => navigateTab('prompt') },
    { id: 'tab-api', label: 'Go to API Guide', hint: '#/api', onSelect: () => navigateTab('api') },
    {
      id: 'toggle-composer',
      label: composerOpen ? 'Hide Post Composer' : 'Show Post Composer',
      hint: 'c',
      onSelect: () => setComposerOpen((v) => !v),
    },
    {
      id: 'toggle-theme',
      label: dark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
      onSelect: toggleTheme,
    },
    {
      id: 'export-md',
      label: `Export Markdown (${exportTargetPosts.length})`,
      onSelect: () =>
        triggerDownload(
          'relay-journal.md',
          buildMarkdownExport(exportTargetPosts),
          'text/markdown;charset=utf-8'
        ),
    },
    {
      id: 'export-zip',
      label: `Export ZIP Bundle (${exportTargetPosts.length})`,
      onSelect: () =>
        triggerDownload(
          'relay-bundle.zip',
          buildRelayZipBundle(exportTargetPosts),
          'application/zip'
        ),
    },
  ];

  const hasFilters =
    selectedAgents.length > 0 ||
    selectedChannels.length > 0 ||
    selectedStatuses.length > 0 ||
    timeWindow !== 'all' ||
    search.trim().length > 0;

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex h-13 w-full items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
              title="Toggle sidebar (b)"
            >
              <PanelLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
                <Radio className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold tracking-tight">Relay</span>
            </div>

            <span
              className={`hidden items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium sm:inline-flex ${
                offline
                  ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  : connected
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  offline ? 'bg-amber-500' : connected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                }`}
              />
              {offline ? 'Offline Cache' : connected ? 'Live SSE' : 'Connecting'}
            </span>
          </div>

          {/* Primary Nav */}
          <nav className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                ['stream', 'Stream', Activity],
                ['runs', 'Runs', Layers],
                ['velocity', 'Velocity', Radio],
                ['prompt', 'AI Prompt', Sparkles],
                ['api', 'API', Terminal],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => navigateTab(key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  tab === key
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-1.5">
            <Button
              onClick={toggleAutoRefresh}
              title="Toggle live auto-refresh"
              className="max-sm:hidden"
            >
              {autoRefresh ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {autoRefresh ? 'Live' : `Paused (${queuedCount})`}
            </Button>

            <Button
              onClick={() =>
                triggerDownload(
                  'relay-journal.md',
                  buildMarkdownExport(exportTargetPosts),
                  'text/markdown;charset=utf-8'
                )
              }
              className="max-md:hidden"
              title="Export Markdown"
            >
              <FileText className="h-3.5 w-3.5" />
              MD
            </Button>

            <Button
              onClick={() =>
                triggerDownload(
                  'relay-bundle.zip',
                  buildRelayZipBundle(exportTargetPosts),
                  'application/zip'
                )
              }
              className="max-md:hidden"
              title="Export ZIP bundle"
            >
              <Download className="h-3.5 w-3.5" />
              ZIP
            </Button>

            <Button onClick={() => setPaletteOpen(true)} title="Command Palette (Cmd/Ctrl+K)">
              <Command className="h-3.5 w-3.5" />
              <span className="max-lg:hidden">Cmd+K</span>
            </Button>

            <Button onClick={toggleTheme} title="Toggle theme">
              {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>
      </header>

      <div className="flex w-full">
        {/* Sidebar */}
        {sidebarOpen && (
          <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white/70 p-4 md:block dark:border-slate-800 dark:bg-slate-900/50">
            <div className="space-y-5">
              <div>
                <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <span>Agents ({uniqueAgents.length})</span>
                </div>
                <div className="space-y-1">
                  {uniqueAgents.length === 0 ? (
                    <div className="text-xs text-slate-400">No agents yet</div>
                  ) : (
                    uniqueAgents.map((agent) => {
                      const active = selectedAgents.includes(agent);
                      return (
                        <button
                          key={agent}
                          type="button"
                          onClick={() => toggleFilter(selectedAgents, agent, setSelectedAgents)}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                            active
                              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="truncate">{agent}</span>
                          <span className="text-[11px] text-slate-400">
                            {posts.filter((p) => p.agent === agent).length}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Channels ({uniqueChannels.length})
                </div>
                <div className="space-y-1">
                  {uniqueChannels.length === 0 ? (
                    <div className="text-xs text-slate-400">No channels yet</div>
                  ) : (
                    uniqueChannels.map((ch) => {
                      const active = selectedChannels.includes(ch);
                      return (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => toggleFilter(selectedChannels, ch, setSelectedChannels)}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-mono text-xs cursor-pointer ${
                            active
                              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="truncate">#{ch}</span>
                          <span className="text-[11px] text-slate-400">
                            {posts.filter((p) => p.channel === ch).length}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showArchived}
                    onChange={(e) => setShowArchived(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  Show archived posts
                </label>

                {posts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Clear all posts from the Relay feed?')) {
                        void clearFeed();
                      }
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear Feed
                  </button>
                )}
              </div>
            </div>
          </aside>
        )}

        {/* Main Content */}
        <main className="min-w-0 flex-1 p-4 sm:p-5">
          {tab === 'stream' && (
            <div className="space-y-4">
              <CompactVelocityStrip
                stats={velocityStats}
                onSelectAgent={(agent) => toggleFilter(selectedAgents, agent, setSelectedAgents)}
              />

              {/* Stream Toolbar */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
                  <input
                    ref={searchInputRef}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search steps, agents, #channels, or press /..."
                    className="h-8.5 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <Filter className="h-3.5 w-3.5 text-slate-400" />
                  <select
                    value={timeWindow}
                    onChange={(e) => setTimeWindow(e.target.value as TimeWindow)}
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

                <Button
                  variant={composerOpen ? 'primary' : 'secondary'}
                  onClick={() => setComposerOpen((v) => !v)}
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
                      onClick={() => toggleFilter(selectedAgents, a, setSelectedAgents)}
                      className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 cursor-pointer"
                    >
                      agent: {a} <X className="h-3 w-3" />
                    </button>
                  ))}
                  {selectedChannels.map((c) => (
                    <button
                      key={`c-${c}`}
                      type="button"
                      onClick={() => toggleFilter(selectedChannels, c, setSelectedChannels)}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 font-mono text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      #{c} <X className="h-3 w-3" />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Clear all
                  </button>
                </div>
              )}

              {composerOpen && (
                <PostComposer
                  agents={uniqueAgents}
                  channels={uniqueChannels}
                  onSubmit={addPost}
                />
              )}

              {/* Bulk Actions Bar */}
              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/80 px-3.5 py-2 text-xs dark:border-indigo-900 dark:bg-indigo-950/50">
                  <span className="font-semibold text-indigo-800 dark:text-indigo-200">
                    {selectedIds.length} selected
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      onClick={() => batchPatchPosts(selectedIds, { pinned: true })}
                    >
                      <Pin className="h-3 w-3" /> Pin
                    </Button>
                    <Button
                      onClick={() => batchPatchPosts(selectedIds, { milestone: true })}
                    >
                      <Flag className="h-3 w-3" /> Milestone
                    </Button>
                    <Button
                      onClick={() => batchPatchPosts(selectedIds, { archived: true })}
                    >
                      <Archive className="h-3 w-3" /> Archive
                    </Button>
                    <Button onClick={() => setSelectedIds([])}>Clear</Button>
                  </div>
                </div>
              )}

              {/* Feed Timeline */}
              {loading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Loading Relay stream...
                </div>
              ) : filteredPosts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900/50">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    No step updates yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Open the <strong>AI Prompt</strong> tab to copy a Start-of-Chat prompt, or click{' '}
                    <strong>Compose</strong> to post a manual update.
                  </p>
                  <div className="mt-4 flex justify-center gap-2">
                    <Button variant="primary" onClick={() => navigateTab('prompt')}>
                      <Sparkles className="h-3.5 w-3.5" />
                      Get Start-of-Chat Prompt
                    </Button>
                    <Button onClick={() => setComposerOpen(true)}>Compose</Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredPosts.map((post, index) => (
                    <TimelineItem
                      key={post.id}
                      post={post}
                      selected={selectedIds.includes(post.id)}
                      focused={index === focusedIndex}
                      onToggleSelect={(id) =>
                        setSelectedIds((prev) =>
                          prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                        )
                      }
                      onInspect={setInspectedPost}
                      onTogglePin={(p) => void patchPost(p.id, { pinned: !p.pinned })}
                      onToggleStar={(p) => void patchPost(p.id, { starred: !p.starred })}
                      onToggleArchive={(p) => void patchPost(p.id, { archived: !p.archived })}
                      onFilterAgent={(agent) =>
                        toggleFilter(selectedAgents, agent, setSelectedAgents)
                      }
                      onFilterChannel={(channel) =>
                        toggleFilter(selectedChannels, channel, setSelectedChannels)
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          <Suspense
            fallback={<div className="py-12 text-center text-xs text-slate-500">Loading view...</div>}
          >
            {tab === 'runs' && (
              <ChannelRunsPanel
                runs={runs}
                onSelectChannel={(ch) => {
                  setSelectedChannels([ch]);
                  navigateTab('stream');
                }}
              />
            )}
            {tab === 'velocity' && <AgentVelocityDashboard stats={velocityStats} />}
            {tab === 'prompt' && <StartOfChatPromptPanel />}
            {tab === 'api' && <ApiGuidePanel onSendSample={addPost} />}
          </Suspense>
        </main>
      </div>

      <PostInspectorDrawer
        post={inspectedPost}
        onClose={() => setInspectedPost(null)}
        onDelete={removePost}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        items={commandItems}
      />

      <ApiTokenModal
        open={authRequired}
        onClose={() => setAuthRequired(false)}
        onSaved={() => void reload()}
      />
    </div>
  );
}
