import React, { type ReactNode } from 'react';

/**
 * Strips trailing sentence punctuation from a matched URL while preserving
 * balanced parentheses (e.g. Wikipedia links).
 */
function splitTrailingPunctuation(rawUrl: string): { clean: string; trailing: string } {
  let clean = rawUrl;
  let trailing = '';
  while (clean.length > 0) {
    const last = clean[clean.length - 1];
    if (
      last === '.' ||
      last === ',' ||
      last === ';' ||
      last === ':' ||
      last === '!' ||
      last === '?' ||
      last === ']'
    ) {
      trailing = last + trailing;
      clean = clean.slice(0, -1);
    } else if (last === ')') {
      const opens = (clean.match(/\(/g) ?? []).length;
      const closes = (clean.match(/\)/g) ?? []).length;
      if (closes > opens) {
        trailing = last + trailing;
        clean = clean.slice(0, -1);
      } else {
        break;
      }
    } else {
      break;
    }
  }
  return { clean, trailing };
}

// Completion and healthy-outcome keywords rendered in emerald for instant scanning.
const POSITIVE_WORDS = new Set([
  'pass',
  'passed',
  'passing',
  'fixed',
  'fix',
  'built',
  'deployed',
  'merged',
  'verified',
  'resolved',
  'complete',
  'completed',
  'synced',
  'pruned',
  'approved',
  'ready',
  'clean',
  'healthy',
  'succeeded',
  'success',
  'ok',
]);

// Failure, crash, and divergence keywords rendered in rose/red.
const RISK_WORDS = new Set([
  'error',
  'errors',
  'fail',
  'failed',
  'failing',
  'blocked',
  'timeout',
  'crash',
  'regression',
  'warning',
  'rejected',
  'conflict',
  'conflicts',
  'diverged',
  'broken',
  'stale',
]);

// Attention, approval-gate, retry, and lock keywords rendered in amber.
const GATE_WORDS = new Set([
  'waiting',
  'waiting_user',
  'approval',
  'approve',
  'pending',
  'paused',
  'retry',
  'retrying',
  'rebase',
  'locks',
  'locked',
  'skipped',
  'canceled',
  'cancelled',
]);

// Technical, git, and Protocol v2 domain keywords rendered in sky blue.
const TECH_WORDS = new Set([
  'api',
  'sse',
  'auth',
  'token',
  'bearer',
  'redacted',
  'endpoint',
  'endpoints',
  'build',
  'test',
  'tests',
  'lint',
  'typecheck',
  'deploy',
  'commit',
  'pr',
  'refactor',
  'migration',
  'schema',
  'cache',
  'config',
  'bundle',
  'zip',
  'markdown',
  'json',
  'csv',
  'gitea',
  'github',
  'origin',
  'main',
  'branch',
  'branches',
  'sync',
  'protocol',
  'milestone',
  'closeout',
  'idempotency',
  'vitest',
  'tsc',
  'vite',
  'webhook',
  'payload',
]);

const HTTP_METHODS = new Set(['GET', 'POST', 'PATCH', 'PUT', 'DELETE']);
const ROLE_PREFIX_REGEX = /^\[(Planner|Coder|Tester|Reviewer|Deployer|Docs|Ops|System|Agent)\]$/i;
const ZERO_ISSUE_REGEX = /^(?:0|no|zero)\s+(?:errors?|warnings?)$/i;
const API_ROUTE_REGEX = /^\/api(?:\/[a-zA-Z0-9._:-]+)+$/;
// Require at least one [a-f] and one [0-9] so plain numbers (ports/timestamps) aren't styled as SHAs.
const SHORT_SHA_REGEX = /^(?=[0-9a-f]*[a-f])(?=[0-9a-f]*[0-9])[0-9a-f]{7,12}$/i;

const KEYWORD_ALTERNATION = [
  ...POSITIVE_WORDS,
  ...RISK_WORDS,
  ...GATE_WORDS,
  ...TECH_WORDS,
].join('|');

const TOKEN_REGEX = new RegExp(
  `(` +
    `https?:\\/\\/[^\\s<>()]+(?:\\([^\\s<>()]*\\)[^\\s<>()]*)*|` +
    `\\[(?:Planner|Coder|Tester|Reviewer|Deployer|Docs|Ops|System|Agent)\\]|` +
    `\\b(?:0|no|zero)\\s+(?:errors?|warnings?)\\b|` +
    `\`[^\`\\n]+\`|` +
    `\\/api(?:\\/[a-zA-Z0-9._:-]+)+|` +
    `(?:[\\w.-]+\\/)*[\\w.-]+\\.(?:tsx?|jsx?|json|md|css|html|yml|yaml|env|bat|sh|py)\\b|` +
    `\\.(?:env|gitignore|npmrc|dockerignore|editorconfig)\\b|` +
    `\\b(?:GET|POST|PATCH|PUT|DELETE)\\b|` +
    `\\b(?:200|201|204|400|401|403|404|409|429|500|502|503)\\b|` +
    `\\b(?=[0-9a-f]*[a-f])(?=[0-9a-f]*[0-9])[0-9a-f]{7,12}\\b|` +
    `\\b(?:${KEYWORD_ALTERNATION})\\b` +
    `)`,
  'gi'
);

