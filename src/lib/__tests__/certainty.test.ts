import { describe, expect, it } from "vitest";
import { getCertainty } from "../certainty";
import { makeReport } from "./factories";

/**
 * Certainty drives the hatched "we don't know" fill. It must never call a
 * missing or old report "current": that is the same safety property as
 * deriveStatus (spec section 35), expressed visually.
 */
describe("getCertainty", () => {
  it("is 'none' when there is no report at all", () => {
    expect(getCertainty(null)).toBe("none");
  });

  it("is 'none' for a denied report, which the public never sees", () => {
    expect(getCertainty(makeReport({ status: "DENIED" }))).toBe("none");
  });

  it("is 'current' for a fresh report", () => {
    expect(getCertainty(makeReport({ minutesAgo: 5 }))).toBe("current");
  });

  it("is 'aging' once a report is past three hours old", () => {
    expect(getCertainty(makeReport({ minutesAgo: 200 }))).toBe("aging");
  });

  it("is 'expired' past the report window", () => {
    expect(getCertainty(makeReport({ minutesAgo: 60 * 24 }))).toBe("expired");
  });

  it("counts a recent confirmation, like freshness does", () => {
    expect(getCertainty(makeReport({ minutesAgo: 200, confirmedMinutesAgo: 10 }))).toBe("current");
  });
});
