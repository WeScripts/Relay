/** Compact bar sparkline visualizing an agent's relative activity across time buckets. */
export function AgentSparkline({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-5 items-end gap-0.5" aria-hidden="true">
      {values.map((v, i) => {
        const pct = Math.max(12, Math.round((v / max) * 100));
        return (
          <span
            key={i}
            style={{ height: `${pct}%` }}
            className={`w-1 rounded-xs ${
              v > 0 ? 'bg-indigo-500 dark:bg-indigo-400' : 'bg-slate-200 dark:bg-slate-700'
            }`}
          />
        );
      })}
    </div>
  );
}
