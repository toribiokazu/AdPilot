import { useState } from "react";

export interface BarRow {
  id: string;
  label: string;
  color: string;
  value: number;
  detail?: string;
}

interface Props {
  rows: BarRow[];
  valueFormat: (n: number) => string;
}

/**
 * Horizontal comparison bars: thin marks with 4px rounded data-ends anchored
 * to the baseline, direct value labels, per-row hover detail.
 */
export default function PlatformBars({ rows, valueFormat }: Props) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.value));

  return (
    <div className="flex flex-col gap-3">
      {rows.map((r) => (
        <div
          key={r.id}
          className="group"
          onMouseEnter={() => setHover(r.id)}
          onMouseLeave={() => setHover(null)}
        >
          <div className="mb-1 flex items-baseline justify-between text-xs">
            <span className="font-medium text-ink-2">{r.label}</span>
            <span className="font-medium text-ink tabular">{valueFormat(r.value)}</span>
          </div>
          <div className="h-3 w-full rounded-r-[4px] bg-ink/5">
            <div
              className="h-3 rounded-r-[4px] transition-[width] duration-300"
              style={{ width: `${(r.value / max) * 100}%`, background: r.color }}
            />
          </div>
          {hover === r.id && r.detail && <div className="mt-1 text-xs text-ink-3">{r.detail}</div>}
        </div>
      ))}
      {rows.length === 0 && <div className="text-sm text-ink-3">No data for this period.</div>}
    </div>
  );
}
