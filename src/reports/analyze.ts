import { cpc, ctr, cvr, roas, sumMetrics, EMPTY_TOTALS } from "@/lib/metrics";
import type { MetricTotals, PlatformId } from "@/lib/types";
import { PLATFORM_SPECS } from "@/platforms/specs";
import type { ParsedReport, ReportRow } from "./parse";

export type Verdict = "succeeded" | "mixed" | "failed";

export interface KpiReading {
  id: string;
  label: string;
  value: string;
  benchmark?: string;
  /** vs benchmark: how this KPI reads on its own. */
  status: "good" | "warning" | "critical" | "neutral";
}

export interface Finding {
  id: string;
  kind: "driver" | "drag";
  title: string;
  detail: string;
}

export interface Recommendation {
  id: string;
  title: string;
  detail: string;
}

export interface EntitySummary {
  name: string;
  totals: MetricTotals;
  spendShare: number;
  primaryLabel: string;
  primaryValue: number;
}

export interface ReportAnalysis {
  platform: PlatformId | null;
  verdict: Verdict;
  score: number; // 0–100
  headline: string;
  totals: MetricTotals;
  kpis: KpiReading[];
  drivers: Finding[];
  drags: Finding[];
  recommendations: Recommendation[];
  entities: EntitySummary[] | null;
  /** Daily CTR when the report has a date column with enough days. */
  ctrTrend: { date: string; value: number }[] | null;
  sampleNote: string | null;
}

/**
 * Typical performance benchmarks per platform (blended, cross-industry).
 * `roas` is the success target, not an average — 2x is a common
 * break-even-plus threshold for paid social/search.
 */
const BENCHMARKS: Record<PlatformId | "generic", { ctr: number; cpc: number; cvr: number; roas: number }> = {
  meta: { ctr: 0.009, cpc: 0.92, cvr: 0.03, roas: 2 },
  google: { ctr: 0.032, cpc: 2.7, cvr: 0.038, roas: 2 },
  linkedin: { ctr: 0.0045, cpc: 5.5, cvr: 0.06, roas: 2 },
  tiktok: { ctr: 0.008, cpc: 1.0, cvr: 0.015, roas: 2 },
  x: { ctr: 0.006, cpc: 0.7, cvr: 0.01, roas: 2 },
  generic: { ctr: 0.01, cpc: 1.5, cvr: 0.025, roas: 2 },
};

const pct = (f: number, d = 2) => (f * 100).toFixed(d) + "%";
const usd = (n: number) => "$" + (n >= 100 ? Math.round(n).toLocaleString("en-US") : n.toFixed(2));

function rowTotals(rows: ReportRow[]): MetricTotals {
  return sumMetrics(
    rows.map((r) => ({
      date: r.date ?? "",
      campaignId: "",
      platform: "meta" as const,
      variantId: "",
      impressions: r.impressions ?? 0,
      clicks: r.clicks ?? 0,
      spend: r.spend ?? 0,
      conversions: r.conversions ?? 0,
      revenue: r.revenue ?? 0,
    })),
  );
}

