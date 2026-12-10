import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
  ArrowUp,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Command,
  Download,
  FileText,
  Filter,
  Flag,
  Layers,
  LayoutGrid,
  MessageSquarePlus,
  Moon,
  PanelLeft,
  Pause,
  Pin,
  Play,
  Radio,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Table2,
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
import { STATUS_META } from './lib/status';
import { DisplaySettingsModal } from './features/settings/DisplaySettingsModal';
import { LiveFeedExportModal } from './features/export/LiveFeedExportModal';
import { useFeedStream } from './hooks/useFeedStream';
import { computeAgentVelocity, computeChannelRuns, filterPostsByWindow } from './lib/analytics';
import {
  buildMarkdownExport,
  buildRelayZipBundle,
  triggerDownload,
} from './lib/export';
import { Button, CommandPalette, type CommandItem } from './components/ui';
import { TimelineItem } from './features/feed/TimelineItem';
import { StreamTable } from './features/feed/StreamTable';
import { PaginationBar } from './features/feed/PaginationBar';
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

type SidebarSectionKey = 'agents' | 'channels' | 'statuses' | 'quickViews' | 'options';
const DEFAULT_SIDEBAR_SECTIONS: Record<SidebarSectionKey, boolean> = {
  agents: true,
  channels: true,
  statuses: true,
  quickViews: true,
  options: true,
};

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

  const [selectedAgents, setSelectedAgents] = useState<string[]>([]);
  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<StepStatus[]>([]);
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('all');
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [starredOnly, setStarredOnly] = useState(false);
  const [milestoneOnly, setMilestoneOnly] = useState(false);
  const [pinnedFirst, setPinnedFirst] = useState(true);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [inspectedPost, setInspectedPost] = useState<FeedPost | null>(null);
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

  const navigateTab = (next: RelayTab) => {
    setTab(next);
    window.location.hash = `#/${next}`;
  };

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
  const toggleTheme = () => {
    setThemeMode((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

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

  useEffect(() => {
    setPage(1);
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
  ];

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
          <nav className="order-last flex w-full items-center justify-between gap-1 overflow-x-auto border-t border-slate-200/70 pt-1.5 md:order-none md:w-auto md:justify-start md:border-t-0 md:pt-0 dark:border-slate-800/70">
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
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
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

            <Button onClick={toggleTheme} title="Toggle theme (Dark / Light)">
              {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>
      </header>

      <div
        className={`flex ${WIDTH_CONTAINER_CLASS[pageWidth]}`}
        style={pageWidth === 'custom' ? { maxWidth: `${customWidthPx}px` } : undefined}
      >
        {/* Mobile Sidebar Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-xs md:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Sidebar (Accordion + Mobile Slide-Over Drawer) */}
        {sidebarOpen && (
          <aside className="fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] shrink-0 overflow-y-auto border-r border-slate-200 bg-white p-4 shadow-xl md:static md:z-auto md:w-64 md:bg-white/70 md:shadow-none dark:border-slate-800 dark:bg-slate-900 dark:md:bg-slate-900/50">
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5 md:hidden dark:border-slate-800">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Filters &amp; Views
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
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
                  onClick={() => toggleSection('agents')}
                  className="mb-2 flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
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
                )}
              </div>

              {/* Channels Accordion */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleSection('channels')}
                  className="mb-2 flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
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
                )}
              </div>

              {/* Statuses Accordion */}
              {uniqueStatuses.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => toggleSection('statuses')}
                    className="mb-2 flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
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
                            onClick={() => toggleFilter(selectedStatuses, st, setSelectedStatuses)}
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
                            <span className="text-[11px] text-slate-400">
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
                  onClick={() => toggleSection('quickViews')}
                  className="mb-2 flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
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
                      onClick={() => setMilestoneOnly((v) => !v)}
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
                      <span className="text-[11px] text-slate-400">
                        {posts.filter((p) => p.milestone && (showArchived || !p.archived)).length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPinnedOnly((v) => !v)}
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
                      <span className="text-[11px] text-slate-400">
                        {posts.filter((p) => p.pinned && (showArchived || !p.archived)).length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStarredOnly((v) => !v)}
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
                      <span className="text-[11px] text-slate-400">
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
                  onClick={() => toggleSection('options')}
                  className="mb-2 flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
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
                        onChange={(e) => setPinnedFirst(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      Pin pinned posts to top
                    </label>

                    <label className="mt-2 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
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
                )}
              </div>
            </div>
          </aside>
        )}

        {/* Main Content */}
        <main
          className={`min-w-0 flex-1 ${
            pageWidth === 'unlimited' ? 'p-2 sm:p-3' : density === 'tight' ? 'p-3 sm:p-4' : 'p-4 sm:p-5'
          }`}
        >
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

                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => setStreamView('cards')}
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
                    onClick={() => setStreamView('table')}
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
                  onClick={() => setMilestoneOnly((v) => !v)}
                  title="Toggle Milestones Only"
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span className="max-sm:hidden">Milestones</span>
                </Button>

                {filteredPosts.length > 0 && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      const pageIds = paginatedPosts.map((p) => p.id);
                      const allSelected =
                        pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
                      if (allSelected) {
                        setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
                      } else {
                        setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
                      }
                    }}
                    title="Select or deselect visible page"
                  >
                    <CheckSquare className="h-3.5 w-3.5" />
                    <span className="max-md:hidden">Select</span>
                  </Button>
                )}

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
                  {milestoneOnly && (
                    <button
                      type="button"
                      onClick={() => setMilestoneOnly(false)}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 cursor-pointer"
                    >
                      <Flag className="h-3 w-3" /> Milestones <X className="h-3 w-3" />
                    </button>
                  )}
                  {pinnedOnly && (
                    <button
                      type="button"
                      onClick={() => setPinnedOnly(false)}
                      className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 cursor-pointer"
                    >
                      <Pin className="h-3 w-3" /> Pinned <X className="h-3 w-3" />
                    </button>
                  )}
                  {starredOnly && (
                    <button
                      type="button"
                      onClick={() => setStarredOnly(false)}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 cursor-pointer"
                    >
                      <Star className="h-3 w-3" /> Starred <X className="h-3 w-3" />
                    </button>
                  )}
                  {selectedStatuses.map((st) => (
                    <button
                      key={`s-${st}`}
                      type="button"
                      onClick={() => toggleFilter(selectedStatuses, st, setSelectedStatuses)}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      {STATUS_META[st]?.label || st} <X className="h-3 w-3" />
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
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-indigo-800 dark:text-indigo-200">
                      {selectedIds.length} selected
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
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      onClick={() => batchPatchPosts(selectedIds, { pinned: true })}
                    >
                      <Pin className="h-3 w-3" /> Pin
                    </Button>
                    <Button
                      onClick={() => batchPatchPosts(selectedIds, { pinned: false })}
                    >
                      Unpin
                    </Button>
                    <Button
                      onClick={() => batchPatchPosts(selectedIds, { starred: true })}
                    >
                      <Star className="h-3 w-3" /> Star
                    </Button>
                    <Button
                      onClick={() => batchPatchPosts(selectedIds, { milestone: true })}
                    >
                      <Flag className="h-3 w-3" /> Milestone
                    </Button>
                    <Button
                      onClick={() =>
                        batchPatchPosts(selectedIds, { archived: !showArchived })
                      }
                    >
                      <Archive className="h-3 w-3" /> {showArchived ? 'Unarchive' : 'Archive'}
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
                      onClick={() => {
                        if (
                          window.confirm(
                            `Delete ${selectedIds.length} selected post(s)? This cannot be undone.`
                          )
                        ) {
                          void Promise.all(selectedIds.map((id) => removePost(id))).then(() =>
                            setSelectedIds([])
                          );
                        }
                      }}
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
                      onInspect={setInspectedPost}
                      onTogglePin={(p) => void patchPost(p.id, { pinned: !p.pinned })}
                      onToggleStar={(p) => void patchPost(p.id, { starred: !p.starred })}
                      onToggleMilestone={(p) =>
                        void patchPost(p.id, { milestone: !p.milestone })
                      }
                      onToggleArchive={(p) => void patchPost(p.id, { archived: !p.archived })}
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
                          onInspect={setInspectedPost}
                          onTogglePin={(p) => void patchPost(p.id, { pinned: !p.pinned })}
                          onToggleStar={(p) => void patchPost(p.id, { starred: !p.starred })}
                          onToggleMilestone={(p) =>
                            void patchPost(p.id, { milestone: !p.milestone })
                          }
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
