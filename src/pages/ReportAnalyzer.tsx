import { useMemo, useRef, useState } from "react";
import TimeSeriesChart from "@/components/TimeSeriesChart";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/format";
import { ctr, roas } from "@/lib/metrics";
import type { PlatformId } from "@/lib/types";
import { analyzeReport, type ReportAnalysis, type Verdict } from "@/reports/analyze";
import { parseReport, type ParsedReport } from "@/reports/parse";
import { sampleReportCsv } from "@/reports/sample";
import { PLATFORM_ORDER, PLATFORM_SPECS } from "@/platforms/specs";

const VERDICT_STYLE: Record<Verdict, { label: string; icon: string; className: string }> = {
  succeeded: { label: "Succeeded", icon: "✓", className: "text-good" },
  mixed: { label: "Mixed result", icon: "◆", className: "text-warning" },
  failed: { label: "Fell short", icon: "▲", className: "text-critical" },
};

const KPI_STATUS: Record<string, string> = {
  good: "text-good",
  warning: "text-warning",
  critical: "text-critical",
  neutral: "text-ink-3",
};

export default function ReportAnalyzer() {
  const [report, setReport] = useState<ParsedReport | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [platformOverride, setPlatformOverride] = useState<PlatformId | "auto">("auto");
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const analysis: ReportAnalysis | null = useMemo(
    () => (report ? analyzeReport(report, platformOverride === "auto" ? null : platformOverride) : null),
    [report, platformOverride],
  );

  function ingest(text: string, name: string) {
    try {
      setReport(parseReport(text));
      setFileName(name);
      setError(null);
      setPlatformOverride("auto");
    } catch (e) {
      setReport(null);
      setFileName(null);
      setError(e instanceof Error ? e.message : "Couldn't read that file.");
    }
  }

  async function onFiles(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    ingest(await file.text(), file.name);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Analyze a report</h1>
          <p className="mt-1 text-sm text-ink-2">
            Upload a CSV export from Meta Ads Manager, Google Ads, LinkedIn, TikTok, or X — get a verdict on why it
            performed the way it did and what to change.
          </p>
        </div>
        {analysis && (
          <button
            onClick={() => window.print()}
            className="rounded-lg border border-edge px-4 py-2 text-sm text-ink-2 hover:bg-ink/5 print:hidden"
          >
            Print / save as PDF
          </button>
        )}
      </div>

      {/* Upload zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void onFiles(e.dataTransfer.files);
        }}
        className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors print:hidden ${
          dragOver ? "border-accent bg-accent/5" : "border-edge bg-surface"
        }`}
      >
        <div className="text-sm text-ink-2">
          Drag a <span className="font-medium text-ink">.csv</span> export here, or{" "}
          <button className="font-medium text-accent hover:underline" onClick={() => fileInput.current?.click()}>
            browse files
          </button>
          {" · "}
          <button
            className="font-medium text-accent hover:underline"
            onClick={() => ingest(sampleReportCsv(), "sample-meta-report.csv")}
          >
            load a sample report
          </button>
        </div>
        <div className="mt-1 text-xs text-ink-3">
          In Excel/Sheets, use “Save as CSV” first. Columns like Impressions, Clicks, and Amount spent/Cost are
          detected automatically.
        </div>
        <input
          ref={fileInput}
          type="file"
          accept=".csv,.tsv,text/csv,text/tab-separated-values"
          className="hidden"
          onChange={(e) => void onFiles(e.target.files)}
        />
      </div>

      {error && (
        <div className="rounded-xl border border-edge bg-surface p-4 text-sm text-critical">▲ {error}</div>
      )}

      {report && analysis && (
        <>
          {/* Source summary + platform override */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-2 print:hidden">
            <span className="rounded-full border border-edge bg-surface px-2 py-0.5">
              {fileName} · {report.rows.length} rows
            </span>
            {Object.entries(report.columns).map(([field, header]) => (
              <span key={field} className="rounded-full border border-edge bg-surface px-2 py-0.5">
                {field} ← “{header}”
              </span>
            ))}
            <label className="ml-auto flex items-center gap-2">
              <span className="text-ink-3">Benchmarks</span>
              <select
                value={platformOverride}
                onChange={(e) => setPlatformOverride(e.target.value as PlatformId | "auto")}
                className="rounded-lg border border-edge bg-surface px-2 py-1 text-xs text-ink"
              >
                <option value="auto">
                  Auto{report.platform ? ` (${PLATFORM_SPECS[report.platform].label})` : " (generic)"}
                </option>
                {PLATFORM_ORDER.map((p) => (
                  <option key={p} value={p}>
                    {PLATFORM_SPECS[p].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {report.warnings.map((w, i) => (
            <div key={i} className="rounded-xl border border-edge bg-surface px-4 py-3 text-xs text-ink-2">
              ● {w}
            </div>
          ))}

          {/* Verdict banner */}
          <section className="rounded-xl border border-edge bg-surface p-6">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className={`text-lg font-semibold ${VERDICT_STYLE[analysis.verdict].className}`}>
                {VERDICT_STYLE[analysis.verdict].icon} {VERDICT_STYLE[analysis.verdict].label}
              </span>
              <span className="text-sm text-ink-3">
                Performance score <span className="font-semibold text-ink tabular">{analysis.score}</span>/100 vs{" "}
                {analysis.platform ? PLATFORM_SPECS[analysis.platform].label : "generic"} benchmarks
              </span>
            </div>
            <p className="mt-2 max-w-3xl text-sm text-ink-2">{analysis.headline}</p>
            {analysis.sampleNote && <p className="mt-2 max-w-3xl text-xs text-ink-3">● {analysis.sampleNote}</p>}
          </section>

          {/* KPIs vs benchmark */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {analysis.kpis.map((k) => (
              <div key={k.id} className="rounded-xl border border-edge bg-surface p-4">
                <div className="text-xs font-medium uppercase tracking-wide text-ink-3">{k.label}</div>
                <div className="mt-1 text-2xl font-semibold text-ink">{k.value}</div>
                {k.benchmark && (
                  <div className={`mt-1 text-xs font-medium ${KPI_STATUS[k.status]}`}>
                    {k.status === "good" ? "✓ above" : k.status === "critical" ? "▲ below" : k.status === "warning" ? "● near" : ""}{" "}
                    benchmark {k.benchmark}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Why it worked / what hurt */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section>
              <h2 className="mb-3 font-medium">Why it {analysis.verdict === "failed" ? "still had bright spots" : "worked"}</h2>
              <div className="flex flex-col gap-3">
                {analysis.drivers.map((f) => (
                  <div key={f.id} className="rounded-xl border border-edge bg-surface p-4">
                    <div className="text-sm font-medium text-good">✓ {f.title}</div>
                    <div className="mt-1 text-sm text-ink-2">{f.detail}</div>
                  </div>
                ))}
                {analysis.drivers.length === 0 && (
                  <div className="rounded-xl border border-edge bg-surface p-4 text-sm text-ink-3">
                    No metric ran meaningfully above benchmark in this report.
                  </div>
                )}
              </div>
            </section>
            <section>
              <h2 className="mb-3 font-medium">What hurt</h2>
              <div className="flex flex-col gap-3">
                {analysis.drags.map((f) => (
                  <div key={f.id} className="rounded-xl border border-edge bg-surface p-4">
                    <div className="text-sm font-medium text-critical">▲ {f.title}</div>
                    <div className="mt-1 text-sm text-ink-2">{f.detail}</div>
                  </div>
                ))}
                {analysis.drags.length === 0 && (
                  <div className="rounded-xl border border-edge bg-surface p-4 text-sm text-ink-3">
                    Nothing ran meaningfully below benchmark. Solid report.
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* CTR trend */}
          {analysis.ctrTrend && (
            <section className="rounded-xl border border-edge bg-surface p-5">
              <h2 className="mb-4 font-medium">Daily click-through rate</h2>
              <TimeSeriesChart
                series={[{ id: "ctr", label: "CTR", color: "var(--series-1)", points: analysis.ctrTrend }]}
                valueFormat={(n) => formatPercent(n, 1)}
                height={200}
              />
            </section>
          )}

          {/* Entity breakdown */}
          {analysis.entities && (
            <section className="overflow-x-auto rounded-xl border border-edge bg-surface">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-edge text-left text-xs uppercase tracking-wide text-ink-3">
                    <th className="px-4 py-3 font-medium">Line item</th>
                    <th className="px-4 py-3 text-right font-medium">Spend</th>
                    <th className="px-4 py-3 text-right font-medium">Share</th>
                    <th className="px-4 py-3 text-right font-medium">Impressions</th>
                    <th className="px-4 py-3 text-right font-medium">CTR</th>
                    <th className="px-4 py-3 text-right font-medium">ROAS</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.entities.map((e, i) => (
                    <tr key={e.name} className="border-b border-edge last:border-0">
                      <td className="px-4 py-3 font-medium text-ink">
                        {e.name}
                        {i === 0 && <span className="ml-2 text-xs font-semibold text-good">✓ best</span>}
                        {i === analysis.entities!.length - 1 && (
                          <span className="ml-2 text-xs font-semibold text-critical">▲ weakest</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular">{formatCurrency(e.totals.spend)}</td>
                      <td className="px-4 py-3 text-right tabular">{formatPercent(e.spendShare, 0)}</td>
                      <td className="px-4 py-3 text-right tabular">{formatNumber(e.totals.impressions)}</td>
                      <td className="px-4 py-3 text-right tabular">
                        {e.totals.impressions > 0 ? formatPercent(ctr(e.totals)) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right tabular">
                        {e.totals.spend > 0 && e.totals.revenue > 0 ? roas(e.totals).toFixed(2) + "x" : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Recommendations */}
          <section>
            <h2 className="mb-3 font-medium">What to improve next</h2>
            <ol className="flex flex-col gap-3">
              {analysis.recommendations.map((r, i) => (
                <li key={r.id} className="flex gap-3 rounded-xl border border-edge bg-surface p-4">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xs font-semibold text-accent">
                    {i + 1}
                  </span>
                  <div>
                    <div className="text-sm font-medium text-ink">{r.title}</div>
                    <div className="mt-1 text-sm text-ink-2">{r.detail}</div>
                  </div>
                </li>
              ))}
              {analysis.recommendations.length === 0 && (
                <li className="rounded-xl border border-edge bg-surface p-4 text-sm text-ink-3">
                  No specific changes to recommend from this data.
                </li>
              )}
            </ol>
          </section>
        </>
      )}
    </div>
  );
}
