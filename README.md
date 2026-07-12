# AdPilot

Create and optimize ad campaigns across **Meta, Google Ads, LinkedIn, TikTok, and X** from one workspace.

## What it does

- **Campaign builder** — a four-step wizard (basics → platforms → audience & budget → creative) that launches one campaign across any mix of platforms.
- **Per-platform creative validation** — each platform's real character limits, truncation points, CTA sets, and image ratios are encoded in `src/platforms/specs.ts`; the editor flags errors (will be rejected) and warnings (will be truncated) live, with feed-style previews per platform.
- **AI copywriter** — generates ad-copy drafts fitted to the selected platform's limits. Ships with a local template engine so it works with zero config; set `VITE_AI_ENDPOINT` to a server route that calls the Claude API to get real LLM copy (keep the API key server-side).
- **Optimization engine** — a rules-based analyzer (`src/optimize/rules.ts`) that reads per-platform and per-variant performance and emits ranked suggestions: budget reallocation toward the highest-ROAS platform, unprofitable-delivery alerts, CTR-floor / creative-fatigue flags, landing-page mismatch flags, and A/B-test verdicts.
- **Report analyzer** — upload a CSV export from Meta Ads Manager, Google Ads, LinkedIn, TikTok, or X (column names are auto-detected, preamble/total rows tolerated) and get a verdict report: a 0–100 performance score against per-platform benchmarks, why the campaign succeeded or failed (funnel-localized: creative vs cost vs landing page vs economics), best/worst line items, creative-fatigue detection from the daily trend, and a numbered list of improvements. Printable to PDF.
- **Dashboard** — spend/impressions/clicks time series per platform, spend comparison bars, KPI tiles with period-over-period deltas, and the top optimization suggestions. Light and dark theme.

The app ships with a deterministic demo dataset (two campaigns, 30 days of per-platform, per-variant metrics) persisted in `localStorage`, so every screen is populated on first run. "Reset demo data" in the sidebar restores it.

## Stack

Vite · React 18 · TypeScript (strict) · Tailwind CSS v4 · React Router. No backend required to run.

## Run it

```bash
bun install   # or npm install
bun dev       # or npm run dev
```

Build: `bun run build` → static output in `dist/`.

## Architecture

```
src/
├── lib/          types, metrics math (CTR/CPC/CPM/CPA/ROAS/CVR), store, demo seed
├── platforms/    per-platform ad specs + the PlatformAdapter interface (validate/publish)
├── optimize/     rules engine → ranked Suggestion[]
├── reports/      CSV report ingestion (header auto-mapping) + success/failure analysis
├── ai/           copywriter (local templates, pluggable LLM provider)
├── components/   layout, stat tiles, SVG charts, ad previews, suggestion cards
└── pages/        Dashboard, Campaigns, CampaignNew (wizard), CampaignDetail
```

The seam for going to production is `PlatformAdapter` in `src/platforms/adapter.ts`: `publish()` is currently simulated. Wiring a real platform means implementing it against that platform's marketing API (Meta Marketing API, Google Ads API, LinkedIn Marketing API, TikTok Business API, X Ads API) behind a small server that holds the OAuth tokens, and swapping the in-browser store for that server's persistence. Nothing else in the app needs to change.

## Roadmap

- [ ] Server + OAuth connections to real platform APIs (publish, metrics ingestion)
- [ ] Claude-powered copywriter endpoint (`VITE_AI_ENDPOINT`)
- [ ] Image/creative asset management per aspect ratio
- [ ] Automated budget reallocation (apply suggestions, not just surface them)
- [ ] Scheduled reports and alerting
