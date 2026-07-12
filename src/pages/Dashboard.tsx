import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import StatTile from "@/components/StatTile";
import TimeSeriesChart, { type Series } from "@/components/TimeSeriesChart";
import PlatformBars, { type BarRow } from "@/components/PlatformBars";
import SuggestionCard from "@/components/SuggestionCard";
import { platformVar } from "@/components/PlatformBadge";
import { useAppData } from "@/lib/store";
import { ctr, groupByDate, lastNDays, roas, sumMetrics } from "@/lib/metrics";
import { formatCurrency, formatNumber, formatPercent, formatRatio } from "@/lib/format";
import { analyzeAll } from "@/optimize/rules";
import { PLATFORM_ORDER, PLATFORM_SPECS } from "@/platforms/specs";
import type { DailyMetric, PlatformId } from "@/lib/types";

type Measure = "impressions" | "clicks" | "spend";
const MEASURES: { id: Measure; label: string; format: (n: number) => string }[] = [
  { id: "impressions", label: "Impressions", format: formatNumber },
  { id: "clicks", label: "Clicks", format: formatNumber },
  { id: "spend", label: "Spend", format: (n) => formatCurrency(n) },
];

const RANGES = [7, 30, 90] as const;

export default function Dashboard() {
  const { campaigns, metrics } = useAppData();
  const [range, setRange] = useState<(typeof RANGES)[number]>(30);
  const [measure, setMeasure] = useState<Measure>("spend");

  const windowRows = useMemo(() => lastNDays(metrics, range), [metrics, range]);
  const priorRows = useMemo(
    () => lastNDays(metrics, range * 2).filter((r) => !windowRows.includes(r)),
    [metrics, range, windowRows],
  );
  const totals = sumMetrics(windowRows);
  const prior = sumMetrics(priorRows);

  const delta = (cur: number, prev: number) => (prev > 0 ? (cur - prev) / prev : undefined);

  const activePlatforms = PLATFORM_ORDER.filter((p) => windowRows.some((r) => r.platform === p));

  const series: Series[] = useMemo(() => {
    const byDate = groupByDate(windowRows);
    const dates = [...byDate.keys()].sort();
    return activePlatforms.map((p) => ({
      id: p,
      label: PLATFORM_SPECS[p].label,
      color: platformVar(p),
      points: dates.map((d) => ({
        date: d,
        value: (byDate.get(d) ?? [])
          .filter((r) => r.platform === p)
          .reduce((acc, r) => acc + r[measure], 0),
      })),
    }));
  }, [windowRows, activePlatforms, measure]);

  const barRows: BarRow[] = activePlatforms
    .map((p) => {
      const t = sumMetrics(windowRows.filter((r: DailyMetric) => r.platform === (p as PlatformId)));
      return {
        id: p,
        label: PLATFORM_SPECS[p].label,
        color: platformVar(p),
        value: t.spend,
        detail: `${formatNumber(t.clicks)} clicks · CTR ${formatPercent(ctr(t))} · ROAS ${formatRatio(roas(t))}`,
      };
    })
    .sort((a, b) => b.value - a.value);

  const suggestions = useMemo(() => analyzeAll(campaigns, windowRows), [campaigns, windowRows]);
  const measureFormat = MEASURES.find((m) => m.id === measure)!.format;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <div className="flex rounded-lg border border-edge bg-surface p-0.5 text-sm">
          {RANGES.map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`rounded-md px-3 py-1 ${range === r ? "bg-accent/10 font-medium text-accent" : "text-ink-2"}`}
            >
              {r}d
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label="Spend" value={formatCurrency(totals.spend)} delta={delta(totals.spend, prior.spend)} upIsGood={false} />
        <StatTile label="Impressions" value={formatNumber(totals.impressions)} delta={delta(totals.impressions, prior.impressions)} />
        <StatTile label="Clicks" value={formatNumber(totals.clicks)} delta={delta(totals.clicks, prior.clicks)} />
        <StatTile label="CTR" value={formatPercent(ctr(totals))} delta={delta(ctr(totals), ctr(prior))} />
        <StatTile label="ROAS" value={formatRatio(roas(totals))} delta={delta(roas(totals), roas(prior))} />
      </div>

      <section className="rounded-xl border border-edge bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-medium">Performance by platform</h2>
          <div className="flex rounded-lg border border-edge p-0.5 text-sm">
            {MEASURES.map((m) => (
              <button
                key={m.id}
                onClick={() => setMeasure(m.id)}
                className={`rounded-md px-3 py-1 ${measure === m.id ? "bg-accent/10 font-medium text-accent" : "text-ink-2"}`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
        <TimeSeriesChart series={series} valueFormat={measureFormat} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-edge bg-surface p-5">
          <h2 className="mb-4 font-medium">Spend by platform</h2>
          <PlatformBars rows={barRows} valueFormat={(n) => formatCurrency(n)} />
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-medium">Optimization suggestions</h2>
            <Link to="/campaigns" className="text-sm text-accent hover:underline">
              All campaigns →
            </Link>
          </div>
          <div className="flex flex-col gap-3">
            {suggestions.slice(0, 3).map((s) => (
              <SuggestionCard key={s.id} suggestion={s} showCampaign />
            ))}
            {suggestions.length === 0 && (
              <div className="rounded-xl border border-edge bg-surface p-4 text-sm text-ink-3">
                Nothing to flag — every active campaign is inside healthy ranges.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
