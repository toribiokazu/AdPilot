export type PlatformId = "meta" | "google" | "linkedin" | "tiktok" | "x";

export type Objective = "awareness" | "traffic" | "leads" | "conversions";

export type CampaignStatus = "draft" | "active" | "paused";

export interface AdCreative {
  headline: string;
  primaryText: string;
  description: string;
  cta: string;
  landingUrl: string;
}

export type VariantStatus = "active" | "paused";

export interface AdVariant {
  id: string;
  name: string;
  creative: AdCreative;
  status: VariantStatus;
}

export interface Audience {
  locations: string;
  ageMin: number;
  ageMax: number;
  interests: string;
}

export interface Budget {
  dailyAmount: number;
  currency: string;
}

export interface Campaign {
  id: string;
  name: string;
  objective: Objective;
  platforms: PlatformId[];
  audience: Audience;
  budget: Budget;
  status: CampaignStatus;
  createdAt: string;
  variants: AdVariant[];
}

/** One day of delivery data for one campaign on one platform. */
export interface DailyMetric {
  date: string; // YYYY-MM-DD
  campaignId: string;
  platform: PlatformId;
  variantId: string;
  impressions: number;
  clicks: number;
  spend: number;
  conversions: number;
  revenue: number;
}

export interface MetricTotals {
  impressions: number;
  clicks: number;
  spend: number;
  conversions: number;
  revenue: number;
}

export const OBJECTIVES: { id: Objective; label: string; hint: string }[] = [
  { id: "awareness", label: "Brand awareness", hint: "Maximize reach and impressions" },
  { id: "traffic", label: "Traffic", hint: "Drive clicks to your site" },
  { id: "leads", label: "Lead generation", hint: "Collect sign-ups and inquiries" },
  { id: "conversions", label: "Conversions", hint: "Optimize for purchases or key actions" },
];
