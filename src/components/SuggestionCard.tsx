import { Link } from "react-router-dom";
import type { Suggestion, SuggestionSeverity } from "@/optimize/rules";
import PlatformBadge from "./PlatformBadge";

const SEVERITY: Record<SuggestionSeverity, { label: string; icon: string; className: string }> = {
  critical: { label: "Critical", icon: "▲", className: "text-critical" },
  serious: { label: "Action", icon: "◆", className: "text-serious" },
  warning: { label: "Watch", icon: "●", className: "text-warning" },
  good: { label: "Win", icon: "✓", className: "text-good" },
};

export default function SuggestionCard({ suggestion, showCampaign = false }: { suggestion: Suggestion; showCampaign?: boolean }) {
  const sev = SEVERITY[suggestion.severity];
  return (
    <div className="rounded-xl border border-edge bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        {/* Status is icon + label, never color alone */}
        <span className={`text-xs font-semibold ${sev.className}`}>
          {sev.icon} {sev.label}
        </span>
        {suggestion.platform && <PlatformBadge id={suggestion.platform} />}
        {showCampaign && (
          <Link to={`/campaigns/${suggestion.campaignId}`} className="text-xs text-ink-3 hover:text-accent">
            {suggestion.campaignName}
          </Link>
        )}
      </div>
      <div className="mt-2 text-sm font-medium text-ink">{suggestion.title}</div>
      <div className="mt-1 text-sm text-ink-2">{suggestion.detail}</div>
    </div>
  );
}
