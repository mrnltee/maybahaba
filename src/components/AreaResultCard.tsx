"use client";

import { DemoDataBadge } from "@/components/DemoDataBadge";
import { DepthGauge } from "@/components/DepthGauge";
import { DepthIcon } from "@/components/DepthIcon";
import { StatusTile } from "@/components/StatusBadge";
import { getCertainty } from "@/lib/certainty";
import { DEPTH_MAP_COLOR } from "@/lib/mapColors";
import { conciseLocationLabel } from "@/lib/formatLocation";
import { distanceMeters, formatDistance } from "@/lib/geo";
import { formatRelativeTime } from "@/lib/time";
import { getFloodDepthOption, type AreaSearchResult, type FloodReport } from "@/lib/types";
import { Map as MapIcon, MapPinned } from "lucide-react";

/**
 * The answer for a whole city, barangay, or province.
 *
 * Deliberately NOT the single-answer card. "Quezon City" has no one
 * condition, and headlining the worst report would read as a claim about
 * the entire city — the same fabricated-certainty problem the point
 * search avoids, just at a larger scale. So this states counts, then
 * lists what was actually reported and where.
 *
 * Sorted worst-first: someone scanning a city wants the roads to avoid at
 * the top, not the most recent trivial puddle.
 */
export function AreaResultCard({
  result,
  locationLabel,
  deviceLocation = null,
  onViewOnMap,
  onSelectReport,
}: {
  result: AreaSearchResult;
  locationLabel: string;
  deviceLocation?: { latitude: number; longitude: number } | null;
  onViewOnMap: () => void;
  onSelectReport?: (report: FloodReport) => void;
}) {
  const { totalReports, impassableCount, severeCount, reports } = result;
  const anyDemo = reports.some((r) => r.isDemoData);

  /**
   * One run per depth colour, in list order (worst first), so the bar
   * reads left to right like the list below it. Old reports keep their
   * colour but hatched over, the same as the gauge on the point card.
   */
  const segments: { key: string; colour: string; faded: boolean; count: number }[] = [];
  for (const r of reports) {
    const colour = DEPTH_MAP_COLOR[r.floodDepth];
    const faded = getCertainty(r) !== "current";
    const last = segments[segments.length - 1];
    if (last && last.colour === colour && last.faded === faded) last.count += 1;
    else segments.push({ key: r.id, colour, faded, count: 1 });
  }

  return (
    <section
      aria-live="polite"
      className="w-full rounded-2xl border border-(--color-border) bg-(--color-surface) p-5 sm:p-8"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-start gap-1.5 text-sm text-(--color-ink-muted)">
          <MapPinned className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{locationLabel}</span>
        </p>
        {/* Once for the card, not on every row: the rows are all demo or none. */}
        {anyDemo && <DemoDataBadge />}
      </div>

      {totalReports === 0 ? (
        <>
          <div className="mt-5 flex items-center gap-3">
            <StatusTile status="NO_RECENT_REPORT" certainty="none" />
            <h2 className="text-2xl font-bold tracking-tight text-(--color-ink) sm:text-3xl">
              Walang recent na report
            </h2>
          </div>
          <DepthGauge code={null} certainty="none" className="mt-4" />
          <p className="mt-4 text-sm text-(--color-ink-muted)">
            Walang recent na report ng baha sa buong lugar na ito. Hindi ito nangangahulugan na
            walang baha — wala pa lang nag-uulat.
          </p>
        </>
      ) : (
        <>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-(--color-ink) sm:text-4xl">
            {totalReports} {totalReports === 1 ? "report" : "reports"}
          </h2>
          {/*
            A breakdown rather than a verdict. "3 hindi madaanan" is a fact
            about specific roads; "May Baha" would be a claim about the
            whole city.
          */}
          <p className="mt-1 text-sm text-(--color-ink-muted)">
            {impassableCount > 0 && (
              <span className="font-medium text-(--color-danger)">
                {impassableCount} hindi madaanan
              </span>
            )}
            {impassableCount > 0 && severeCount > impassableCount && " · "}
            {severeCount > impassableCount && `${severeCount - impassableCount} tuhod pataas`}
            {impassableCount === 0 && severeCount === 0 && "Walang malalim na baha na naiulat."}
          </p>

          {/* The mix at a glance. Decorative: the line above and the list
              below say the same in words. */}
          <div className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {segments.map((seg) => (
              <span
                key={seg.key}
                className={seg.faded ? "mbb-hatch-over" : undefined}
                style={{ flexGrow: seg.count, backgroundColor: seg.colour }}
              />
            ))}
          </div>

          <ul className="mt-4 divide-y divide-(--color-border)">
            {reports.map((r) => {
              const depth = getFloodDepthOption(r.floodDepth);
              const old = getCertainty(r) !== "current";
              const dist = deviceLocation
                ? distanceMeters(deviceLocation.latitude, deviceLocation.longitude, r.latitude, r.longitude)
                : null;
              const row = (
                <>
                  <DepthIcon code={r.floodDepth} className="h-8 w-8 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-base font-semibold text-(--color-ink)">{depth.label}</span>
                      <span className="text-sm text-(--color-ink-faint)">
                        {formatRelativeTime(r.reportedAt)}
                        {dist !== null && ` · ${formatDistance(dist)}`}
                      </span>
                    </span>
                    {/*
                      Street alone, not "Street, City": inside a city-wide
                      list the city is a given, and repeating it truncated
                      the part that actually identifies the road.
                    */}
                    <span className="block truncate text-sm text-(--color-ink-muted)">
                      {r.street ?? r.barangay ?? conciseLocationLabel(r, r.locationName)}
                    </span>
                  </span>
                  {old && (
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-(--color-ink-muted)">
                      <span className="mbb-hatch h-4 w-4 rounded-sm" aria-hidden="true" />
                      Luma na
                    </span>
                  )}
                </>
              );

              return (
                <li key={r.id}>
                  {onSelectReport ? (
                    <button
                      type="button"
                      onClick={() => onSelectReport(r)}
                      className="flex min-h-14 w-full items-center gap-3 py-3 text-left hover:bg-(--color-paper)"
                    >
                      {row}
                    </button>
                  ) : (
                    <div className="flex min-h-14 items-center gap-3 py-3">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      <button
        type="button"
        onClick={onViewOnMap}
        className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-(--color-brand) bg-(--color-surface) px-5 py-2.5 text-sm font-semibold text-(--color-brand) hover:bg-(--color-paper)"
      >
        <MapIcon className="h-4 w-4" aria-hidden="true" />
        Tingnan lahat sa mapa
      </button>
    </section>
  );
}
