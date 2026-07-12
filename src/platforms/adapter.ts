import type { AdCreative, AdVariant, Campaign, PlatformId } from "@/lib/types";
import { PLATFORM_SPECS, type PlatformSpec } from "./specs";

export interface ValidationIssue {
  platform: PlatformId;
  field: keyof AdCreative | "general";
  severity: "error" | "warning";
  message: string;
}

export interface PublishResult {
  platform: PlatformId;
  ok: boolean;
  externalId?: string;
  message: string;
}

/**
 * One adapter per ad platform. `publish` is a stub in this build — wiring a
 * real platform means implementing it against that platform's API
 * (Marketing API for Meta, Google Ads API, LinkedIn Marketing API, etc.)
 * behind a small server that holds the OAuth tokens. The rest of the app
 * only ever talks to this interface.
 */
export interface PlatformAdapter {
  spec: PlatformSpec;
  validate(creative: AdCreative): ValidationIssue[];
  publish(campaign: Campaign, variant: AdVariant): Promise<PublishResult>;
}

function validateAgainstSpec(spec: PlatformSpec, creative: AdCreative): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const fields: { field: keyof AdCreative; value: string; label: string; max: number; rec?: number }[] = [
    { field: "headline", value: creative.headline, label: "Headline", ...spec.headline, rec: spec.headline.recommended },
    { field: "primaryText", value: creative.primaryText, label: "Primary text", ...spec.primaryText, rec: spec.primaryText.recommended },
    { field: "description", value: creative.description, label: "Description", ...spec.description, rec: spec.description.recommended },
  ];

  for (const f of fields) {
    if (f.value.trim().length === 0) {
      issues.push({
        platform: spec.id,
        field: f.field,
        severity: "error",
        message: `${f.label} is required on ${spec.label}.`,
      });
    } else if (f.value.length > f.max) {
      issues.push({
        platform: spec.id,
        field: f.field,
        severity: "error",
        message: `${f.label} is ${f.value.length}/${f.max} characters — ${spec.label} will reject it.`,
      });
    } else if (f.rec !== undefined && f.value.length > f.rec) {
      issues.push({
        platform: spec.id,
        field: f.field,
        severity: "warning",
        message: `${f.label} is ${f.value.length} characters; ${spec.label} truncates past ~${f.rec}.`,
      });
    }
  }

  if (!/^https?:\/\/\S+\.\S+/.test(creative.landingUrl)) {
    issues.push({
      platform: spec.id,
      field: "landingUrl",
      severity: "error",
      message: "Landing URL must be a valid http(s) URL.",
    });
  }

  if (spec.id === "tiktok" && /\p{Extended_Pictographic}/u.test(creative.primaryText)) {
    issues.push({
      platform: spec.id,
      field: "primaryText",
      severity: "error",
      message: "TikTok ad text may not contain emoji.",
    });
  }

  return issues;
}

function makeAdapter(id: PlatformId): PlatformAdapter {
  const spec = PLATFORM_SPECS[id];
  return {
    spec,
    validate: (creative) => validateAgainstSpec(spec, creative),
    publish: async (campaign, variant) => {
      // Simulated publish — replace with a real API call per platform.
      await new Promise((r) => setTimeout(r, 400));
      const issues = validateAgainstSpec(spec, variant.creative).filter((i) => i.severity === "error");
      if (issues.length > 0) {
        return { platform: id, ok: false, message: issues[0].message };
      }
      return {
        platform: id,
        ok: true,
        externalId: `${id}_${campaign.id.slice(0, 6)}_${variant.id.slice(0, 6)}`,
        message: `Queued on ${spec.label} (simulated).`,
      };
    },
  };
}

export const ADAPTERS: Record<PlatformId, PlatformAdapter> = {
  meta: makeAdapter("meta"),
  google: makeAdapter("google"),
  linkedin: makeAdapter("linkedin"),
  tiktok: makeAdapter("tiktok"),
  x: makeAdapter("x"),
};

export function validateForPlatforms(platforms: PlatformId[], creative: AdCreative): ValidationIssue[] {
  return platforms.flatMap((p) => ADAPTERS[p].validate(creative));
}