export function analyzeReport(report: ParsedReport, platformOverride?: PlatformId | null): ReportAnalysis {
  const platform = platformOverride ?? report.platform;
  const bench = BENCHMARKS[platform ?? "generic"];
  const platformLabel = platform ? PLATFORM_SPECS[platform].label : "cross-platform";

  const totals = rowTotals(report.rows);
  const has = {
    impressions: totals.impressions > 0,
    clicks: report.columns.clicks !== undefined && totals.impressions > 0,
    spend: totals.spend > 0,
    conversions: report.columns.conversions !== undefined && totals.clicks > 0,
    revenue: totals.revenue > 0 && totals.spend > 0,
  };

  // ── Component scores: ratio vs benchmark, clamped to [0, 1.5]. ────────
  const components: { id: string; ratio: number; weight: number }[] = [];
  if (has.clicks) components.push({ id: "ctr", ratio: ctr(totals) / bench.ctr, weight: 20 });
  if (has.spend && totals.clicks > 0) components.push({ id: "cpc", ratio: bench.cpc / cpc(totals), weight: 15 });
  if (has.conversions) components.push({ id: "cvr", ratio: cvr(totals) / bench.cvr, weight: 25 });
  if (has.revenue) components.push({ id: "roas", ratio: roas(totals) / bench.roas, weight: 40 });

  const totalWeight = components.reduce((a, c) => a + c.weight, 0) || 1;
  const score = Math.round(
    components.reduce((a, c) => a + (Math.max(0, Math.min(c.ratio, 1.5)) / 1.5) * 100 * c.weight, 0) / totalWeight,
  );
  const verdict: Verdict = score >= 70 ? "succeeded" : score >= 45 ? "mixed" : "failed";

  const ratioOf = (id: string) => components.find((c) => c.id === id)?.ratio;

  // ── KPI readings vs benchmark. ─────────────────────────────────────────
  const statusFor = (ratio: number | undefined): KpiReading["status"] =>
    ratio === undefined ? "neutral" : ratio >= 1.15 ? "good" : ratio >= 0.85 ? "warning" : "critical";

  const kpis: KpiReading[] = [
    { id: "spend", label: "Spend", value: usd(totals.spend), status: "neutral" },
    {
      id: "ctr",
      label: "CTR",
      value: has.clicks ? pct(ctr(totals)) : "—",
      benchmark: pct(bench.ctr, 2),
      status: statusFor(ratioOf("ctr")),
    },
    {
      id: "cpc",
      label: "Avg CPC",
      value: totals.clicks > 0 && has.spend ? usd(cpc(totals)) : "—",
      benchmark: usd(bench.cpc),
      status: statusFor(ratioOf("cpc")),
    },
    {
      id: "cvr",
      label: "Conversion rate",
      value: has.conversions ? pct(cvr(totals)) : "—",
      benchmark: pct(bench.cvr, 1),
      status: statusFor(ratioOf("cvr")),
    },
    {
      id: "roas",
      label: "ROAS",
      value: has.revenue ? roas(totals).toFixed(2) + "x" : "—",
      benchmark: bench.roas.toFixed(1) + "x",
      status: statusFor(ratioOf("roas")),
    },
  ];

  // ── Drivers & drags, with funnel-localized explanations. ──────────────
  const drivers: Finding[] = [];
  const drags: Finding[] = [];
  const recs: Recommendation[] = [];

  const addRec = (id: string, title: string, detail: string) => {
    if (!recs.some((r) => r.id === id)) recs.push({ id, title, detail });
  };

  const ctrR = ratioOf("ctr");
  if (ctrR !== undefined) {
    if (ctrR >= 1.15) {
      drivers.push({
        id: "ctr-strong",
        kind: "driver",
        title: "The creative earned attention",
        detail: `CTR of ${pct(ctr(totals))} runs ${Math.round((ctrR - 1) * 100)}% above the ${platformLabel} benchmark (${pct(bench.ctr)}) — the hook and audience match were working.`,
      });
    } else if (ctrR <= 0.85) {
      drags.push({
        id: "ctr-weak",
        kind: "drag",
        title: "The ads didn't stop the scroll",
        detail: `CTR of ${pct(ctr(totals))} is ${Math.round((1 - ctrR) * 100)}% below the ${platformLabel} benchmark (${pct(bench.ctr)}). This is a creative or targeting problem — the offer never got a fair hearing further down the funnel.`,
      });
      addRec(
        "refresh-creative",
        "Refresh the creative before touching budgets",
        "Test 3 new hooks (first 3 seconds / first line) against the current control, and check frequency — above ~3, fatigue alone can explain a CTR slump. Keep audience unchanged while testing so you isolate the variable.",
      );
    }
  }

  const cpcR = ratioOf("cpc");
  if (cpcR !== undefined) {
    if (cpcR >= 1.15) {
      drivers.push({
        id: "cpc-cheap",
        kind: "driver",
        title: "Clicks came in cheap",
        detail: `Average CPC of ${usd(cpc(totals))} beats the ${platformLabel} benchmark (${usd(bench.cpc)}), so the budget bought more traffic than typical.`,
      });
    } else if (cpcR <= 0.85) {
      drags.push({
        id: "cpc-expensive",
        kind: "drag",
        title: "Traffic was overpriced",
        detail: `Average CPC of ${usd(cpc(totals))} is well above the ${platformLabel} benchmark (${usd(bench.cpc)}). Low ad relevance or a too-competitive audience drives this — every downstream metric pays for it.`,
      });
      addRec(
        "improve-relevance",
        "Lower CPC by improving relevance, not just bids",
        platform === "google"
          ? "Tighten keyword-to-ad-to-landing-page match, add negative keywords, and check Quality Score components — expected CTR and landing-page experience discounts your CPC directly."
          : "Improve the creative's engagement rate and narrow to audiences that already engage with the category — platforms discount CPM/CPC for ads people interact with.",
      );
    }
  }

  const cvrR = ratioOf("cvr");
  if (cvrR !== undefined) {
    if (cvrR >= 1.15) {
      drivers.push({
        id: "cvr-strong",
        kind: "driver",
        title: "Clicks converted once they landed",
        detail: `Conversion rate of ${pct(cvr(totals))} is above the ${platformLabel} benchmark (${pct(bench.cvr, 1)}) — the landing page delivered on the ad's promise.`,
      });
    } else if (cvrR <= 0.85) {
      drags.push({
        id: "cvr-weak",
        kind: "drag",
        title: "Clicks didn't turn into results",
        detail: `Conversion rate of ${pct(cvr(totals))} sits below the ${platformLabel} benchmark (${pct(bench.cvr, 1)}). When CTR is healthy but CVR isn't, the leak is after the click: landing-page mismatch, load speed, or form friction.`,
      });
      addRec(
        "fix-landing",
        "Fix the post-click experience",
        "Mirror the ad's headline and offer above the fold, cut the form to essential fields, and check mobile load time (aim <3s). Run the ad's audience through the page yourself before spending more.",
      );
    }
  }

  const roasR = ratioOf("roas");
  if (roasR !== undefined) {
    if (roasR >= 1.15) {
      drivers.push({
        id: "roas-strong",
        kind: "driver",
        title: "Spend returned real profit",
        detail: `ROAS of ${roas(totals).toFixed(2)}x clears the ${bench.roas.toFixed(1)}x target — the economics work at this spend level.`,
      });
      addRec(
        "scale-winners",
        "Scale gradually, not suddenly",
        "Raise budget ~20% per week on the winning segments. Doubling overnight resets learning phases and usually degrades the very ROAS you're scaling for.",
      );
    } else if (roasR <= 0.85) {
      drags.push({
        id: "roas-weak",
        kind: "drag",
        title: "The math didn't work",
        detail: `ROAS of ${roas(totals).toFixed(2)}x is under the ${bench.roas.toFixed(1)}x target${
          roas(totals) < 1 ? " — the campaign spent more than it returned" : ""
        }. ${cvrR !== undefined && cvrR >= 0.85 ? "Conversion rate held up, so the gap is value per conversion: order size, pricing, or targeting low-value buyers." : "Combined with the conversion picture above, spend was flowing to the wrong clicks."}`,
      });
      addRec(
        "raise-value",
        "Raise value per conversion or cut the losers",
        "Push bundles/AOV boosters on the landing path, shift budget toward the audiences and placements with the best ROAS rows in this report, and pause anything persistently under 1x.",
      );
    }
  }

  // ── Sample-size guard. ─────────────────────────────────────────────────
  let sampleNote: string | null = null;
  if (totals.clicks > 0 && totals.clicks < 100) {
    sampleNote = `Only ${Math.round(totals.clicks)} clicks in this report — read the findings as directional, not conclusive. Most platforms need a few hundred clicks per variant before differences are trustworthy.`;
  } else if (totals.spend > 0 && totals.spend < 50) {
    sampleNote = "Under $50 of spend — treat these findings as early signals rather than a verdict.";
  }

  // ── Entity breakdown (campaigns/ads) when the report has names. ───────
  let entities: EntitySummary[] | null = null;
  const named = new Map<string, ReportRow[]>();
  for (const r of report.rows) {
    if (!r.name) continue;
    const list = named.get(r.name) ?? [];
    list.push(r);
    named.set(r.name, list);
  }
  if (named.size >= 2) {
    const useRoas = has.revenue;
    entities = [...named.entries()]
      .map(([name, rows]) => {
        const t = rowTotals(rows);
        return {
          name,
          totals: t,
          spendShare: totals.spend > 0 ? t.spend / totals.spend : 0,
          primaryLabel: useRoas ? "ROAS" : "CTR",
          primaryValue: useRoas ? roas(t) : ctr(t),
        };
      })
      .sort((a, b) => b.primaryValue - a.primaryValue);

    const best = entities[0];
    const worst = entities[entities.length - 1];
    if (best.primaryValue > worst.primaryValue * 1.5 && worst.totals.spend > 0) {
      drivers.push({
        id: "entity-best",
        kind: "driver",
        title: `“${best.name}” carried the results`,
        detail: `It leads on ${best.primaryLabel} at ${useRoas ? best.primaryValue.toFixed(2) + "x" : pct(best.primaryValue)} with ${pct(best.spendShare, 0)} of spend.`,
      });
      if (worst.spendShare >= 0.15) {
        drags.push({
          id: "entity-worst",
          kind: "drag",
          title: `“${worst.name}” dragged the average down`,
          detail: `It consumed ${pct(worst.spendShare, 0)} of spend (${usd(worst.totals.spend)}) at ${
            useRoas ? worst.primaryValue.toFixed(2) + "x ROAS" : pct(worst.primaryValue) + " CTR"
          } — the single biggest drag in this report.`,
        });
        addRec(
          "reallocate",
          `Move budget from “${worst.name}” to “${best.name}”`,
          `Shifting even half of the weaker line's spend to the leader would have improved the blended ${useRoas ? "ROAS" : "CTR"} materially. Pause or rebuild the laggard rather than letting it average the winners down.`,
        );
      }
    }
  }

  // ── Time trend: creative fatigue / momentum. ───────────────────────────
  let ctrTrend: { date: string; value: number }[] | null = null;
  const dated = new Map<string, ReportRow[]>();
  for (const r of report.rows) {
    if (!r.date) continue;
    const list = dated.get(r.date) ?? [];
    list.push(r);
    dated.set(r.date, list);
  }
  if (dated.size >= 6 && has.clicks) {
    const dates = [...dated.keys()].sort();
    ctrTrend = dates.map((d) => ({ date: d, value: ctr(rowTotals(dated.get(d)!)) }));
    const half = Math.floor(dates.length / 2);
    const firstCtr = ctr(rowTotals(dates.slice(0, half).flatMap((d) => dated.get(d)!)));
    const secondCtr = ctr(rowTotals(dates.slice(half).flatMap((d) => dated.get(d)!)));
    if (firstCtr > 0 && secondCtr < firstCtr * 0.85) {
      drags.push({
        id: "fatigue",
        kind: "drag",
        title: "Creative fatigue set in over the period",
        detail: `CTR fell from ${pct(firstCtr)} in the first half of the report to ${pct(secondCtr)} in the second — the audience saw the same message too often.`,
      });
      addRec(
        "rotate-creative",
        "Put creative rotation on a schedule",
        "Plan a fresh variant every 2–3 weeks at this spend level, and retire ads when frequency passes ~3 or CTR drops 20% from its peak.",
      );
    } else if (firstCtr > 0 && secondCtr > firstCtr * 1.15) {
      drivers.push({
        id: "momentum",
        kind: "driver",
        title: "Performance improved over the period",
        detail: `CTR climbed from ${pct(firstCtr)} to ${pct(secondCtr)} between the first and second half — optimization was compounding, not decaying.`,
      });
    }
  }

  if (drags.length === 0 && verdict !== "failed") {
    addRec(
      "keep-testing",
      "Keep a challenger running",
      "Nothing is dragging this report down — the risk now is stagnation. Always have one new creative or audience test live so next period's winner already exists.",
    );
  }

  // ── Headline. ──────────────────────────────────────────────────────────
  const headline =
    verdict === "succeeded"
      ? drivers[0]
        ? `This ${platformLabel} report succeeded mainly because ${lc(drivers[0].title)}.`
        : `This ${platformLabel} report cleared its benchmarks across the board.`
      : verdict === "failed"
        ? drags[0]
          ? `This ${platformLabel} report fell short mainly because ${lc(drags[0].title)}.`
          : `This ${platformLabel} report ran below benchmark on its key metrics.`
        : drags[0] && drivers[0]
          ? `Mixed result: ${lc(drivers[0].title)}, but ${lc(drags[0].title)}.`
          : `A mixed ${platformLabel} result — solid in places, below benchmark in others.`;

  return {
    platform,
    verdict,
    score,
    headline,
    totals: components.length > 0 ? totals : EMPTY_TOTALS,
    kpis,
    drivers,
    drags,
    recommendations: recs,
    entities,
    ctrTrend,
    sampleNote,
  };
}

function lc(s: string) {
  return s.charAt(0).toLowerCase() + s.slice(1);
}
