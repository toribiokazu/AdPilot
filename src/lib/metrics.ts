import type { DailyMetric, MetricTotals, PlatformId } from "./types";

export const EMPTY_TOTALS: MetricTotals = {
  impressions: 0,
  clicks: 0,
  spend: 0,
  conversions: 0,
  revenue: 0,
};

export function sumMetrics(rows: DailyMetric[]): MetricTotals {
  const t = { ...EMPTY_TOTALS };
  for (const r of rows) {
    t.impressions += r.impressions;
    t.clicks += r.clicks;
    t.spend += r.spend;
    t.conversions += r.conversions;
    t.revenue += r.revenue;
  }
  return t;
}

export const ctr = (t: MetricTotals) => (t.impressions > 0 ? t.clicks / t.impressions : 0);
export const cpc = (t: MetricTotals) => (t.clicks > 0 ? t.spend / t.clicks : 0);
export const cpm = (t: MetricTotals) => (t.impressions > 0 ? (t.spend / t.impressions) * 1000 : 0);
export const cpa = (t: MetricTotals) => (t.conversions > 0 ? t.spend / t.conversions : 0);
export const roas = (t: MetricTotals) => (t.spend > 0 ? t.revenue / t.spend : 0);
export const cvr = (t: MetricTotals) => (t.clicks > 0 ? t.conversions / t.clicks : 0);

export function groupByPlatform(rows: DailyMetric[]): Map<PlatformId, DailyMetric[]> {
  const m = new Map<PlatformId, DailyMetric[]>();
  for (const r of rows) {
    const list = m.get(r.platform) ?? [];
    list.push(r);
    m.set(r.platform, list);
  }
  return m;
}

export function groupByDate(rows: DailyMetric[]): Map<string, DailyMetric[]> {
  const m = new Map<string, DailyMetric[]>();
  for (const r of rows) {
    const list = m.get(r.date) ?? [];
    list.push(r);
    m.set(r.date, list);
  }
  return m;
}

/** Rows within the trailing `days` window ending today (inclusive). */
export function lastNDays(rows: DailyMetric[], days: number): DailyMetric[] {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = cutoff.toISOString().slice(0, 10);
  return rows.filter((r) => r.date > cutoffStr);
}
