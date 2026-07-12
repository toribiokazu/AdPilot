import { useMemo, useRef, useState } from "react";
import { formatDateShort, formatNumber } from "@/lib/format";

export interface Series {
  id: string;
  label: string;
  color: string; // CSS color (var(--series-n))
  points: { date: string; value: number }[];
}

interface Props {
  series: Series[];
  height?: number;
  valueFormat?: (n: number) => string;
}

const PAD = { top: 12, right: 16, bottom: 24, left: 44 };

/**
 * Single-axis multi-series line chart: 2px lines, recessive hairline grid,
 * crosshair + shared tooltip on hover, legend row above the plot.
 */
export default function TimeSeriesChart({ series, height = 260, valueFormat = formatNumber }: Props) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const width = 720; // viewBox width; scales responsively via CSS

  const dates = series[0]?.points.map((p) => p.date) ?? [];
  const n = dates.length;

  const { yMax, ticks } = useMemo(() => {
    const max = Math.max(1e-9, ...series.flatMap((s) => s.points.map((p) => p.value)));
    const step = niceStep(max / 4);
    const top = Math.ceil(max / step) * step;
    const t: number[] = [];
    for (let v = 0; v <= top; v += step) t.push(v);
    return { yMax: top, ticks: t };
  }, [series]);

  if (n === 0) {
    return <div className="grid h-40 place-items-center text-sm text-ink-3">No data for this period.</div>;
  }

  const plotW = width - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => PAD.top + plotH - (v / yMax) * plotH;

  function onMove(e: React.MouseEvent<SVGSVGElement>) {
    const rect = svgRef.current!.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * width;
    const i = Math.round(((px - PAD.left) / plotW) * (n - 1));
    setHoverIdx(Math.max(0, Math.min(n - 1, i)));
  }

  const hover = hoverIdx !== null ? hoverIdx : null;
  const tooltipOnRight = hover !== null && hover < n / 2;

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-4 text-xs text-ink-2">
        {series.map((s) => (
          <span key={s.id} className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full"
          role="img"
          aria-label="Performance over time"
          onMouseMove={onMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t) + 3} textAnchor="end" fontSize={10} fill="var(--text-muted)" className="tabular">
                {valueFormat(t)}
              </text>
            </g>
          ))}
          <line
            x1={PAD.left}
            x2={width - PAD.right}
            y1={y(0)}
            y2={y(0)}
            stroke="var(--baseline)"
            strokeWidth={1}
          />
          {[0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i).map((i) => (
            <text key={i} x={x(i)} y={height - 6} textAnchor="middle" fontSize={10} fill="var(--text-muted)">
              {formatDateShort(dates[i])}
            </text>
          ))}

          {series.map((s) => (
            <polyline
              key={s.id}
              points={s.points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}

          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--baseline)" strokeWidth={1} />
              {series.map((s) => (
                <circle
                  key={s.id}
                  cx={x(hover)}
                  cy={y(s.points[hover].value)}
                  r={4}
                  fill={s.color}
                  stroke="var(--surface-1)"
                  strokeWidth={2}
                />
              ))}
            </g>
          )}
        </svg>

        {hover !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 rounded-lg border border-edge bg-surface px-3 py-2 text-xs shadow-sm"
            style={tooltipOnRight ? { left: `${((x(hover) + 12) / width) * 100}%` } : { right: `${(1 - (x(hover) - 12) / width) * 100}%` }}
          >
            <div className="mb-1 font-medium text-ink">{formatDateShort(dates[hover])}</div>
            {series.map((s) => (
              <div key={s.id} className="flex items-center gap-2 text-ink-2">
                <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                <span>{s.label}</span>
                <span className="ml-auto pl-3 font-medium text-ink tabular">{valueFormat(s.points[hover].value)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function niceStep(rough: number): number {
  if (!Number.isFinite(rough) || rough <= 0) return 1;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / mag;
  const step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  return step * mag;
}
