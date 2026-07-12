import type { AdVariant, Campaign, DailyMetric, PlatformId } from "./types";

/** Deterministic PRNG so the demo data is stable across reloads. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Baseline delivery profile per platform: [impressions/day, CTR, CPC, CVR, avg order value]. */
const PROFILES: Record<PlatformId, [number, number, number, number, number]> = {
  meta: [42000, 0.014, 0.62, 0.031, 58],
  google: [18000, 0.032, 1.45, 0.048, 64],
  linkedin: [6500, 0.0058, 5.4, 0.062, 210],
  tiktok: [56000, 0.009, 0.38, 0.014, 34],
  x: [21000, 0.0072, 0.71, 0.011, 41],
};

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function genMetrics(
  rand: () => number,
  campaignId: string,
  platforms: PlatformId[],
  variants: AdVariant[],
  days: number,
  scale: number,
): DailyMetric[] {
  const rows: DailyMetric[] = [];
  for (let day = days - 1; day >= 0; day--) {
    // Gentle upward trend plus weekly seasonality.
    const trend = 1 + (days - day) * 0.006;
    const weekday = new Date(daysAgo(day) + "T00:00:00").getDay();
    const season = weekday === 0 || weekday === 6 ? 0.82 : 1.05;
    for (const platform of platforms) {
      const [baseImp, baseCtr, baseCpc, baseCvr, aov] = PROFILES[platform];
      for (let vi = 0; vi < variants.length; vi++) {
        // Variant B slightly outperforms A to give the optimizer something to find.
        const variantLift = 1 + vi * 0.18;
        const noise = 0.75 + rand() * 0.5;
        const impressions = Math.round((baseImp * scale * trend * season * noise) / variants.length);
        const clicks = Math.round(impressions * baseCtr * variantLift * (0.85 + rand() * 0.3));
        const spend = +(clicks * baseCpc * (0.9 + rand() * 0.2)).toFixed(2);
        const conversions = Math.round(clicks * baseCvr * variantLift * (0.7 + rand() * 0.6));
        const revenue = +(conversions * aov * (0.85 + rand() * 0.3)).toFixed(2);
        rows.push({
          date: daysAgo(day),
          campaignId,
          platform,
          variantId: variants[vi].id,
          impressions,
          clicks,
          spend,
          conversions,
          revenue,
        });
      }
    }
  }
  return rows;
}

export function seedData(): { campaigns: Campaign[]; metrics: DailyMetric[] } {
  const rand = mulberry32(20260712);

  const launchVariants: AdVariant[] = [
    {
      id: "seed-launch-a",
      name: "Variant A — feature-led",
      status: "active",
      creative: {
        headline: "Meet the toolkit your ads deserve",
        primaryText:
          "Plan, launch, and optimize campaigns on every major platform without juggling five dashboards.",
        description: "One workspace for every ad channel.",
        cta: "Learn More",
        landingUrl: "https://example.com/launch",
      },
    },
    {
      id: "seed-launch-b",
      name: "Variant B — outcome-led",
      status: "active",
      creative: {
        headline: "Cut wasted ad spend by a third",
        primaryText:
          "AdPilot finds the platforms and creatives that actually convert, then tells you where to move budget.",
        description: "Smarter budgets, better returns.",
        cta: "Sign Up",
        landingUrl: "https://example.com/launch",
      },
    },
  ];

  const retargetVariants: AdVariant[] = [
    {
      id: "seed-retarget-a",
      name: "Variant A — social proof",
      status: "active",
      creative: {
        headline: "Join 4,000+ marketing teams",
        primaryText: "Teams that switched cut reporting time in half. Pick up where you left off.",
        description: "Your trial is waiting.",
        cta: "Sign Up",
        landingUrl: "https://example.com/pricing",
      },
    },
  ];

  const campaigns: Campaign[] = [
    {
      id: "seed-campaign-launch",
      name: "Spring Launch — AdPilot",
      objective: "conversions",
      platforms: ["meta", "google", "linkedin", "tiktok"],
      audience: {
        locations: "United States, Canada, United Kingdom",
        ageMin: 25,
        ageMax: 54,
        interests: "digital marketing, SaaS, advertising",
      },
      budget: { dailyAmount: 450, currency: "USD" },
      status: "active",
      createdAt: daysAgo(30),
      variants: launchVariants,
    },
    {
      id: "seed-campaign-retarget",
      name: "Trial Retargeting",
      objective: "leads",
      platforms: ["meta", "x"],
      audience: {
        locations: "United States",
        ageMin: 22,
        ageMax: 65,
        interests: "visited pricing page in last 30 days",
      },
      budget: { dailyAmount: 120, currency: "USD" },
      status: "active",
      createdAt: daysAgo(21),
      variants: retargetVariants,
    },
  ];

  const metrics = [
    ...genMetrics(rand, "seed-campaign-launch", campaigns[0].platforms, launchVariants, 30, 1),
    ...genMetrics(rand, "seed-campaign-retarget", campaigns[1].platforms, retargetVariants, 21, 0.35),
  ];

  return { campaigns, metrics };
}
