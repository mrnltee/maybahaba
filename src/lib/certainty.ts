import { getReportFreshness } from "./freshness";
import type { FloodReport } from "./types";

/**
 * How sure the app can be about the CURRENT condition at a place.
 *
 *   current  a report fresh enough to show at full strength
 *   aging    a report past three hours: the water may have risen or gone
 *   expired  a report past the window; it no longer describes today
 *   none     nothing usable: nobody reported, or the report was denied
 *
 * Anything but "current" is drawn with the hatched fill, the standard
 * chart convention for "no data". Hatching is never the only signal:
 * every hatched element also carries words.
 */
export type Certainty = "current" | "aging" | "expired" | "none";

export function getCertainty(report: FloodReport | null, now: Date = new Date()): Certainty {
  if (!report || report.status === "DENIED") return "none";
  const { level } = getReportFreshness(report, now);
  if (level === "EXPIRED") return "expired";
  if (level === "STALE") return "aging";
  return "current";
}
