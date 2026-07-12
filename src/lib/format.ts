export function formatNumber(n: number): string {
  if (Math.abs(n) >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (Math.abs(n) >= 10_000) return (n / 1_000).toFixed(1) + "k";
  return Math.round(n).toLocaleString("en-US");
}

export function formatCurrency(n: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: n >= 100 ? 0 : 2,
  }).format(n);
}

export function formatPercent(fraction: number, digits = 2): string {
  return (fraction * 100).toFixed(digits) + "%";
}

export function formatRatio(n: number): string {
  return n.toFixed(2) + "x";
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
