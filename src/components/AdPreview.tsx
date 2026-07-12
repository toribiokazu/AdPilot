import type { AdCreative, PlatformId } from "@/lib/types";
import { PLATFORM_SPECS } from "@/platforms/specs";
import { platformVar } from "./PlatformBadge";

/**
 * Approximate feed-placement preview: shows the creative the way each
 * platform truncates it, so overlong copy is visible before launch.
 */
export default function AdPreview({ platform, creative }: { platform: PlatformId; creative: AdCreative }) {
  const spec = PLATFORM_SPECS[platform];
  const truncate = (s: string, at?: number) => (at !== undefined && s.length > at ? s.slice(0, at).trimEnd() + "…" : s);

  return (
    <div className="w-full max-w-xs shrink-0 overflow-hidden rounded-xl border border-edge bg-surface">
      <div className="flex items-center gap-2 border-b border-edge px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: platformVar(platform) }} />
        <span className="text-xs font-semibold text-ink-2">{spec.label} preview</span>
        <span className="ml-auto text-[10px] text-ink-3">{spec.imageRatios[0]}</span>
      </div>
      <div className="px-3 pt-3 text-sm text-ink-2">
        {truncate(creative.primaryText || "Primary text…", spec.primaryText.recommended ?? spec.primaryText.max)}
      </div>
      <div className="m-3 grid aspect-video place-items-center rounded-lg bg-ink/5 text-xs text-ink-3">
        Creative {spec.imageRatios[0]}
      </div>
      <div className="flex items-center gap-3 border-t border-edge px-3 py-2.5">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-ink">
            {truncate(creative.headline || "Headline…", spec.headline.recommended ?? spec.headline.max)}
          </div>
          <div className="truncate text-xs text-ink-3">
            {truncate(creative.description || "Description…", spec.description.recommended ?? spec.description.max)}
          </div>
        </div>
        <button className="ml-auto shrink-0 rounded-md border border-edge px-2.5 py-1.5 text-xs font-medium text-ink-2">
          {creative.cta || spec.ctas[0]}
        </button>
      </div>
    </div>
  );
}
