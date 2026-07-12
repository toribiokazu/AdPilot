import { Link } from "react-router-dom";
import PlatformBadge from "@/components/PlatformBadge";
import { useAppData } from "@/lib/store";
import { ctr, lastNDays, roas, sumMetrics } from "@/lib/metrics";
import { formatCurrency, formatPercent, formatRatio } from "@/lib/format";
import type { CampaignStatus } from "@/lib/types";

const STATUS_STYLE: Record<CampaignStatus, string> = {
  active: "text-good",
  paused: "text-warning",
  draft: "text-ink-3",
};

export default function Campaigns() {
  const { campaigns, metrics } = useAppData();
  const windowRows = lastNDays(metrics, 30);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Campaigns</h1>
        <Link
          to="/campaigns/new"
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          New campaign
        </Link>
      </div>

      <div className="overflow-x-auto rounded-xl border border-edge bg-surface">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-edge text-left text-xs uppercase tracking-wide text-ink-3">
              <th className="px-4 py-3 font-medium">Campaign</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Platforms</th>
              <th className="px-4 py-3 font-medium text-right">Daily budget</th>
              <th className="px-4 py-3 font-medium text-right">Spend (30d)</th>
              <th className="px-4 py-3 font-medium text-right">CTR</th>
              <th className="px-4 py-3 font-medium text-right">ROAS</th>
            </tr>
          </thead>
          <tbody>
            {campaigns.map((c) => {
              const t = sumMetrics(windowRows.filter((r) => r.campaignId === c.id));
              return (
                <tr key={c.id} className="border-b border-edge last:border-0 hover:bg-ink/[0.025]">
                  <td className="px-4 py-3">
                    <Link to={`/campaigns/${c.id}`} className="font-medium text-ink hover:text-accent">
                      {c.name}
                    </Link>
                    <div className="text-xs text-ink-3">{c.objective}</div>
                  </td>
                  <td className={`px-4 py-3 text-xs font-semibold capitalize ${STATUS_STYLE[c.status]}`}>
                    ● {c.status}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {c.platforms.map((p) => (
                        <PlatformBadge key={p} id={p} />
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right tabular">{formatCurrency(c.budget.dailyAmount)}</td>
                  <td className="px-4 py-3 text-right tabular">{formatCurrency(t.spend)}</td>
                  <td className="px-4 py-3 text-right tabular">{t.impressions ? formatPercent(ctr(t)) : "—"}</td>
                  <td className="px-4 py-3 text-right tabular">{t.spend ? formatRatio(roas(t)) : "—"}</td>
                </tr>
              );
            })}
            {campaigns.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-ink-3">
                  No campaigns yet. <Link to="/campaigns/new" className="text-accent">Create your first one.</Link>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
