import type { Certainty } from "@/lib/certainty";
import { STATUS_COPY } from "@/lib/status";
import type { MayBahaStatus } from "@/lib/types";
import { CircleHelp, CircleSlash, Droplets, History, ShieldCheck, TriangleAlert } from "lucide-react";

const TONE_STYLES: Record<
  "neutral" | "safe" | "warning" | "danger",
  { bg: string; text: string }
> = {
  neutral: { bg: "bg-(--color-neutral-status-bg)", text: "text-(--color-neutral-status)" },
  safe: { bg: "bg-(--color-safe-bg)", text: "text-(--color-safe)" },
  warning: { bg: "bg-(--color-warn-bg)", text: "text-(--color-warn)" },
  danger: { bg: "bg-(--color-danger-bg)", text: "text-(--color-danger)" },
};

/** One fixed icon per status, rendered directly (not picked at render time). */
function StatusIcon({ status }: { status: MayBahaStatus }) {
  const cls = "h-5 w-5";
  switch (status) {
    case "NO_RECENT_REPORT":
      return <CircleHelp className={cls} />;
    case "UNKNOWN_STALE":
      return <History className={cls} />;
    case "NO_FLOOD_REPORTED":
      return <ShieldCheck className={cls} />;
    case "ROAD_IMPASSABLE":
      return <CircleSlash className={cls} />;
    case "SEVERE_FLOODING":
      return <TriangleAlert className={cls} />;
    default:
      return <Droplets className={cls} />;
  }
}

/**
 * The small coloured mark beside the answer.
 *
 * Colour lives only in this tile; the card around it stays neutral and the
 * words beside it stay ink. With no usable report the tile is hatched
 * instead of tinted, and its icon sits on a solid disc so it stays legible
 * over the lines. Decorative: the heading next to it says the same thing.
 */
export function StatusTile({
  status,
  certainty = "current",
  className = "",
}: {
  status: MayBahaStatus;
  certainty?: Certainty;
  className?: string;
}) {
  const tone = TONE_STYLES[STATUS_COPY[status].tone];
  const unknown = certainty === "none" || certainty === "expired";

  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
        unknown ? "mbb-hatch text-(--color-neutral-status)" : `${tone.bg} ${tone.text}`
      } ${className}`}
    >
      <span
        className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${
          unknown ? "bg-(--color-surface)" : ""
        }`}
      >
        <StatusIcon status={status} />
      </span>
    </span>
  );
}
