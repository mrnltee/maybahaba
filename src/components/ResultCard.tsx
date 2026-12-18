"use client";

import { ConfidenceBadge } from "@/components/ConfidenceBadge";
import { DemoDataBadge } from "@/components/DemoDataBadge";
import { StatusTile } from "@/components/StatusBadge";
import { DepthGauge } from "@/components/DepthGauge";
import { FollowUpFlow } from "@/components/FollowUpFlow";
import { AccuracyControls, CommunitySignals } from "@/components/ValidationControls";
import { ExternalMapLinks } from "@/components/ExternalMapLinks";
import { conciseLocationLabel, wasShortened } from "@/lib/formatLocation";
import { getCertainty } from "@/lib/certainty";
import { getPageableReports, shouldShowPager, wrapIndex } from "@/lib/nearbyPager";
import { deriveStatus } from "@/lib/status";
import { formatRadius } from "@/lib/config/freshness";
import { formatDistanceFrom } from "@/lib/geo";
import { getFloodDepthOption } from "@/lib/types";
import { formatPhTime, formatRelativeTime } from "@/lib/time";
import { STATUS_COPY } from "@/lib/status";
import type { FloodReport, NearbySearchResult } from "@/lib/types";
import { ChevronLeft, ChevronRight, Map as MapIcon, MapPinned } from "lucide-react";
import { useState } from "react";

/**
 * The single screen this product lives or dies on.
 *
 * Structured in four tiers, because the brief's success criterion is that
 * a motorist can answer "may baha ba?" in seconds (spec section 27/55):
 *
 *   1. ANSWER    status + depth + how long ago — readable at a glance
 *   2. CONTEXT   where, and how much to trust it
 *   3. ACT       view on map, hand off to a navigation app
 *   4. CONTRIBUTE  confirm the report for the next person
 *
 * Everything the previous version showed is still here; it is re-ranked,
 * not removed. Explanatory prose and the absolute timestamp moved below
 * the fold of attention (or into a tooltip) so they stop competing with
 * the answer itself.
 */
