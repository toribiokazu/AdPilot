/**
 * A Meta-Ads-Manager-style CSV used by the "Load sample report" button, so
 * the analyzer can be tried without exporting anything. Deterministic:
 * one strong retargeting campaign, one weak prospecting campaign whose
 * CTR decays over the period (creative fatigue).
 */
export function sampleReportCsv(): string {
  const lines = [
    "Reporting starts,Campaign name,Amount spent (USD),Impressions,Link clicks,Results,Purchases conversion value",
  ];
  const days = 14;
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i - 1);
    const date = d.toISOString().slice(0, 10);
    const t = days - 1 - i; // 0 … 13 as time advances

    // Prospecting: CTR decays ~35% across the window, ROAS ~0.9x.
    const pImp = 52000 + ((t * 997) % 6000);
    const pCtr = 0.0104 * (1 - 0.028 * t);
    const pClicks = Math.round(pImp * pCtr);
    const pSpend = +(pClicks * 0.98).toFixed(2);
    const pConv = Math.round(pClicks * 0.016);
    const pRev = +(pConv * 38).toFixed(2);
    lines.push(`${date},Prospecting — Broad,${pSpend},${pImp},${pClicks},${pConv},${pRev}`);

    // Retargeting: steady, CTR ~1.6%, ROAS ~3.4x.
    const rImp = 9500 + ((t * 613) % 1500);
    const rClicks = Math.round(rImp * 0.0162);
    const rSpend = +(rClicks * 0.71).toFixed(2);
    const rConv = Math.round(rClicks * 0.052);
    const rRev = +(rConv * 47).toFixed(2);
    lines.push(`${date},Retargeting — 30d visitors,${rSpend},${rImp},${rClicks},${rConv},${rRev}`);
  }
  return lines.join("\n");
}
