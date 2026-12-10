import type { ReactNode } from 'react';

const TOKEN_REGEX =
  /(https?:\/\/[^\s<>()]+(?:\([^\s<>()]*\)[^\s<>()]*)*)|(\[(?:Planner|Coder|Tester|Reviewer|Ops|Docs|System|Agent)\])|(`[^`\n]+`)|(\/api\/[A-Za-z0-9_./:-]+)|((?:src|app|lib|tests?|docs|server)\/[A-Za-z0-9_./-]+\.[A-Za-z0-9]+|\b[A-Za-z0-9_-]+\.(?:tsx?|jsx?|json|md|css|html|yml|yaml|py|sh)\b)|(\b(?:GET|POST|PUT|PATCH|DELETE)\b|\b(?:200|201|204|400|401|403|404|500|502|503)\b)|(\b(?:passed|passing|verified|completed|done|build|tests?|error|failed|blocked|waiting_user|approval)\b)/gi;

function splitTrailingPunctuation(url: string): { clean: string; trailing: string } {
  let clean = url;
  let trailing = '';
  while (/[.,;:!?)]$/.test(clean)) {
    const last = clean[clean.length - 1];
    if (last === ')' && (clean.match(/\(/g)?.length || 0) >= (clean.match(/\)/g)?.length || 0)) {
      break;
    }
    trailing = last + trailing;
    clean = clean.slice(0, -1);
  }
  return { clean, trailing };
}

export function highlightStepText(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;

  TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = TOKEN_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const gap = text.slice(lastIndex, match.index);
      nodes.push(gap === ',' ? ', ' : gap);
    }

    const [full, url, roleTag, backtick, apiRoute, filePath, httpToken, keyword] = match;

    if (url) {
      const { clean, trailing } = splitTrailingPunctuation(url);
      nodes.push(
        <a
          key={key++}
          href={clean}
          target="_blank"
          rel="noreferrer"
          className="break-all text-indigo-600 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-700 dark:text-indigo-400"
        >
          {clean}
        </a>
      );
      if (trailing) nodes.push(trailing);
    } else if (roleTag) {
      nodes.push(
        <span
          key={key++}
          className="mr-1 inline-flex items-center rounded bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200"
        >
          {roleTag}
        </span>
      );
    } else if (backtick) {
      nodes.push(
        <code
          key={key++}
          className="break-all rounded bg-slate-100 px-1.5 py-0.5 text-[12px] text-slate-800 dark:bg-slate-800/90 dark:text-slate-200"
        >
          {backtick.slice(1, -1)}
        </code>
      );
    } else if (apiRoute) {
      nodes.push(
        <code
          key={key++}
          className="break-all rounded bg-indigo-50 px-1.5 py-0.5 text-[12px] font-medium text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
        >
          {apiRoute}
        </code>
      );
    } else if (filePath) {
      nodes.push(
        <code
          key={key++}
          className="break-all rounded bg-slate-100 px-1.5 py-0.5 text-[12px] text-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          {filePath}
        </code>
      );
    } else if (httpToken) {
      nodes.push(
        <span
          key={key++}
          className="rounded bg-amber-50 px-1 py-0.5 font-mono text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
        >
          {httpToken}
        </span>
      );
    } else if (keyword) {
      const lower = keyword.toLowerCase();
      const cls =
        lower === 'error' || lower === 'failed'
          ? 'font-semibold text-rose-600 dark:text-rose-400'
          : lower === 'blocked' || lower === 'waiting_user' || lower === 'approval'
            ? 'font-semibold text-amber-600 dark:text-amber-400'
            : 'font-semibold text-emerald-600 dark:text-emerald-400';
      nodes.push(
        <span key={key++} className={cls}>
          {keyword}
        </span>
      );
    } else {
      nodes.push(full);
    }

    lastIndex = TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}
