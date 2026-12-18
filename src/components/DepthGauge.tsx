import type { Certainty } from "@/lib/certainty";
import { DEPTH_MAP_COLOR } from "@/lib/mapColors";
import { FLOOD_DEPTH_OPTIONS, getFloodDepthOption, type FloodDepthCode } from "@/lib/types";

/** Every depth above "walang baha", shallowest first: one segment each. */
const STEPS = FLOOD_DEPTH_OPTIONS.filter((o) => o.severity > 0).sort(
  (a, b) => a.severity - b.severity
);

/**
 * Where this depth sits on the full scale, from gutter-deep to impassable.
 *
 * Three readings, deliberately different at a glance:
 *   - a reported depth fills segments up to its level, in its map colour
 *   - "walang baha" leaves every segment empty but solid: someone looked
 *   - no usable report hatches the whole track: nobody looked
 * An old report keeps its fill but hatched over, so it reads as a past
 * reading rather than the road right now.
 *
 * Hidden from assistive tech: the heading and the line under it already
 * say the depth and how old it is.
 */
export function DepthGauge({
  code,
  certainty,
  className = "",
}: {
  code: FloodDepthCode | null;
  certainty: Certainty;
  className?: string;
}) {
  const none = certainty === "none" || code === null;
  const severity = code ? getFloodDepthOption(code).severity : 0;
  const colour = code ? DEPTH_MAP_COLOR[code] : undefined;
  const faded = certainty === "aging" || certainty === "expired";

  return (
    <div className={className} aria-hidden="true">
      <div className="flex gap-1">
        {STEPS.map((step) => {
          const filled = !none && step.severity <= severity;
          return (
            <span
              key={step.code}
              className={`h-2.5 flex-1 rounded-full ${
                none
                  ? "mbb-hatch"
                  : filled
                    ? faded
                      ? "mbb-hatch-over"
                      : ""
                    : "bg-(--color-neutral-status-bg)"
              }`}
              style={filled ? { backgroundColor: colour } : undefined}
            />
          );
        })}
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-(--color-ink-faint)">
        <span>{none ? "Walang datos ng lalim" : STEPS[0].label}</span>
        {!none && <span>{STEPS[STEPS.length - 1].label}</span>}
      </div>
    </div>
  );
}
