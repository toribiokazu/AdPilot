import { cpc, ctr, cvr, roas, sumMetrics } from "@/lib/metrics";
import type { Campaign, DailyMetric, PlatformId } from "@/lib/types";
import { PLATFORM_SPECS } from "@/platforms/specs";

export type SuggestionKind = "budget" | "creative" | "bidding" | "audience" | "abtest";
export type SuggestionSeverity = "critical" | "serious" | "warning" | "good";

export interface Suggestion {
  id: string;
  kind: SuggestionKind;
  severity: SuggestionSeverity;
  campaignId: string;
  campaignName: string;
  platform?: PlatformId;
  title: string;
  detail: string;
}

/** Rough industry floors used to flag underperformers, per platform. */
const CTR_FLOOR: Record<PlatformId, number> = {
  meta: 0.009,
  google: 0.02,
  linkedin: 0.0044,
  tiktok: 0.006,
  x: 0.005,
};

const MIN_CLICKS_FOR_JUDGEMENT = 200;

/**
 * Rules-based optimizer. Looks at each campaign's per-platform and
 * per-variant performance over the supplied window and emits ranked,
 * actionable suggestions. Pure function — easy to test and to extend.
 */
export function analyzeCampaign(campaign: Campaign, rows: DailyMetric[]): Suggestion[] {
  const suggestions: Suggestion[] = [];
  const byPlatform = new Map<PlatformId, DailyMetric[]>();
  for (const r of rows) {
    const list = byPlatform.get(r.platform) ?? [];
    list.push(r);
    byPlatform.set(r.platform, list);
  }

  const platformStats = campaign.platforms
    .map((p) => ({ platform: p, totals: sumMetrics(byPlatform.get(p) ?? []) }))
    .filter((s) => s.totals.impressions > 0);

  // 1) ROAS-driven budget reallocation between platforms.
  if (campaign.objective === "conversions" && platformStats.length >= 2) {
    const ranked = [...platformStats].sort((a, b) => roas(b.totals) - roas(a.totals));
    const best = ranked[0];
    const worst = ranked[ranked.length - 1];
    if (roas(best.totals) > roas(worst.totals) * 1.8 && worst.totals.clicks > MIN_CLICKS_FOR_JUDGEMENT) {
      suggestions.push({
        id: `${campaign.id}-budget-shift`,
        kind: "budget",
        severity: "serious",
        campaignId: campaign.id,
        campaignName: campaign.name,
        platform: worst.platform,
        title: `Shift budget from ${PLATFORM_SPECS[worst.platform].label} to ${PLATFORM_SPECS[best.platform].label}`,
        detail: `${PLATFORM_SPECS[best.platform].label} is returning ${roas(best.totals).toFixed(2)}x ROAS vs ${roas(
          worst.totals,
        ).toFixed(2)}x on ${PLATFORM_SPECS[worst.platform].label}. Moving ~20% of daily budget would raise blended return.`,
      });
    }
  }

  for (const { platform, totals } of platformStats) {
    const label = PLATFORM_SPECS[platform].label;

    // 2) Unprofitable delivery.
    if (campaign.objective === "conversions" && totals.spend > 200 && roas(totals) < 1) {
      suggestions.push({
        id: `${campaign.id}-${platform}-unprofitable`,
        kind: "bidding",
        severity: "critical",
        campaignId: campaign.id,
        campaignName: campaign.name,
        platform,
        title: `${label} is spending more than it returns`,
        detail: `ROAS is ${roas(totals).toFixed(2)}x on ${label}. Pause the placement or narrow to the highest-intent audience segment until it clears 1x.`,
      });
    }

    // 3) Weak CTR → creative fatigue or poor audience fit.
    if (totals.clicks > MIN_CLICKS_FOR_JUDGEMENT && ctr(totals) < CTR_FLOOR[platform]) {
      suggestions.push({
        id: `${campaign.id}-${platform}-ctr`,
        kind: "creative",
        severity: "warning",
        campaignId: campaign.id,
        campaignName: campaign.name,
        platform,
        title: `CTR on ${label} is below the healthy floor`,
        detail: `CTR is ${(ctr(totals) * 100).toFixed(2)}% (floor ~${(CTR_FLOOR[platform] * 100).toFixed(
          2,
        )}%). Refresh the creative or tighten targeting — fatigue usually shows here first.`,
      });
    }

    // 4) Clicks that never convert → landing-page or audience mismatch.
    if (totals.clicks > MIN_CLICKS_FOR_JUDGEMENT && cvr(totals) < 0.005 && campaign.objective !== "awareness") {
      suggestions.push({
        id: `${campaign.id}-${platform}-cvr`,
        kind: "audience",
        severity: "warning",
        campaignId: campaign.id,
        campaignName: campaign.name,
        platform,
        title: `${label} clicks aren't converting`,
        detail: `Conversion rate is ${(cvr(totals) * 100).toFixed(2)}% at $${cpc(totals).toFixed(
          2,
        )} CPC. Check landing-page match with the ad promise, or exclude low-intent segments.`,
      });
    }
  }

  // 5) A/B test verdict across variants.
  if (campaign.variants.length >= 2) {
    const byVariant = campaign.variants.map((v) => ({
      variant: v,
      totals: sumMetrics(rows.filter((r) => r.variantId === v.id)),
    }));
    const judged = byVariant.filter((v) => v.totals.clicks > MIN_CLICKS_FOR_JUDGEMENT);
    if (judged.length >= 2) {
      const ranked = [...judged].sort((a, b) => ctr(b.totals) - ctr(a.totals));
      const [winner, runnerUp] = ranked;
      if (ctr(winner.totals) > ctr(runnerUp.totals) * 1.15) {
        suggestions.push({
          id: `${campaign.id}-abtest`,
          kind: "abtest",
          severity: "good",
          campaignId: campaign.id,
          campaignName: campaign.name,
          title: `“${winner.variant.name}” is winning the A/B test`,
          detail: `It leads on CTR ${(ctr(winner.totals) * 100).toFixed(2)}% vs ${(
            ctr(runnerUp.totals) * 100
          ).toFixed(2)}%. Consider shifting delivery to the winner and drafting a new challenger.`,
        });
      }
    }
  }

  const order: SuggestionSeverity[] = ["critical", "serious", "warning", "good"];
  return suggestions.sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity));
}

export function analyzeAll(campaigns: Campaign[], allRows: DailyMetric[]): Suggestion[] {
  return campaigns
    .filter((c) => c.status === "active")
    .flatMap((c) =>
      analyzeCampaign(
        c,
        allRows.filter((r) => r.campaignId === c.id),
      ),
    );
}
