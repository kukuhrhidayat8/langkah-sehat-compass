import { describe, expect, it } from "vitest";

import {
  calculateBmi,
  calculateGoalProgress,
  getBmiCategory,
  getHealthyWeightRange,
  getWeightGoal,
  parseSavedTrackerState,
} from "@/lib/body-metrics";

describe("Indonesian adult BMI guidance", () => {
  it("calculates BMI from kilograms and centimeters", () => {
    expect(calculateBmi(64, 160)).toBe(25);
  });

  it("classifies BMI below 18.5 as underweight", () => {
    expect(getBmiCategory(18.49)).toBe("underweight");
  });

  it("starts the normal range at BMI 18.5", () => {
    expect(getBmiCategory(18.5)).toBe("normal");
  });

  it("keeps BMI below 23 in the normal category", () => {
    expect(getBmiCategory(22.9)).toBe("normal");
  });

  it("classifies BMI 23 through 24.9 as overweight", () => {
    expect(getBmiCategory(23)).toBe("overweight");
    expect(getBmiCategory(24.9)).toBe("overweight");
  });

  it("starts the obesity category at BMI 25", () => {
    expect(getBmiCategory(25)).toBe("obese");
  });

  it("calculates the healthy weight range from BMI 18.5 to 22.9", () => {
    expect(getHealthyWeightRange(170)).toEqual({ minKg: 53.5, maxKg: 66.2 });
  });

  it("sets weight-gain and weight-loss targets at the healthy range edge", () => {
    expect(getWeightGoal(160, "underweight")).toMatchObject({ direction: "gain", targetKg: 47.4 });
    expect(getWeightGoal(160, "obese")).toMatchObject({ direction: "lose", targetKg: 58.6 });
  });

  it("tracks progress toward a target and never reports more than 100 percent", () => {
    expect(calculateGoalProgress(80, 75, 70, "lose")).toEqual({ percent: 50, remainingKg: 5 });
    expect(calculateGoalProgress(80, 65, 70, "lose")).toEqual({ percent: 100, remainingKg: 0 });
  });

  it("does not calculate an adult classification for an invalid BMI", () => {
    expect(getBmiCategory(Number.NaN)).toBeNull();
    expect(getBmiCategory(0)).toBeNull();
  });
});

describe("device-saved tracking data", () => {
  it("loads valid saved measurements and sorts entries newest first", () => {
    const saved = parseSavedTrackerState(JSON.stringify({
      profile: { heightCm: 160, weightKg: 64, ageYears: 30, sex: "female" },
      entries: [
        { id: "older", weightKg: 64, recordedOn: "2026-01-01" },
        { id: "newer", weightKg: 63.5, recordedOn: "2026-01-08" },
      ],
    }));

    expect(saved?.entries.map((entry) => entry.id)).toEqual(["newer", "older"]);
  });

  it("ignores malformed or out-of-range saved data", () => {
    expect(parseSavedTrackerState("not json")).toBeNull();
    expect(parseSavedTrackerState(JSON.stringify({ profile: { heightCm: 20 }, entries: [] }))).toBeNull();
  });
});