/**
 * Converts literal escaped `\n` / `\r\n` sequences into real newlines when followed by
 * bullets, numbered lists, `[Role]` tags, or uppercase line starts (preserving Windows paths).
 */
export function normalizeEscapedNewlines(raw: string): string {
  return raw.replace(/(?:\\r)?\\n(?=\s*(?:[-*•\[]|\d+\.\s|[A-Z]))/g, '\n');
}

/**
 * Renders step update text with clickable URLs, Protocol role badges, inline code pills,
 * API routes, file paths, HTTP methods/statuses, short git SHAs, and semantic highlights
 * for instant at-a-glance scanning.
 */
export function highlightStepText(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  TOKEN_REGEX.lastIndex = 0;
  while ((match = TOKEN_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const gap = text.slice(lastIndex, match.index);
      nodes.push(gap === ',' && lastIndex > 0 ? ', ' : gap);
    }

    const token = match[0];

    if (/^https?:\/\//i.test(token)) {
      const { clean, trailing } = splitTrailingPunctuation(token);
      nodes.push(
        <React.Fragment key={`tok-${keyIdx++}`}>
          <a
            href={clean}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-indigo-600 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-700 dark:text-indigo-400 dark:decoration-indigo-700"
          >
            {clean}
          </a>
          {trailing}
        </React.Fragment>
      );
    } else if (ROLE_PREFIX_REGEX.test(token)) {
      nodes.push(
        <span
          key={`tok-${keyIdx++}`}
          className="mr-1 inline-flex items-center rounded border border-indigo-200/70 bg-indigo-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-300"
        >
          {token}
        </span>
      );
    } else if (ZERO_ISSUE_REGEX.test(token)) {
      nodes.push(
        <span
          key={`tok-${keyIdx++}`}
          className="rounded bg-emerald-50 px-1 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {token}
        </span>
      );
    } else if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      nodes.push(
        <code
          key={`tok-${keyIdx++}`}
          className="break-all rounded border border-slate-200/80 bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-slate-900 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (API_ROUTE_REGEX.test(token)) {
      nodes.push(
        <code
          key={`tok-${keyIdx++}`}
          className="break-all rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[12px] font-medium text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
        >
          {token}
        </code>
      );
    } else if (HTTP_METHODS.has(token.toUpperCase()) || /^\d{3}$/.test(token)) {
      const isErr = /^[45]\d{2}$/.test(token);
      const isOk = /^2\d{2}$/.test(token);
      nodes.push(
        <span
          key={`tok-${keyIdx++}`}
          className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
            isErr
              ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
              : isOk
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
          }`}
        >
          {token}
        </span>
      );
    } else if (
      /\.(?:tsx?|jsx?|json|md|css|html|yml|yaml|env|bat|sh|py|gitignore|npmrc|dockerignore|editorconfig)$/i.test(
        token
      ) ||
      SHORT_SHA_REGEX.test(token)
    ) {
      nodes.push(
        <code
          key={`tok-${keyIdx++}`}
          className="break-all rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          {token}
        </code>
      );
    } else {
      const lower = token.toLowerCase();
      if (POSITIVE_WORDS.has(lower)) {
        nodes.push(
          <span
            key={`tok-${keyIdx++}`}
            className="rounded bg-emerald-50 px-1 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            {token}
          </span>
        );
      } else if (RISK_WORDS.has(lower)) {
        nodes.push(
          <span
            key={`tok-${keyIdx++}`}
            className="rounded bg-rose-50 px-1 py-0.5 font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
          >
            {token}
          </span>
        );
      } else if (GATE_WORDS.has(lower)) {
        nodes.push(
          <span
            key={`tok-${keyIdx++}`}
            className="rounded bg-amber-50 px-1 py-0.5 font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
          >
            {token}
          </span>
        );
      } else if (TECH_WORDS.has(lower)) {
        nodes.push(
          <span
            key={`tok-${keyIdx++}`}
            className="rounded bg-sky-50 px-1 py-0.5 font-medium text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
          >
            {token}
          </span>
        );
      } else {
        nodes.push(token);
      }
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes.length > 0 ? nodes : [text];
}
