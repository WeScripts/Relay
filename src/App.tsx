import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
  ArrowUp,
  Command,
  Download,
  FileText,
  Flag,
  Layers,
  Moon,
  PanelLeft,
  Pause,
  Pin,
  Play,
  Radio,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import type {
  FeedPost,
  PageWidthMode,
  RelayTab,
  StepStatus,
  StreamDensity,
  StreamFontSize,
  StreamViewMode,
  ThemeMode,
  TimeWindow,
} from './types';
import { DisplaySettingsModal } from './features/settings/DisplaySettingsModal';
import { LiveFeedExportModal } from './features/export/LiveFeedExportModal';
import { useFeedStream } from './hooks/useFeedStream';
import { computeAgentVelocity, computeChannelRuns, filterPostsByWindow } from './lib/analytics';
import {
  buildMarkdownExport,
  buildRelayZipBundle,
  triggerDownload,
} from './lib/export';
import { readUrlFilterState, writeUrlFilterState } from './lib/urlFilters';
import { Button, ConfirmModal, CommandPalette, type CommandItem } from './components/ui';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TimelineItem } from './features/feed/TimelineItem';
import { StreamTable } from './features/feed/StreamTable';
import { StreamToolbar } from './features/feed/StreamToolbar';
import { PaginationBar } from './features/feed/PaginationBar';
import { PostComposer } from './features/feed/PostComposer';
import { PostInspectorDrawer } from './features/feed/PostInspectorDrawer';
import { CompactVelocityStrip } from './features/velocity/CompactVelocityStrip';
import { ApiTokenModal } from './features/auth/ApiTokenModal';
import {
  DEFAULT_SIDEBAR_SECTIONS,
  WorkspaceSidebar,
  type SidebarSectionKey,
} from './features/sidebar/WorkspaceSidebar';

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

const THEME_KEY = 'relay_theme';
const WIDTH_KEY = 'relay_page_width_v1';
const CUSTOM_WIDTH_KEY = 'relay_custom_width_px_v1';
const DENSITY_KEY = 'relay_density_v1';
const VELOCITY_STRIP_KEY = 'relay_velocity_strip_v1';
const PAGE_SIZE_KEY = 'relay_page_size_v1';
const SIDEBAR_SECTIONS_KEY = 'relay_sidebar_sections_v1';
const STREAM_VIEW_KEY = 'relay_stream_view_v1';
const FONT_SIZE_KEY = 'relay_font_size_v1';
const COLOR_CODED_KEY = 'relay_color_coded_cards_v1';

const WIDTH_CONTAINER_CLASS: Record<PageWidthMode, string> = {
  standard: 'mx-auto w-full max-w-7xl',
  wide: 'mx-auto w-full max-w-[1600px]',
  full: 'w-full max-w-full',
  unlimited: 'w-full max-w-none',
  custom: 'mx-auto w-full',
};

const DENSITY_LIST_GAP: Record<StreamDensity, string> = {
  tight: 'space-y-1.5',
  cozy: 'space-y-2',
  normal: 'space-y-2.5',
  relaxed: 'space-y-3.5',
};

function readStoredThemeMode(): ThemeMode {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch {
    // ignore
  }
  return 'dark';
}

function readStoredPageWidth(): PageWidthMode {
  try {
    const v = localStorage.getItem(WIDTH_KEY);
    if (v === 'standard' || v === 'wide' || v === 'full' || v === 'unlimited' || v === 'custom') {
      return v;
    }
  } catch {
    // ignore
  }
  return 'wide';
}

function readStoredCustomWidthPx(): number {
  try {
    const raw = Number(localStorage.getItem(CUSTOM_WIDTH_KEY));
    if (Number.isFinite(raw) && raw >= 640 && raw <= 3840) return raw;
  } catch {
    // ignore
  }
  return 1440;
}

function readStoredDensity(): StreamDensity {
  try {
    const v = localStorage.getItem(DENSITY_KEY);
    if (v === 'tight' || v === 'cozy' || v === 'normal' || v === 'relaxed') return v;
  } catch {
    // ignore
  }
  return 'normal';
}

