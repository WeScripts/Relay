import type { StepStatus, TimeWindow } from '../types';

export interface UrlFilterState {
  agents: string[];
  channels: string[];
  statuses: StepStatus[];
  timeWindow: TimeWindow;
  search: string;
  milestoneOnly: boolean;
  pinnedOnly: boolean;
  starredOnly: boolean;
  showArchived: boolean;
}

const VALID_WINDOWS = new Set<TimeWindow>(['all', '5m', '15m', '1h', '6h', '24h', '7d']);
const VALID_STATUSES = new Set<StepStatus>([
  'working',
  'done',
  'error',
  'blocked',
  'waiting_user',
  'skipped',
  'canceled',
  'note',
]);

/** Reads shareable `f_*` filter query parameters from `window.location.search`. */
export function readUrlFilterState(): UrlFilterState {
  const empty: UrlFilterState = {
    agents: [],
    channels: [],
    statuses: [],
    timeWindow: 'all',
    search: '',
    milestoneOnly: false,
    pinnedOnly: false,
    starredOnly: false,
    showArchived: false,
  };
  if (typeof window === 'undefined') return empty;

  try {
    const p = new URLSearchParams(window.location.search);
    const parseList = (key: string) =>
      (p.get(key) ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    const winRaw = p.get('f_window') as TimeWindow | null;
    const statuses = parseList('f_status').filter((s): s is StepStatus =>
      VALID_STATUSES.has(s as StepStatus)
    );

    return {
      agents: parseList('f_agent'),
      channels: parseList('f_channel'),
      statuses,
      timeWindow: winRaw && VALID_WINDOWS.has(winRaw) ? winRaw : 'all',
      search: p.get('f_q') ?? '',
      milestoneOnly: p.get('f_milestone') === '1',
      pinnedOnly: p.get('f_pinned') === '1',
      starredOnly: p.get('f_starred') === '1',
      showArchived: p.get('f_archived') === '1',
    };
  } catch {
    return empty;
  }
}

/** Syncs active Relay stream filters into `window.location.search` without reloading. */
export function writeUrlFilterState(state: UrlFilterState) {
  if (typeof window === 'undefined') return;
  try {
    const p = new URLSearchParams(window.location.search);
    const setOrDelete = (key: string, val: string) => {
      if (val) p.set(key, val);
      else p.delete(key);
    };

    setOrDelete('f_agent', state.agents.join(','));
    setOrDelete('f_channel', state.channels.join(','));
    setOrDelete('f_status', state.statuses.join(','));
    setOrDelete('f_window', state.timeWindow !== 'all' ? state.timeWindow : '');
    setOrDelete('f_q', state.search.trim());
    setOrDelete('f_milestone', state.milestoneOnly ? '1' : '');
    setOrDelete('f_pinned', state.pinnedOnly ? '1' : '');
    setOrDelete('f_starred', state.starredOnly ? '1' : '');
    setOrDelete('f_archived', state.showArchived ? '1' : '');

    const qs = p.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  } catch {
    // ignore history errors
  }
}
