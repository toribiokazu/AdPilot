interface StatTileProps {
  label: string;
  value: string;
  /** Signed percent change vs the previous period, e.g. +0.12 for +12%. */
  delta?: number;
  /** Whether an increase is good (spend going up is usually not). */
  upIsGood?: boolean;
}

export default function StatTile({ label, value, delta, upIsGood = true }: StatTileProps) {
  const good = delta !== undefined && (delta >= 0) === upIsGood;
  return (
    <div className="rounded-xl border border-edge bg-surface p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-ink-3">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-ink">{value}</div>
      {delta !== undefined && (
        <div className={`mt-1 text-xs font-medium ${good ? "text-[var(--delta-good)]" : "text-critical"}`}>
          {delta >= 0 ? "↑" : "↓"} {Math.abs(delta * 100).toFixed(1)}% vs prior period
        </div>
      )}
    </div>
  );
}
