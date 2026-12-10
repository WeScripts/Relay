import type { StepStatus, TimeWindow } from '../types';

/** Display label and Tailwind light/dark badge, dot, and surface accent classes for a `StepStatus`. */
export interface StatusMeta {
  label: string;
  badgeClass: string;
  dotClass: string;
  cardAccentClass: string;
  rowAccentClass: string;
}

/** Single source of truth mapping each `StepStatus` to its label, badge, dot, and accent classes. */
export const STATUS_META: Record<StepStatus, StatusMeta> = {
  working: {
    label: 'Working',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/70',
    dotClass: 'bg-sky-500 animate-pulse',
    cardAccentClass:
      'border-l-4 border-l-sky-500 bg-sky-50/30 dark:bg-sky-950/15 border-slate-200 dark:border-slate-800',
    rowAccentClass: 'border-l-4 border-l-sky-500 bg-sky-50/20 dark:bg-sky-950/15',
  },
  done: {
    label: 'Done',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
    dotClass: 'bg-emerald-500',
    cardAccentClass:
      'border-l-4 border-l-emerald-500 bg-emerald-50/25 dark:bg-emerald-950/15 border-slate-200 dark:border-slate-800',
    rowAccentClass: 'border-l-4 border-l-emerald-500 bg-emerald-50/15 dark:bg-emerald-950/10',
  },
  error: {
    label: 'Error',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
    dotClass: 'bg-rose-500',
    cardAccentClass:
      'border-l-4 border-l-rose-500 bg-rose-50/35 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-900/60',
    rowAccentClass: 'border-l-4 border-l-rose-500 bg-rose-50/30 dark:bg-rose-950/20',
  },
  blocked: {
    label: 'Blocked',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
    dotClass: 'bg-amber-500',
    cardAccentClass:
      'border-l-4 border-l-amber-500 bg-amber-50/30 dark:bg-amber-950/15 border-amber-200/80 dark:border-amber-900/60',
    rowAccentClass: 'border-l-4 border-l-amber-500 bg-amber-50/25 dark:bg-amber-950/15',
  },
  waiting_user: {
    label: 'Waiting User',
    badgeClass:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/70',
    dotClass: 'bg-violet-500 animate-pulse',
    cardAccentClass:
      'border-l-4 border-l-violet-500 bg-violet-50/30 dark:bg-violet-950/15 border-violet-200/80 dark:border-violet-900/60',
    rowAccentClass: 'border-l-4 border-l-violet-500 bg-violet-50/25 dark:bg-violet-950/15',
  },
  skipped: {
    label: 'Skipped',
    badgeClass:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dotClass: 'bg-slate-400',
    cardAccentClass:
      'border-l-4 border-l-slate-400 bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800',
    rowAccentClass: 'border-l-4 border-l-slate-400',
  },
  canceled: {
    label: 'Canceled',
    badgeClass:
      'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
    dotClass: 'bg-zinc-400',
    cardAccentClass:
      'border-l-4 border-l-zinc-400 bg-white/80 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 opacity-85',
    rowAccentClass: 'border-l-4 border-l-zinc-400 opacity-80',
  },
  note: {
    label: 'Note',
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70',
    dotClass: 'bg-indigo-500',
    cardAccentClass:
      'border-l-4 border-l-indigo-500 bg-indigo-50/25 dark:bg-indigo-950/15 border-slate-200 dark:border-slate-800',
    rowAccentClass: 'border-l-4 border-l-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/15',
  },
};

export const TIME_WINDOW_MS: Record<TimeWindow, number | null> = {
  all: null,
  '5m': 5 * 60 * 1000,
  '15m': 15 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
};

/** Formats an ISO-8601 timestamp into a concise relative string (e.g. `5m ago`). */
export function formatRelativeTime(iso: string, nowMs = Date.now()): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

/** Formats a millisecond duration into human-readable `s` / `m s` / `h m` text. */
export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0s';
  const totalSec = Math.round(ms / 1000);
  if (totalSec < 60) return `${totalSec}s`;
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  if (min < 60) return sec > 0 ? `${min}m ${sec}s` : `${min}m`;
  const hr = Math.floor(min / 60);
  const remMin = min % 60;
  return remMin > 0 ? `${hr}h ${remMin}m` : `${hr}h`;
}
