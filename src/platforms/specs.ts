import type { PlatformId } from "@/lib/types";

export interface FieldSpec {
  /** Hard character limit enforced by the platform. */
  max: number;
  /** Recommended length before the platform truncates in most placements. */
  recommended?: number;
}

export interface PlatformSpec {
  id: PlatformId;
  label: string;
  /** Categorical chart slot color (light, dark) — fixed per platform, never reassigned. */
  color: { light: string; dark: string };
  headline: FieldSpec;
  primaryText: FieldSpec;
  description: FieldSpec;
  ctas: string[];
  imageRatios: string[];
  notes: string;
}

/**
 * Creative specs per platform. Character limits follow each platform's
 * published ad specs (Meta single image, Google responsive search ads,
 * LinkedIn single image, TikTok in-feed, X promoted posts).
 */
export const PLATFORM_SPECS: Record<PlatformId, PlatformSpec> = {
  meta: {
    id: "meta",
    label: "Meta",
    color: { light: "#2a78d6", dark: "#3987e5" },
    headline: { max: 255, recommended: 27 },
    primaryText: { max: 3000, recommended: 125 },
    description: { max: 255, recommended: 27 },
    ctas: ["Learn More", "Shop Now", "Sign Up", "Get Offer", "Contact Us"],
    imageRatios: ["1:1", "4:5", "9:16"],
    notes: "Text past the recommended length is truncated in most feed placements.",
  },
  google: {
    id: "google",
    label: "Google Ads",
    color: { light: "#1baf7a", dark: "#199e70" },
    headline: { max: 30 },
    primaryText: { max: 90 },
    description: { max: 90 },
    ctas: ["Automated"],
    imageRatios: ["1.91:1", "1:1"],
    notes:
      "Responsive search ads take up to 15 headlines (30 chars) and 4 descriptions (90 chars); primary text maps to a description line.",
  },
  linkedin: {
    id: "linkedin",
    label: "LinkedIn",
    color: { light: "#eda100", dark: "#c98500" },
    headline: { max: 200, recommended: 70 },
    primaryText: { max: 600, recommended: 150 },
    description: { max: 300, recommended: 100 },
    ctas: ["Learn More", "Register", "Download", "Request Demo", "Sign Up"],
    imageRatios: ["1.91:1", "1:1"],
    notes: "Intro text over ~150 characters is truncated with a 'see more' link.",
  },
  tiktok: {
    id: "tiktok",
    label: "TikTok",
    color: { light: "#008300", dark: "#008300" },
    headline: { max: 100, recommended: 40 },
    primaryText: { max: 100 },
    description: { max: 100 },
    ctas: ["Learn More", "Shop Now", "Sign Up", "Download"],
    imageRatios: ["9:16"],
    notes: "Ad text is a single caption of 1–100 characters; emojis are not allowed.",
  },
  x: {
    id: "x",
    label: "X",
    color: { light: "#4a3aa7", dark: "#9085e9" },
    headline: { max: 70 },
    primaryText: { max: 280 },
    description: { max: 70 },
    ctas: ["Visit Site", "Shop", "Sign Up"],
    imageRatios: ["16:9", "1:1"],
    notes: "Post copy over 280 characters is rejected; website cards add a 70-char headline.",
  },
};

/** Fixed platform order — also the categorical color order used by every chart. */
export const PLATFORM_ORDER: PlatformId[] = ["meta", "google", "linkedin", "tiktok", "x"];