export function ResultCard({
  result,
  locationLabel,
  onViewOnMap,
  onReportUpdated,
  radiusMeters,
  distanceFromDevice = null,
  onReportHere,
}: {
  result: NearbySearchResult;
  locationLabel: string;
  onViewOnMap: () => void;
  onReportUpdated?: (report: FloodReport) => void;
  /** The radius this result actually covers — the copy used to hardcode 300m. */
  radiusMeters: number;
  /** Distance from the user, when they've shared their location. */
  distanceFromDevice?: number | null;
  /** Opens the report form pinned to this place; offered when nothing is reported. */
  onReportHere?: () => void;
}) {
  const { confidence, nearbyReports } = result;

  /**
   * Every current report in range, worst first. The card used to show
   * only the worst one plus a dead line of text saying how many others
   * existed — visible but unreachable. Now it pages.
   */
  const pageable = getPageableReports(nearbyReports, result.center);
  const showPager = shouldShowPager(pageable);

  const [index, setIndex] = useState(0);

  /**
   * Reset to the worst report when the search changes, without an
   * effect: store the list's identity alongside the index and compare
   * during render. A stale index after a new search would silently show
   * the wrong flood.
   */
  const listKey = pageable.map((p) => p.report.id).join("|");
  const [seenKey, setSeenKey] = useState(listKey);
  if (seenKey !== listKey) {
    setSeenKey(listKey);
    setIndex(0);
  }

  const safeIndex = wrapIndex(index, pageable.length);
  const current = pageable[safeIndex] ?? null;

  /**
   * The report the card is describing. Falls back to the server's
   * topReport when nothing is pageable — e.g. every nearby report is
   * stale, in which case the server's answer still explains why.
   */
  const topReport = current?.report ?? result.topReport;

  /**
   * Derived locally rather than taken from `result.status`, because that
   * describes the server's top report and the user may have paged past
   * it. Deriving keeps the badge, the headline and the prose describing
   * the same report the follow-up buttons will act on.
   */
  const status = current ? deriveStatus(current.report) : result.status;

  /** Distance to show while paging; null when there is nothing to page. */
  const pagedDistanceMeters = showPager ? (current?.distanceMeters ?? null) : null;
  const copy = STATUS_COPY[status];
  const depth = topReport ? getFloodDepthOption(topReport.floodDepth) : null;
  const otherReportsCount = Math.max(0, pageable.length - 1);

  // Prefer the report's own structured address fields; fall back to the
  // searched location's raw label when there is no report yet.
  const displayLabel = topReport
    ? conciseLocationLabel(topReport, topReport.locationName)
    : conciseLocationLabel({}, locationLabel);

  /**
   * How far to trust the report on screen. Drives the hatched fill on the
   * tile and gauge, and how loud the depth is allowed to be.
   */
  const certainty = getCertainty(topReport);

  /**
   * The depth gets hero treatment only when it describes conditions we
   * believe are CURRENT. "Baywang" set in 48px is a strong claim; making
   * it that loud on a five-hour-old report would lend old data the same
   * authority as fresh data, which is exactly the confusion spec section
   * 35 warns against. Old reports still show the depth, smaller, with
   * the gauge hatched and a line saying why.
   */
  const showsDepth = Boolean(depth && depth.code !== "WALANG_BAHA");
  const title = showsDepth ? depth!.label : copy.headline;
  const titleClass =
    showsDepth && certainty === "current"
      ? "text-3xl font-bold tracking-tight text-(--color-ink) sm:text-5xl"
      : showsDepth && certainty === "aging"
        ? "text-3xl font-bold tracking-tight text-(--color-ink)"
        : certainty === "expired"
          ? "text-2xl font-semibold tracking-tight text-(--color-ink-muted)"
          : "text-2xl font-bold tracking-tight text-(--color-ink) sm:text-3xl";

  /** "Hindi Madaanan" is both the status and the depth: say it once. */
  const showStatusLabel = title.toLowerCase() !== copy.headline.toLowerCase();

  return (
    <section
      aria-live="polite"
      className="w-full rounded-2xl border border-(--color-border) bg-(--color-surface) p-5 sm:p-8"
    >
      {/* ---- Where, so the answer below has a subject ---- */}
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-start gap-1.5 text-sm text-(--color-ink-muted)">
          <MapPinned className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span title={wasShortened(displayLabel, locationLabel) ? locationLabel : undefined}>
            {displayLabel}
            {/* While paging, the useful distance is how far this report is
                from the place they searched — that is what tells them
                whether it is on their route. With a single report, how far
                it is from the user is the more useful number. */}
            {pagedDistanceMeters !== null ? (
              <span className="text-(--color-ink-faint)">
                {" · "}
                {formatDistanceFrom(pagedDistanceMeters, "hinanap")}
              </span>
            ) : (
              distanceFromDevice !== null && (
                <span className="text-(--color-ink-faint)">
                  {" · "}
                  {formatDistanceFrom(distanceFromDevice, "iyo")}
                </span>
              )
            )}
          </span>
        </p>
        {topReport?.isDemoData && <DemoDataBadge />}
      </div>

      {/* ---- The answer: one mark, one heading ---- */}
      <div className="mt-5 flex items-center gap-3">
        <StatusTile status={status} certainty={certainty} />
        <h2 className={titleClass}>{title}</h2>
      </div>

      {topReport && (
        <p className="mt-3 text-sm text-(--color-ink)">
          {showStatusLabel && (
            <>
              <span className="font-semibold">{copy.headline}</span>
              {" · "}
            </>
          )}
          Reported {formatRelativeTime(topReport.reportedAt)}
          {/* Absolute time as real text for assistive tech — a title
              attribute is not reliably announced and is unreachable by
              keyboard. Visually hidden to keep the glance-read clean. */}
          <span className="sr-only"> ({formatPhTime(topReport.reportedAt)})</span>
          {topReport.lastConfirmedAt && (
            <span className="text-(--color-ink-muted)">
              {" · kumpirmado "}
              {formatRelativeTime(topReport.lastConfirmedAt)}
            </span>
          )}
        </p>
      )}

      <DepthGauge
        code={topReport ? topReport.floodDepth : null}
        certainty={certainty}
        className="mt-4"
      />

      {certainty === "aging" && (
        <p className="mt-3 flex items-start gap-2 text-sm text-(--color-ink-muted)">
          <span className="mbb-hatch mt-0.5 h-4 w-4 shrink-0 rounded-sm" aria-hidden="true" />
          Mahigit 3 oras na ang report na ito. Maaaring nagbago na ang kondisyon.
        </p>
      )}

      {/* ---- How much to trust it, on one line ---- */}
      {(confidence.level !== "NONE" || otherReportsCount > 0) && (
        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <ConfidenceBadge confidence={confidence} />
          {/* No leading separator: at phone widths this wraps to its own
              line, and a stranded "·" reads as a typo. The flex gap does
              the separating instead. */}
          {otherReportsCount > 0 && (
            <span className="text-(--color-ink-faint)">
              {otherReportsCount} pang report sa loob ng {formatRadius(radiusMeters)}
            </span>
          )}
        </div>
      )}

      {topReport && (
        <div className="mt-1">
          <CommunitySignals report={topReport} />
        </div>
      )}

      {showPager && (
        <nav
          aria-label="Iba pang report sa lugar na ito"
          className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-(--color-border) bg-(--color-paper) p-1.5"
        >
          <button
            type="button"
            onClick={() => setIndex(wrapIndex(safeIndex - 1, pageable.length))}
            className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold text-(--color-ink) hover:bg-(--color-surface)"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Nauna
          </button>

          {/*
            aria-live so a screen reader hears the position change. The
            surrounding section is already aria-live="polite", but this
            counter is the only thing that tells a non-visual user the tap
            did anything at all.
          */}
          <p aria-live="polite" className="text-sm text-(--color-ink-muted)">
            Report {safeIndex + 1} sa {pageable.length}
            <span className="sr-only">
              {" "}
              — {getFloodDepthOption(topReport!.floodDepth).label}
            </span>
          </p>

          <button
            type="button"
            onClick={() => setIndex(wrapIndex(safeIndex + 1, pageable.length))}
            className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold text-(--color-ink) hover:bg-(--color-surface)"
          >
            Susunod
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>
      )}

      {/* ---- The explanation: plain text, no rule beside it ---- */}
      <div className="mt-4 space-y-1 text-sm text-(--color-ink-muted)">
        {depth && <p>{depth.description}</p>}
        <p>{copy.sub}</p>
      </div>

      {/* ---- Act on it ---- */}
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onViewOnMap}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-(--color-brand) bg-(--color-surface) px-5 py-2.5 text-sm font-semibold text-(--color-brand) transition-colors hover:bg-(--color-paper)"
        >
          <MapIcon className="h-4 w-4" aria-hidden="true" />
          View on Map
        </button>
        {/* With nothing reported, the most useful next step is to be the
            first report, here, without searching the place again. */}
        {!topReport && onReportHere && (
          <button
            type="button"
            onClick={onReportHere}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-(--color-brand) px-5 py-2.5 text-sm font-semibold text-(--color-brand-ink) transition-colors hover:bg-(--color-brand-hover)"
          >
            Mag-report dito
          </button>
        )}
      </div>
      {topReport && (
        <div className="mt-4">
          <p className="mb-2 text-sm text-(--color-ink-muted)">
            Buksan sa ibang app
          </p>
          <ExternalMapLinks
            latitude={topReport.latitude}
            longitude={topReport.longitude}
            label={topReport.locationName}
            inline
          />
        </div>
      )}

      {/* ---- Contribute, clearly separated from reading ---- */}
      {topReport && (
        <div className="mt-6 border-t border-(--color-border) pt-5">
          <h3 className="mb-3 text-base font-semibold text-(--color-ink)">Tulungan ang susunod</h3>
          <FollowUpFlow report={topReport} onUpdated={onReportUpdated} />
          {/* Accuracy stays a separate question: "this report is wrong"
              and "conditions have changed" are different claims, and only
              the former should flag a report for moderation. */}
          <div className="mt-4">
            <AccuracyControls report={topReport} onVoted={onReportUpdated} />
          </div>
        </div>
      )}
    </section>
  );
}
