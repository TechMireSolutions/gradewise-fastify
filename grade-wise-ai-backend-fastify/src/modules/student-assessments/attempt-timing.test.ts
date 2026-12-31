import { describe, it, expect } from "vitest";

import {
  computeRemainingSeconds,
  SUBMISSION_GRACE_SECONDS,
  computeTotalDurationSeconds,
  resolveEffectiveStartTime,
  isAttemptExpired,
  resolveForcedEnd,
} from "./attempt-timing.js";

describe("student-attempts duration and deadline helpers", () => {
  describe("computeTotalDurationSeconds", () => {
    it("sums positive per-question durations", () => {
      expect(
        computeTotalDurationSeconds([
          { durationPerQuestion: 45 },
          { durationPerQuestion: 90 },
          { durationPerQuestion: 60 },
        ])
      ).toBe(195);
    });

    it("falls back to 60s for missing, zero, or invalid values", () => {
      expect(
        computeTotalDurationSeconds([
          { durationPerQuestion: null },
          { durationPerQuestion: 0 },
          { durationPerQuestion: -10 },
          { durationPerQuestion: 30 },
        ])
      ).toBe(210);
    });

    it("returns 0 for empty question list", () => {
      expect(computeTotalDurationSeconds([])).toBe(0);
    });
  });

  describe("resolveEffectiveStartTime", () => {
    it("returns the latest timestamp across attempt start and question creation", () => {
      const attemptStart = new Date("2026-12-30T10:00:00.000Z");
      const q1 = new Date("2026-12-30T10:01:00.000Z");
      const q2 = new Date("2026-12-30T10:02:30.000Z");

      const effective = resolveEffectiveStartTime(attemptStart, [
        { createdAt: q1 },
        { createdAt: q2 },
      ]);
      expect(effective.toISOString()).toBe(q2.toISOString());
    });

    it("falls back to attempt startedAt when questions have no createdAt", () => {
      const attemptStart = new Date("2026-12-30T10:00:00.000Z");
      const effective = resolveEffectiveStartTime(attemptStart, [
        { createdAt: null },
        {},
      ]);
      expect(effective.toISOString()).toBe(attemptStart.toISOString());
    });
  });

  describe("computeRemainingSeconds", () => {
    const start = new Date("2026-12-30T10:00:00.000Z");
    const at = (seconds: number) => new Date(start.getTime() + seconds * 1000);

    it("continues the original countdown instead of restarting it", () => {
      expect(computeRemainingSeconds(start, 600, start)).toBe(600);
      expect(computeRemainingSeconds(start, 600, at(400))).toBe(200);
    });

    it("never goes below zero or above the allotted time", () => {
      expect(computeRemainingSeconds(start, 600, at(601))).toBe(0);
      expect(computeRemainingSeconds(start, 600, at(-30))).toBe(600);
    });
  });

  describe("isAttemptExpired", () => {
    const start = new Date("2026-12-30T10:00:00.000Z");

    it("returns false while within allotted duration", () => {
      const now = new Date(start.getTime() + 500 * 1000);
      expect(isAttemptExpired(start, 600, now)).toBe(false);
    });

    it("returns false within the grace window after duration ends", () => {
      const now = new Date(start.getTime() + (600 + SUBMISSION_GRACE_SECONDS - 1) * 1000);
      expect(isAttemptExpired(start, 600, now)).toBe(false);
    });

    it("returns true after duration plus grace window", () => {
      const now = new Date(start.getTime() + (600 + SUBMISSION_GRACE_SECONDS + 1) * 1000);
      expect(isAttemptExpired(start, 600, now)).toBe(true);
    });

    it("returns false when totalDurationSeconds is zero or negative", () => {
      const wayLater = new Date(start.getTime() + 999_999 * 1000);
      expect(isAttemptExpired(start, 0, wayLater)).toBe(false);
      expect(isAttemptExpired(start, -60, wayLater)).toBe(false);
    });
  });
});

describe("closing time", () => {
  const at = (time: string) => new Date(`2027-01-04T${time}:00Z`);
  const ends = { closesAt: at("10:00"), endsAtClose: true };

  it("can only move later for someone who has started", () => {
    expect(resolveForcedEnd(at("10:00"), { ...ends, closesAt: at("10:30") })).toEqual(at("10:30"));
    expect(resolveForcedEnd(at("10:00"), { ...ends, closesAt: at("09:30") })).toEqual(at("10:00"));
    expect(resolveForcedEnd(at("10:00"), { ...ends, closesAt: null })).toBeNull();
    expect(resolveForcedEnd(at("10:00"), { ...ends, endsAtClose: false })).toBeNull();
    // Started before there was a closing time.
    expect(resolveForcedEnd(null, ends)).toBeNull();
  });

  it("caps the remaining time and rejects answers after the grace period", () => {
    expect(computeRemainingSeconds(at("09:50"), 3600, at("09:55"), at("10:00"))).toBe(300);
    expect(computeRemainingSeconds(at("09:50"), 120, at("09:51"), at("10:00"))).toBe(60);
    expect(isAttemptExpired(at("09:50"), 3600, at("10:01"), undefined, at("10:00"))).toBe(false);
    expect(isAttemptExpired(at("09:50"), 3600, at("10:03"), undefined, at("10:00"))).toBe(true);
  });
});
