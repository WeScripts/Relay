import type { ReactNode } from 'react';

/** Surface container with `1px` hairline border and light/dark theme parity. */
export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900/90 dark:shadow-none ${className}`}
    >
      {children}
    </div>
  );
}
