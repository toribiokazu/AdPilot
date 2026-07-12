import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import PlatformBadge, { platformVar } from "@/components/PlatformBadge";
import StatTile from "@/components/StatTile";
import SuggestionCard from "@/components/SuggestionCard";
import TimeSeriesChart, { type Series } from "@/components/TimeSeriesChart";
import { deleteCampaign, updateCampaign, useAppData } from "@/lib/store";
import { ctr, cpc, groupByDate, lastNDays, roas, sumMetrics } from "@/lib/metrics";
import { formatCurrency, formatNumber, formatPercent, formatRatio } from "@/lib/format";
import { analyzeCampaign } from "@/optimize/rules";
import { ADAPTERS, type PublishResult } from "@/platforms/adapter";
import { PLATFORM_SPECS } from "@/platforms/specs";

export default function CampaignDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { campaigns, metrics } = useAppData();
  const campaign = campaigns.find((c) => c.id === id);
  const [publishing, setPublishing] = useState(false);
  const [publishResults, setPublishResults] = useState<PublishResult[]>([]);

  const rows = useMemo(() => lastNDays(metrics.filter((m) => m.campaignId === id), 30), [metrics, id]);

  if (!campaign) {
    return (
      <div className="text-ink-2">
        Campaign not found. <Link className="text-accent" to="/campaigns">Back to campaigns</Link>
      </div>
    );
  }

  const totals = sumMetrics(rows);
  const suggestions = analyzeCampaign(campaign, rows);

  const byDate = groupByDate(rows);
  const dates = [...byDate.keys()].sort();
  const series: Series[] = campaign.platforms.map((p) => ({
    id: p,
    label: PLATFORM_SPECS[p].label,
    color: platformVar(p),
    points: dates.map((d) => ({
      date: d,
      value: (byDate.get(d) ?? []).filter((r) => r.platform === p).reduce((a, r) => a + r.spend, 0),
    })),
  }));

  async function publishAll() {
    if (!campaign) return;
    setPublishing(true);
    const results: PublishResult[] = [];
    for (const p of campaign.platforms) {
      for (const v of campaign.variants.filter((v) => v.status === "active")) {
        results.push(await ADAPTERS[p].publish(campaign, v));
      }
    }
    setPublishResults(results);
    setPublishing(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-sm text-ink-3">
            <Link to="/campaigns" className="hover:text-accent">Campaigns</Link> / {campaign.name}
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{campaign.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-2">
            <span className="capitalize">{campaign.objective}</span>
            <span>·</span>
            {campaign.platforms.map((p) => (
              <PlatformBadge key={p} id={p} />
            ))}
            <span>·</span>
            <span>{formatCurrency(campaign.budget.dailyAmount)}/day</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => updateCampaign(campaign.id, { status: campaign.status === "active" ? "paused" : "active" })}
            className="rounded-lg border border-edge px-4 py-2 text-sm font-medium text-ink-2 hover:bg-ink/5"
          >
            {campaign.status === "active" ? "Pause" : "Activate"}
          </button>
          <button
            onClick={publishAll}
            disabled={publishing}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {publishing ? "Publishing…" : "Publish to platforms"}
          </button>
          <button
            onClick={() => {
              if (confirm(`Delete “${campaign.name}” and its metrics?`)) {
                deleteCampaign(campaign.id);
                navigate("/campaigns");
              }
            }}
            className="rounded-lg border border-edge px-3 py-2 text-sm text-critical hover:bg-ink/5"
          >
            Delete
          </button>
        </div>
      </div>

      {publishResults.length > 0 && (
        <ul className="flex flex-col gap-1.5 rounded-xl border border-edge bg-surface p-4 text-sm">
          {publishResults.map((r, i) => (
            <li key={i} className={r.ok ? "text-good" : "text-critical"}>
              {r.ok ? "✓" : "▲"} {PLATFORM_SPECS[r.platform].label}: {r.message}
              {r.externalId && <span className="text-ink-3"> · ref {r.externalId}</span>}
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label="Spend (30d)" value={formatCurrency(totals.spend)} />
        <StatTile label="Clicks" value={formatNumber(totals.clicks)} />
        <StatTile label="CTR" value={formatPercent(ctr(totals))} />
        <StatTile label="Avg CPC" value={formatCurrency(cpc(totals))} />
        <StatTile label="ROAS" value={formatRatio(roas(totals))} />
      </div>

      <section className="rounded-xl border border-edge bg-surface p-5">
        <h2 className="mb-4 font-medium">Daily spend by platform</h2>
        <TimeSeriesChart series={series} valueFormat={(n) => formatCurrency(n)} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 font-medium">Ad variants</h2>
          <div className="flex flex-col gap-3">
            {campaign.variants.map((v) => {
              const vt = sumMetrics(rows.filter((r) => r.variantId === v.id));
              return (
                <div key={v.id} className="rounded-xl border border-edge bg-surface p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-ink">{v.name}</span>
                    <span className={`text-xs font-semibold capitalize ${v.status === "active" ? "text-good" : "text-warning"}`}>
                      ● {v.status}
                    </span>
                  </div>
                  <div className="mt-1 text-sm text-ink-2">“{v.creative.headline}”</div>
                  {vt.impressions > 0 && (
                    <div className="mt-2 text-xs text-ink-3 tabular">
                      {formatNumber(vt.impressions)} impressions · CTR {formatPercent(ctr(vt))} · {formatCurrency(vt.spend)} spent
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="mb-3 font-medium">Optimization suggestions</h2>
          <div className="flex flex-col gap-3">
            {suggestions.map((s) => (
              <SuggestionCard key={s.id} suggestion={s} />
            ))}
            {suggestions.length === 0 && (
              <div className="rounded-xl border border-edge bg-surface p-4 text-sm text-ink-3">
                No flags — this campaign is inside healthy ranges for its objective.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
