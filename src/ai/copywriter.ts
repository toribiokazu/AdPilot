import type { AdCreative, Objective, PlatformId } from "@/lib/types";
import { PLATFORM_SPECS } from "@/platforms/specs";

export interface CopyBrief {
  product: string;
  audience: string;
  tone: "professional" | "friendly" | "bold";
  objective: Objective;
  platform: PlatformId;
  landingUrl: string;
}

export interface CopywriterProvider {
  name: string;
  generate(brief: CopyBrief, count: number): Promise<AdCreative[]>;
}

/**
 * Local template-based generator. Ships as the default so the app works
 * with zero configuration; swap in an LLM provider for production copy.
 */
const localProvider: CopywriterProvider = {
  name: "local-templates",
  async generate(brief, count) {
    const spec = PLATFORM_SPECS[brief.platform];
    const p = brief.product.trim() || "your product";
    const a = brief.audience.trim() || "your audience";

    const headlines: Record<CopyBrief["tone"], string[]> = {
      professional: [`${cap(p)}: built for ${a}`, `The smarter way to ${verbFor(brief.objective)}`, `${cap(p)} that delivers results`],
      friendly: [`Say hello to ${p}`, `${cap(a)} love ${p} — see why`, `Your shortcut to ${goalFor(brief.objective)}`],
      bold: [`Stop settling. Try ${p}`, `${cap(p)}. Zero compromises`, `The last ${p} you'll ever need`],
    };
    const bodies: Record<CopyBrief["tone"], string[]> = {
      professional: [
        `Designed for ${a}, ${p} streamlines the work that slows teams down. Start today and measure the difference.`,
        `Join the teams using ${p} to ${verbFor(brief.objective)} with less effort and clearer reporting.`,
      ],
      friendly: [
        `Made with ${a} in mind, ${p} takes the busywork off your plate so you can focus on what matters.`,
        `Thousands of ${a} already made the switch to ${p}. Come see what the fuss is about.`,
      ],
      bold: [
        `${cap(a)} don't have time to waste. ${cap(p)} gets you to ${goalFor(brief.objective)} — fast.`,
        `Forget the old way. ${cap(p)} is how ${a} ${verbFor(brief.objective)} now.`,
      ],
    };

    const cta = spec.ctas[0] === "Automated" ? "Learn More" : spec.ctas[0];
    const out: AdCreative[] = [];
    for (let i = 0; i < count; i++) {
      out.push(
        fitToSpec(brief.platform, {
          headline: pick(headlines[brief.tone], i),
          primaryText: pick(bodies[brief.tone], i),
          description: `${cap(goalFor(brief.objective))} with ${p}.`,
          cta,
          landingUrl: brief.landingUrl,
        }),
      );
    }
    return out;
  },
};

/**
 * Optional LLM-backed provider. Point VITE_AI_ENDPOINT at a small server
 * route that calls the Claude API (keep the API key server-side — never in
 * this client bundle) and returns [{ headline, primaryText, description }].
 */
function remoteProvider(endpoint: string): CopywriterProvider {
  return {
    name: "remote-llm",
    async generate(brief, count) {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...brief, count, spec: PLATFORM_SPECS[brief.platform] }),
      });
      if (!res.ok) throw new Error(`Copy service responded ${res.status}`);
      const drafts = (await res.json()) as Pick<AdCreative, "headline" | "primaryText" | "description">[];
      return drafts.slice(0, count).map((d) =>
        fitToSpec(brief.platform, {
          ...d,
          cta: PLATFORM_SPECS[brief.platform].ctas[0],
          landingUrl: brief.landingUrl,
        }),
      );
    },
  };
}

const endpoint = import.meta.env.VITE_AI_ENDPOINT as string | undefined;
export const copywriter: CopywriterProvider = endpoint ? remoteProvider(endpoint) : localProvider;

/** Trim each field to the platform's hard limit so drafts always validate. */
function fitToSpec(platform: PlatformId, creative: AdCreative): AdCreative {
  const spec = PLATFORM_SPECS[platform];
  const clamp = (s: string, max: number) => (s.length <= max ? s : s.slice(0, max - 1).trimEnd() + "…");
  return {
    ...creative,
    headline: clamp(creative.headline, spec.headline.max),
    primaryText: clamp(creative.primaryText, spec.primaryText.max),
    description: clamp(creative.description, spec.description.max),
  };
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function pick<T>(arr: T[], i: number): T {
  return arr[i % arr.length];
}
function verbFor(o: Objective): string {
  return { awareness: "get seen", traffic: "grow traffic", leads: "win leads", conversions: "convert" }[o];
}
function goalFor(o: Objective): string {
  return { awareness: "more reach", traffic: "more visits", leads: "more leads", conversions: "more sales" }[o];
}