function parseTabFromHash(): RelayTab {
  if (typeof window === 'undefined') return 'stream';
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  if (raw === 'runs' || raw === 'velocity' || raw === 'prompt' || raw === 'api') return raw;
  return 'stream';
}

/**
 * Root Relay workspace shell coordinating live SSE streaming, multi-facet filtering,
 * display preferences, pagination, bulk actions, and secondary analytics/guide views.
 */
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
  const [themeMode, setThemeMode] = useState<ThemeMode>(readStoredThemeMode);
  const [dark, setDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true
  );
  const [pageWidth, setPageWidth] = useState<PageWidthMode>(readStoredPageWidth);
  const [customWidthPx, setCustomWidthPx] = useState<number>(readStoredCustomWidthPx);
  const [density, setDensity] = useState<StreamDensity>(readStoredDensity);
  const [streamView, setStreamView] = useState<StreamViewMode>(() => {
    try {
      return localStorage.getItem(STREAM_VIEW_KEY) === 'table' ? 'table' : 'cards';
    } catch {
      return 'cards';
    }
  });
  const [fontSize, setFontSize] = useState<StreamFontSize>(() => {
    try {
      const v = localStorage.getItem(FONT_SIZE_KEY);
      if (v === 'xs' || v === 'sm' || v === 'base' || v === 'lg') return v;
    } catch {
      // ignore
    }
    return 'sm';
  });
  const [colorCodedCards, setColorCodedCards] = useState<boolean>(() => {
    try {
      return localStorage.getItem(COLOR_CODED_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [showVelocityStrip, setShowVelocityStrip] = useState<boolean>(() => {
    try {
      return localStorage.getItem(VELOCITY_STRIP_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    null | { kind: 'clear-feed' } | { kind: 'delete-selected'; count: number }
  >(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [attentionDismissed, setAttentionDismissed] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [openSections, setOpenSections] = useState<Record<SidebarSectionKey, boolean>>(() => {
    try {
      const raw = localStorage.getItem(SIDEBAR_SECTIONS_KEY);
      if (raw) return { ...DEFAULT_SIDEBAR_SECTIONS, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return DEFAULT_SIDEBAR_SECTIONS;
  });
  const [composerOpen, setComposerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const initialUrlFilters = useMemo(() => readUrlFilterState(), []);
  const [selectedAgents, setSelectedAgents] = useState<string[]>(initialUrlFilters.agents);
  const [selectedChannels, setSelectedChannels] = useState<string[]>(initialUrlFilters.channels);
  const [selectedStatuses, setSelectedStatuses] = useState<StepStatus[]>(initialUrlFilters.statuses);
  const [timeWindow, setTimeWindow] = useState<TimeWindow>(initialUrlFilters.timeWindow);
  const [search, setSearch] = useState(initialUrlFilters.search);
  const [showArchived, setShowArchived] = useState(initialUrlFilters.showArchived);
  const [pinnedOnly, setPinnedOnly] = useState(initialUrlFilters.pinnedOnly);
  const [starredOnly, setStarredOnly] = useState(initialUrlFilters.starredOnly);
  const [milestoneOnly, setMilestoneOnly] = useState(initialUrlFilters.milestoneOnly);
  const [pinnedFirst, setPinnedFirst] = useState(true);

  useEffect(() => {
    writeUrlFilterState({
      agents: selectedAgents,
      channels: selectedChannels,
      statuses: selectedStatuses,
      timeWindow,
      search,
      milestoneOnly,
      pinnedOnly,
      starredOnly,
      showArchived,
    });
  }, [
    selectedAgents,
    selectedChannels,
    selectedStatuses,
    timeWindow,
    search,
    milestoneOnly,
    pinnedOnly,
    starredOnly,
    showArchived,
  ]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [inspectedPostId, setInspectedPostId] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const inspectedPost = useMemo(
    () => (inspectedPostId ? posts.find((p) => p.id === inspectedPostId) ?? null : null),
    [inspectedPostId, posts]
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(() => {
    try {
      const raw = Number(localStorage.getItem(PAGE_SIZE_KEY));
      if (raw === 0 || raw === 20 || raw === 50 || raw === 100) return raw;
    } catch {
      // ignore
    }
    return 20;
  });

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onHashChange = () => setTab(parseTabFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 767px)');
    const onViewportChange = (e: MediaQueryListEvent) => {
      if (e.matches) setSidebarOpen(false);
    };
    mq.addEventListener('change', onViewportChange);
    return () => mq.removeEventListener('change', onViewportChange);
  }, []);

  const navigateTab = useCallback((next: RelayTab) => {
    setTab(next);
    window.location.hash = `#/${next}`;
  }, []);

  useEffect(() => {
    const applyTheme = () => {
      const isDark =
        themeMode === 'dark' ||
        (themeMode === 'system' &&
          typeof window !== 'undefined' &&
          window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', isDark);
      setDark(isDark);
    };
    applyTheme();
    try {
      localStorage.setItem(THEME_KEY, themeMode);
    } catch {
      // ignore
    }
    if (themeMode !== 'system' || typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [themeMode]);

  useEffect(() => {
    try {
      localStorage.setItem(WIDTH_KEY, pageWidth);
      localStorage.setItem(CUSTOM_WIDTH_KEY, String(customWidthPx));
      localStorage.setItem(DENSITY_KEY, density);
      localStorage.setItem(STREAM_VIEW_KEY, streamView);
      localStorage.setItem(FONT_SIZE_KEY, fontSize);
      localStorage.setItem(COLOR_CODED_KEY, String(colorCodedCards));
      localStorage.setItem(VELOCITY_STRIP_KEY, String(showVelocityStrip));
      localStorage.setItem(PAGE_SIZE_KEY, String(pageSize));
    } catch {
      // ignore
    }
  }, [pageWidth, customWidthPx, density, streamView, fontSize, colorCodedCards, showVelocityStrip, pageSize]);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_SECTIONS_KEY, JSON.stringify(openSections));
    } catch {
      // ignore
    }
  }, [openSections]);

  const toggleSection = (key: SidebarSectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  const toggleTheme = useCallback(() => {
    setThemeMode((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const resetDisplayDefaults = () => {
    setThemeMode('dark');
    setPageWidth('wide');
    setCustomWidthPx(1440);
    setDensity('normal');
    setStreamView('cards');
    setFontSize('sm');
    setColorCodedCards(true);
    setShowVelocityStrip(true);
  };

  const uniqueAgents = useMemo(
    () => Array.from(new Set(posts.map((p) => p.agent))).sort(),
    [posts]
  );
  const uniqueChannels = useMemo(
    () => Array.from(new Set(posts.map((p) => p.channel))).sort(),
    [posts]
  );
  const uniqueStatuses = useMemo(
    () => Array.from(new Set(posts.map((p) => p.status))),
    [posts]
  );

  const filteredPosts = useMemo(() => {
    const windowed = filterPostsByWindow(posts, timeWindow);
    const q = search.trim().toLowerCase();

    const list = windowed.filter((p) => {
      if (!showArchived && p.archived) return false;
      if (pinnedOnly && !p.pinned) return false;
      if (starredOnly && !p.starred) return false;
      if (milestoneOnly && !p.milestone) return false;
      if (selectedAgents.length > 0 && !selectedAgents.includes(p.agent)) return false;
      if (selectedChannels.length > 0 && !selectedChannels.includes(p.channel)) return false;
      if (selectedStatuses.length > 0 && !selectedStatuses.includes(p.status)) return false;
      if (q) {
        const hay = `${p.agent} ${p.channel} ${p.role} ${p.text}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!pinnedFirst) return list;
    return [...list].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [
    posts,
    timeWindow,
    search,
    showArchived,
    pinnedOnly,
    starredOnly,
    milestoneOnly,
    pinnedFirst,
    selectedAgents,
    selectedChannels,
    selectedStatuses,
  ]);

  const totalPages = pageSize === 0 ? 1 : Math.max(1, Math.ceil(filteredPosts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedPosts = useMemo(() => {
    if (pageSize === 0) return filteredPosts;
    const start = (safePage - 1) * pageSize;
    return filteredPosts.slice(start, start + pageSize);
  }, [filteredPosts, pageSize, safePage]);

  const handlePatchPost = useCallback(
    (
      id: string,
      patch: Partial<Pick<FeedPost, 'pinned' | 'starred' | 'archived' | 'milestone' | 'text' | 'status'>>
    ) => {
      void patchPost(id, patch).catch((err) =>
        setMutationError(err instanceof Error ? err.message : 'Failed to update post.')
      );
    },
    [patchPost]
  );

  const handleBatchPatchPosts = useCallback(
    (
      ids: string[],
      patch: Partial<Pick<FeedPost, 'pinned' | 'starred' | 'archived' | 'milestone'>>
    ) => {
      void batchPatchPosts(ids, patch).catch((err) =>
        setMutationError(err instanceof Error ? err.message : 'Failed to update selected posts.')
      );
    },
    [batchPatchPosts]
  );

  const handleRemovePost = useCallback(
    async (id: string) => {
      try {
        await removePost(id);
      } catch (err) {
        setMutationError(err instanceof Error ? err.message : 'Failed to delete post.');
        throw err;
      }
    },
    [removePost]
  );

  useEffect(() => {
    const postIdSet = new Set(posts.map((p) => p.id));
    setSelectedIds((prev) => {
      const next = prev.filter((id) => postIdSet.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [posts]);

  useEffect(() => {
    setPage(1);
    setFocusedIndex(-1);
  }, [
    timeWindow,
    search,
    showArchived,
    pinnedOnly,
    starredOnly,
    milestoneOnly,
    selectedAgents,
    selectedChannels,
    selectedStatuses,
    pageSize,
  ]);

  useEffect(() => {
    setFocusedIndex(-1);
  }, [page]);

  const runs = useMemo(() => computeChannelRuns(posts), [posts]);
  const velocityStats = useMemo(() => computeAgentVelocity(posts), [posts]);

  const activeAlertCounts = useMemo(() => {
    let working = 0;
    let attention = 0;
    let errors = 0;
    for (const p of posts) {
      if (p.archived) continue;
      if (p.status === 'working') working += 1;
      else if (p.status === 'waiting_user' || p.status === 'blocked') attention += 1;
      else if (p.status === 'error') errors += 1;
    }
    return { working, attention, errors };
  }, [posts]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const parts: string[] = [];
    if (activeAlertCounts.attention > 0) parts.push(`${activeAlertCounts.attention} gate`);
    if (activeAlertCounts.working > 0) parts.push(`${activeAlertCounts.working} working`);
    if (activeAlertCounts.errors > 0) parts.push(`${activeAlertCounts.errors} err`);
    document.title =
      parts.length > 0
        ? `(${parts.join(' · ')}) Relay`
        : 'Relay — AI Coding Agent Monitor & Step Journal';
  }, [activeAlertCounts]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScroll = () => setShowScrollTop(window.scrollY > 320);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
      } else if (e.key === 'j' && tab === 'stream' && paginatedPosts.length > 0) {
        setFocusedIndex((i) => Math.min(paginatedPosts.length - 1, i + 1));
      } else if (e.key === 'k' && tab === 'stream' && paginatedPosts.length > 0) {
        setFocusedIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && focusedIndex >= 0 && paginatedPosts[focusedIndex]) {
        setInspectedPostId(paginatedPosts[focusedIndex].id);
      } else if (e.key === 'x' && focusedIndex >= 0 && paginatedPosts[focusedIndex]) {
        const id = paginatedPosts[focusedIndex].id;
        setSelectedIds((prev) =>
          prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
      } else if (e.key === 'p' && focusedIndex >= 0 && paginatedPosts[focusedIndex]) {
        const target = paginatedPosts[focusedIndex];
        handlePatchPost(target.id, { pinned: !target.pinned });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedIndex, handlePatchPost, paginatedPosts, tab]);

  const toggleFilter = <T,>(list: T[], value: T, setter: (next: T[]) => void) => {
    setter(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const clearFilters = () => {
    setSelectedAgents([]);
    setSelectedChannels([]);
    setSelectedStatuses([]);
    setPinnedOnly(false);
    setStarredOnly(false);
    setMilestoneOnly(false);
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

  const commandItems: CommandItem[] = useMemo(
    () => [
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
        id: 'toggle-milestones',
        label: milestoneOnly ? 'Show All Steps (Clear Milestones Filter)' : 'Filter: Milestones Only',
        onSelect: () => setMilestoneOnly((v) => !v),
      },
      {
        id: 'toggle-pinned',
        label: pinnedOnly ? 'Show All Steps (Clear Pinned Filter)' : 'Filter: Pinned Only',
        onSelect: () => setPinnedOnly((v) => !v),
      },
      {
        id: 'toggle-starred',
        label: starredOnly ? 'Show All Steps (Clear Starred Filter)' : 'Filter: Starred / Faved Only',
        onSelect: () => setStarredOnly((v) => !v),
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
    ],
    [composerOpen, dark, exportTargetPosts, milestoneOnly, navigateTab, pinnedOnly, starredOnly, toggleTheme]
  );

  const hasFilters =
    selectedAgents.length > 0 ||
    selectedChannels.length > 0 ||
    selectedStatuses.length > 0 ||
    pinnedOnly ||
    starredOnly ||
    milestoneOnly ||
    timeWindow !== 'all' ||
    search.trim().length > 0;

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex min-h-13 w-full flex-wrap items-center justify-between gap-2 px-4 py-1.5 md:flex-nowrap md:py-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
              title="Toggle sidebar (b)"
              aria-label="Toggle sidebar"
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

          {/* Primary Nav (wraps to full-width second row on mobile, inline on md+) */}
          <nav className="order-last flex w-full items-center justify-between gap-0.5 border-t border-slate-200/70 pt-1.5 md:order-none md:w-auto md:justify-start md:gap-1 md:border-t-0 md:pt-0 dark:border-slate-800/70">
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
                aria-current={tab === key ? 'page' : undefined}
                className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:gap-1.5 sm:px-2.5 sm:text-xs cursor-pointer ${
                  tab === key
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {key === 'prompt' ? (
                  <>
                    <span className="sm:hidden">Prompt</span>
                    <span className="hidden sm:inline">{label}</span>
                  </>
                ) : (
                  <span>{label}</span>
                )}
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

            <Button onClick={() => setExportOpen(true)} title="Export & Live Feed URLs">
              <Download className="h-3.5 w-3.5" />
              <span className="max-sm:hidden">Export</span>
            </Button>

            <Button onClick={() => setPaletteOpen(true)} title="Command Palette (Cmd/Ctrl+K)">
              <Command className="h-3.5 w-3.5" />
              <span className="max-lg:hidden">Cmd+K</span>
            </Button>

            <Button onClick={() => setSettingsOpen(true)} title="Display & Stream Settings">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="max-lg:hidden">Display</span>
            </Button>

            <Button
              onClick={toggleTheme}
              title="Toggle theme (Dark / Light)"
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>
      </header>

      <div
        className={`flex ${WIDTH_CONTAINER_CLASS[pageWidth]}`}
        style={pageWidth === 'custom' ? { maxWidth: `${customWidthPx}px` } : undefined}
      >
        <WorkspaceSidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          posts={posts}
          uniqueAgents={uniqueAgents}
          uniqueChannels={uniqueChannels}
          uniqueStatuses={uniqueStatuses}
          selectedAgents={selectedAgents}
          selectedChannels={selectedChannels}
          selectedStatuses={selectedStatuses}
          onToggleAgent={(agent) => toggleFilter(selectedAgents, agent, setSelectedAgents)}
          onToggleChannel={(ch) => toggleFilter(selectedChannels, ch, setSelectedChannels)}
          onToggleStatus={(st) => toggleFilter(selectedStatuses, st, setSelectedStatuses)}
          milestoneOnly={milestoneOnly}
          onToggleMilestoneOnly={() => setMilestoneOnly((v) => !v)}
          pinnedOnly={pinnedOnly}
          onTogglePinnedOnly={() => setPinnedOnly((v) => !v)}
          starredOnly={starredOnly}
          onToggleStarredOnly={() => setStarredOnly((v) => !v)}
          pinnedFirst={pinnedFirst}
          onChangePinnedFirst={setPinnedFirst}
          showArchived={showArchived}
          onChangeShowArchived={setShowArchived}
          openSections={openSections}
          onToggleSection={toggleSection}
          onClearFeed={() => setConfirmAction({ kind: 'clear-feed' })}
        />

        {/* Main Content */}
        <main
          className={`min-w-0 flex-1 ${
            pageWidth === 'unlimited' ? 'p-2 sm:p-3' : density === 'tight' ? 'p-3 sm:p-4' : 'p-4 sm:p-5'
          }`}
        >
          {mutationError && (
            <div
              role="alert"
              className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
            >
              <span className="flex items-center gap-2 font-medium">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                {mutationError}
              </span>
              <button
                type="button"
                onClick={() => setMutationError(null)}
                className="rounded p-1 text-rose-700 hover:bg-rose-200/50 dark:text-rose-300 dark:hover:bg-rose-900/50 cursor-pointer"
                aria-label="Dismiss error banner"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {tab === 'stream' && (
            <div className={density === 'tight' ? 'space-y-2.5' : 'space-y-4'}>
              {activeAlertCounts.attention > 0 && !attentionDismissed && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/80 bg-amber-50/90 px-3.5 py-2 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                  <span className="flex items-center gap-2 font-medium">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                    {activeAlertCounts.attention} agent update
                    {activeAlertCounts.attention === 1 ? '' : 's'} need attention (blocked / waiting
                    approval)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      onClick={() => setSelectedStatuses(['waiting_user', 'blocked'])}
                    >
                      View
                    </Button>
                    <button
                      type="button"
                      onClick={() => setAttentionDismissed(true)}
                      className="rounded p-1 text-amber-700 hover:bg-amber-200/50 dark:text-amber-300 dark:hover:bg-amber-900/50 cursor-pointer"
                      aria-label="Dismiss attention banner"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {showVelocityStrip && (
                <CompactVelocityStrip
                  stats={velocityStats}
                  onSelectAgent={(agent) => toggleFilter(selectedAgents, agent, setSelectedAgents)}
                />
              )}

              <StreamToolbar
                searchInputRef={searchInputRef}
                search={search}
                onChangeSearch={setSearch}
                timeWindow={timeWindow}
                onChangeTimeWindow={setTimeWindow}
                streamView={streamView}
                onChangeStreamView={setStreamView}
                milestoneOnly={milestoneOnly}
                onToggleMilestoneOnly={() => setMilestoneOnly((v) => !v)}
                pinnedOnly={pinnedOnly}
                onClearPinnedOnly={() => setPinnedOnly(false)}
                starredOnly={starredOnly}
                onClearStarredOnly={() => setStarredOnly(false)}
                selectedAgents={selectedAgents}
                onToggleAgent={(a) => toggleFilter(selectedAgents, a, setSelectedAgents)}
                selectedChannels={selectedChannels}
                onToggleChannel={(c) => toggleFilter(selectedChannels, c, setSelectedChannels)}
                selectedStatuses={selectedStatuses}
                onToggleStatus={(st) => toggleFilter(selectedStatuses, st, setSelectedStatuses)}
                hasItems={filteredPosts.length > 0}
                totalFiltered={filteredPosts.length}
                allFilteredSelected={
                  filteredPosts.length > 0 &&
                  filteredPosts.every((p) => selectedIds.includes(p.id))
                }
                onToggleSelectPage={() => {
                  const pageIds = paginatedPosts.map((p) => p.id);
                  const allSelected =
                    pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
                  if (allSelected) {
                    setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
                  } else {
                    setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
                  }
                }}
                onToggleSelectAllFiltered={() => {
                  const allIds = filteredPosts.map((p) => p.id);
                  const allSelected =
                    allIds.length > 0 && allIds.every((id) => selectedIds.includes(id));
                  setSelectedIds(allSelected ? [] : allIds);
                }}
                composerOpen={composerOpen}
                onToggleComposer={() => setComposerOpen((v) => !v)}
                hasFilters={hasFilters}
                onClearFilters={clearFilters}
              />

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
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-indigo-800 dark:text-indigo-200">
                      {selectedIds.length} of {filteredPosts.length} selected
                    </span>
                    {selectedIds.length < filteredPosts.length && (
                      <button
                        type="button"
                        onClick={() => setSelectedIds(filteredPosts.map((p) => p.id))}
                        className="text-[11px] font-medium text-indigo-600 underline-offset-2 hover:underline dark:text-indigo-400 cursor-pointer"
                      >
                        Select all {filteredPosts.length}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const sel = new Set(selectedIds);
                        setSelectedIds(filteredPosts.filter((p) => !sel.has(p.id)).map((p) => p.id));
                      }}
                      className="text-[11px] font-medium text-slate-600 underline-offset-2 hover:underline dark:text-slate-300 cursor-pointer"
                    >
                      Invert
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      onClick={() => handleBatchPatchPosts(selectedIds, { pinned: true })}
                    >
                      <Pin className="h-3 w-3" /> Pin
                    </Button>
                    <Button
                      onClick={() => handleBatchPatchPosts(selectedIds, { pinned: false })}
                    >
                      Unpin
                    </Button>
                    <Button
                      onClick={() => handleBatchPatchPosts(selectedIds, { starred: true })}
                    >
                      <Star className="h-3 w-3" /> Star
                    </Button>
                    <Button
                      onClick={() => handleBatchPatchPosts(selectedIds, { starred: false })}
                    >
                      Unstar
                    </Button>
                    <Button
                      onClick={() => handleBatchPatchPosts(selectedIds, { milestone: true })}
                    >
                      <Flag className="h-3 w-3" /> Milestone
                    </Button>
                    <Button
                      onClick={() =>
                        handleBatchPatchPosts(selectedIds, { archived: !showArchived })
                      }
                    >
                      <Archive className="h-3 w-3" /> {showArchived ? 'Unarchive' : 'Archive'}
                    </Button>
                    <Button onClick={() => setExportOpen(true)}>
                      <Download className="h-3 w-3" /> Export ({selectedIds.length})
                    </Button>
                    <Button
                      onClick={() =>
                        triggerDownload(
                          'relay-selected.md',
                          buildMarkdownExport(exportTargetPosts),
                          'text/markdown;charset=utf-8'
                        )
                      }
                    >
                      <FileText className="h-3 w-3" /> MD
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() =>
                        setConfirmAction({ kind: 'delete-selected', count: selectedIds.length })
                      }
                    >
                      <Trash2 className="h-3 w-3" /> Delete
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
                <>
                  {/* Top Pagination Bar */}
                  <PaginationBar
                    page={safePage}
                    totalPages={totalPages}
                    pageSize={pageSize}
                    totalItems={filteredPosts.length}
                    onPageChange={setPage}
                    onPageSizeChange={setPageSize}
                  />

                  {streamView === 'table' ? (
                    <StreamTable
                      posts={paginatedPosts}
                      selectedIds={selectedIds}
                      focusedIndex={focusedIndex}
                      density={density}
                      fontSize={fontSize}
                      colorCoded={colorCodedCards}
                      onToggleSelect={(id) =>
                        setSelectedIds((prev) =>
                          prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                        )
                      }
                      onToggleSelectAll={() => {
                        const pageIds = paginatedPosts.map((p) => p.id);
                        const allSelected =
                          pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
                        if (allSelected) {
                          setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
                        } else {
                          setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
                        }
                      }}
                      onInspect={(p) => setInspectedPostId(p.id)}
                      onTogglePin={(p) => handlePatchPost(p.id, { pinned: !p.pinned })}
                      onToggleStar={(p) => handlePatchPost(p.id, { starred: !p.starred })}
                      onToggleMilestone={(p) =>
                        handlePatchPost(p.id, { milestone: !p.milestone })
                      }
                      onToggleArchive={(p) => handlePatchPost(p.id, { archived: !p.archived })}
                      onFilterAgent={(agent) =>
                        toggleFilter(selectedAgents, agent, setSelectedAgents)
                      }
                      onFilterChannel={(channel) =>
                        toggleFilter(selectedChannels, channel, setSelectedChannels)
                      }
                    />
                  ) : (
                    <div className={DENSITY_LIST_GAP[density]}>
                      {paginatedPosts.map((post, index) => (
                        <TimelineItem
                          key={post.id}
                          post={post}
                          selected={selectedIds.includes(post.id)}
                          focused={index === focusedIndex}
                          density={density}
                          fontSize={fontSize}
                          colorCoded={colorCodedCards}
                          onToggleSelect={(id) =>
                            setSelectedIds((prev) =>
                              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                            )
                          }
                          onInspect={(p) => setInspectedPostId(p.id)}
                          onTogglePin={(p) => handlePatchPost(p.id, { pinned: !p.pinned })}
                          onToggleStar={(p) => handlePatchPost(p.id, { starred: !p.starred })}
                          onToggleMilestone={(p) =>
                            handlePatchPost(p.id, { milestone: !p.milestone })
                          }
                          onToggleArchive={(p) => handlePatchPost(p.id, { archived: !p.archived })}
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

                  {/* Bottom Pagination Bar */}
                  <PaginationBar
                    page={safePage}
                    totalPages={totalPages}
                    pageSize={pageSize}
                    totalItems={filteredPosts.length}
                    onPageChange={setPage}
                    onPageSizeChange={setPageSize}
                  />
                </>
              )}
            </div>
          )}

          <ErrorBoundary fallbackTitle="Failed to load view">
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
          </ErrorBoundary>
        </main>
      </div>

      <PostInspectorDrawer
        post={inspectedPost}
        onClose={() => setInspectedPostId(null)}
        onDelete={handleRemovePost}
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

      <DisplaySettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        themeMode={themeMode}
        onChangeThemeMode={setThemeMode}
        pageWidth={pageWidth}
        onChangePageWidth={setPageWidth}
        customWidthPx={customWidthPx}
        onChangeCustomWidthPx={setCustomWidthPx}
        density={density}
        onChangeDensity={setDensity}
        streamView={streamView}
        onChangeStreamView={setStreamView}
        fontSize={fontSize}
        onChangeFontSize={setFontSize}
        colorCodedCards={colorCodedCards}
        onChangeColorCodedCards={setColorCodedCards}
        showVelocityStrip={showVelocityStrip}
        onChangeShowVelocityStrip={setShowVelocityStrip}
        onResetDefaults={resetDisplayDefaults}
      />

      <LiveFeedExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        targetPosts={exportTargetPosts}
        selectedCount={selectedIds.length}
        selectedAgents={selectedAgents}
        selectedChannels={selectedChannels}
      />

      <ConfirmModal
        open={confirmAction !== null}
        onClose={() => {
          if (!confirmBusy) setConfirmAction(null);
        }}
        loading={confirmBusy}
        variant="danger"
        title={
          confirmAction?.kind === 'clear-feed'
            ? 'Clear Relay Feed'
            : `Delete ${confirmAction?.count ?? 0} Selected Post${confirmAction?.count === 1 ? '' : 's'}`
        }
        description={
          confirmAction?.kind === 'clear-feed'
            ? 'This will permanently remove all posts from the Relay feed. This action cannot be undone.'
            : `Are you sure you want to permanently delete ${confirmAction?.count ?? 0} selected post(s)? This action cannot be undone.`
        }
        confirmLabel={confirmAction?.kind === 'clear-feed' ? 'Clear Feed' : 'Delete Selected'}
        onConfirm={() => {
          if (!confirmAction) return;
          setConfirmBusy(true);
          const task =
            confirmAction.kind === 'clear-feed'
              ? clearFeed().then(() => setSelectedIds([]))
              : Promise.all(selectedIds.map((id) => handleRemovePost(id))).then(() =>
                  setSelectedIds([])
                );
          void task
            .catch((err) =>
              setMutationError(err instanceof Error ? err.message : 'Action failed.')
            )
            .finally(() => {
              setConfirmBusy(false);
              setConfirmAction(null);
            });
        }}
      />

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll to top"
          title="Scroll to top"
          className="fixed right-5 bottom-5 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-md backdrop-blur-sm transition-colors hover:bg-indigo-50 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-indigo-950/80 dark:hover:text-indigo-300 cursor-pointer"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
