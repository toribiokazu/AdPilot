import type { PlatformId } from "@/lib/types";
import { PLATFORM_SPECS } from "@/platforms/specs";

export function platformColor(id: PlatformId): string {
  const dark = document.documentElement.classList.contains("dark");
  const c = PLATFORM_SPECS[id].color;
  return dark ? c.dark : c.light;
}

/** CSS variable slot for a platform — stays correct when the theme flips. */
export function platformVar(id: PlatformId): string {
  const slot = { meta: 1, google: 2, linkedin: 3, tiktok: 4, x: 5 }[id];
  return `var(--series-${slot})`;
}

export default function PlatformBadge({ id }: { id: PlatformId }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-surface px-2 py-0.5 text-xs font-medium text-ink-2">
      <span className="h-2 w-2 rounded-full" style={{ background: platformVar(id) }} />
      {PLATFORM_SPECS[id].label}
    </span>
  );
}
