import { parseCsv } from "@/lib/csv";
import type { PlatformId } from "@/lib/types";

export type ReportField =
  | "name"
  | "date"
  | "impressions"
  | "clicks"
  | "spend"
  | "conversions"
  | "revenue";

export interface ReportRow {
  name?: string;
  date?: string; // YYYY-MM-DD when parseable
  impressions?: number;
  clicks?: number;
  spend?: number;
  conversions?: number;
  revenue?: number;
}

export interface ParsedReport {
  platform: PlatformId | null;
  rows: ReportRow[];
  /** Which source column each field was read from — shown to the user. */
  columns: Partial<Record<ReportField, string>>;
  warnings: string[];
}

interface Matcher {
  field: ReportField;
  /** Returns true if a normalized header names this field. */
  test: (h: string) => boolean;
}

const not = (h: string, ...bad: string[]) => bad.every((b) => !h.includes(b));

/**
 * Header matchers for the CSV exports of Meta Ads Manager, Google Ads,
 * LinkedIn Campaign Manager, TikTok Ads Manager, and X Ads. Headers are
 * normalized (lowercased, parentheses stripped) before matching. Order
 * matters: first match wins per column, first column wins per field.
 */
const MATCHERS: Matcher[] = [
  { field: "date", test: (h) => ["date", "day", "week", "reporting starts", "time"].includes(h) },
  {
    field: "name",
    test: (h) =>
      ["campaign name", "campaign", "ad name", "ad set name", "adset name", "ad group name", "ad group", "creative name"].includes(h),
  },
  { field: "impressions", test: (h) => ["impressions", "impr", "impr.", "views"].includes(h) },
  {
    field: "clicks",
    test: (h) => ["clicks", "link clicks", "clicks all", "unique clicks"].includes(h) && not(h, "cost", "rate"),
  },
  {
    field: "spend",
    test: (h) =>
      (["cost", "spend", "spent"].includes(h) || h.includes("amount spent") || h.includes("total spent") || h.includes("total cost")) &&
      not(h, "per", "average", "avg"),
  },
  {
    field: "revenue",
    test: (h) =>
      (h.includes("conversion value") || h.includes("conv. value") || h.includes("conv value") || h === "revenue" || h.includes("purchase value") || h.includes("total value")) &&
      not(h, "per", "cost", "rate", "roas"),
  },
  {
    field: "conversions",
    test: (h) =>
      ["conversions", "results", "purchases", "leads", "conv.", "conv", "website purchases", "total conversions"].includes(h) &&
      not(h, "cost", "value", "rate"),
  },
];

function normalizeHeader(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ") // drop "(USD)", "(all)" …
    .replace(/\s+/g, " ")
    .trim();
}

function parseNumber(raw: string): number | undefined {
  const cleaned = raw.replace(/[^0-9.\-]/g, "");
  if (cleaned === "" || cleaned === "-" || cleaned === ".") return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
}

function parseDate(raw: string): string | undefined {
  const t = raw.trim();
  if (t === "") return undefined;
  // Already ISO-ish (Meta/LinkedIn/TikTok exports).
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return iso[0];
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
}

function mapHeaderRow(cells: string[]): Map<number, ReportField> {
  const map = new Map<number, ReportField>();
  const taken = new Set<ReportField>();
  cells.forEach((cell, idx) => {
    const h = normalizeHeader(cell);
    if (h === "") return;
    for (const m of MATCHERS) {
      if (!taken.has(m.field) && m.test(h)) {
        map.set(idx, m.field);
        taken.add(m.field);
        break;
      }
    }
  });
  return map;
}

function detectPlatform(headerCells: string[]): PlatformId | null {
  const joined = headerCells.map((h) => h.toLowerCase()).join(" | ");
  if (joined.includes("amount spent") || joined.includes("reporting starts") || joined.includes("ad set")) return "meta";
  if (joined.includes("impr.") || joined.includes("conv. value") || joined.includes("ad group")) return "google";
  if (joined.includes("total spent") || joined.includes("sponsored")) return "linkedin";
  if (joined.includes("video views") && joined.includes("cost")) return "tiktok";
  return null;
}

/**
 * Parse a raw ads-report export. Tolerates preamble title lines above the
 * header (Google Ads adds two) and summary/total rows at the bottom.
 */
export function parseReport(text: string): ParsedReport {
  const { rows } = parseCsv(text);
  if (rows.length < 2) throw new Error("That file has no data rows. Export the report as CSV and try again.");

  // Find the header: the first of the top rows that maps at least two metric columns.
  let headerIdx = -1;
  let headerMap = new Map<number, ReportField>();
  for (let i = 0; i < Math.min(rows.length - 1, 6); i++) {
    const map = mapHeaderRow(rows[i]);
    const metricCount = [...map.values()].filter((f) => f !== "name" && f !== "date").length;
    if (metricCount >= 2) {
      headerIdx = i;
      headerMap = map;
      break;
    }
  }
  if (headerIdx === -1) {
    throw new Error(
      "Couldn't recognize the columns. The report needs headers like Impressions, Clicks, and Spend/Cost (Meta, Google Ads, LinkedIn, TikTok, and X exports all work).",
    );
  }

  const headerCells = rows[headerIdx];
  const columns: Partial<Record<ReportField, string>> = {};
  for (const [idx, field] of headerMap) columns[field] = headerCells[idx].trim();

  const warnings: string[] = [];
  const out: ReportRow[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const cells = rows[i];
    const row: ReportRow = {};
    let hasMetric = false;
    for (const [idx, field] of headerMap) {
      const raw = cells[idx] ?? "";
      if (field === "name") {
        row.name = raw.trim() || undefined;
      } else if (field === "date") {
        row.date = parseDate(raw);
      } else {
        const n = parseNumber(raw);
        if (n !== undefined) {
          row[field] = n;
          hasMetric = true;
        }
      }
    }
    // Skip summary rows ("Total", "Grand total: Account") and empty lines.
    const label = (row.name ?? cells[0] ?? "").toLowerCase();
    if (label.startsWith("total") || label.startsWith("grand total") || label.startsWith("all campaigns")) continue;
    if (hasMetric) out.push(row);
  }

  if (out.length === 0) throw new Error("Found the header row but no usable data rows underneath it.");

  if (!columns.spend) warnings.push("No spend/cost column found — cost-side findings will be limited.");
  if (!columns.conversions && !columns.revenue)
    warnings.push("No conversions or conversion-value column found — the analysis will focus on delivery and click-through.");

  return { platform: detectPlatform(headerCells), rows: out, columns, warnings };
}
