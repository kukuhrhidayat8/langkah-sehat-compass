export type BodyCategory = "underweight" | "normal" | "overweight" | "obese";
export type Sex = "female" | "male";
export type GoalDirection = "gain" | "lose" | "maintain";

export interface HealthyWeightRange {
  minKg: number;
  maxKg: number;
}

export interface WeightGoal extends HealthyWeightRange {
  targetKg: number;
  direction: GoalDirection;
}

export interface StoredProfile {
  heightCm: number;
  weightKg: number;
  ageYears: number;
  sex: Sex;
}

export interface WeightEntry {
  id: string;
  weightKg: number;
  recordedOn: string;
}

export interface SavedTrackerState {
  profile: StoredProfile | null;
  entries: WeightEntry[];
}

export interface GoalProgress {
  percent: number;
  remainingKg: number;
}

const MIN_HEALTHY_BMI = 18.5;
const MAX_HEALTHY_BMI = 22.9;

export function calculateBmi(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100;
  return weightKg / (heightM * heightM);
}

export function getBmiCategory(bmi: number): BodyCategory | null {
  if (!Number.isFinite(bmi) || bmi <= 0) return null;
  if (bmi < MIN_HEALTHY_BMI) return "underweight";
  if (bmi < 23) return "normal";
  if (bmi < 25) return "overweight";
  return "obese";
}

export function getHealthyWeightRange(heightCm: number): HealthyWeightRange | null {
  if (!Number.isFinite(heightCm) || heightCm <= 0) return null;
  const heightM = heightCm / 100;
  const squaredHeight = heightM * heightM;

  return {
    minKg: Number((squaredHeight * MIN_HEALTHY_BMI).toFixed(1)),
    maxKg: Number((squaredHeight * MAX_HEALTHY_BMI).toFixed(1)),
  };
}

export function getWeightGoal(
  heightCm: number,
  category: BodyCategory,
): WeightGoal | null {
  const range = getHealthyWeightRange(heightCm);
  if (!range) return null;

  if (category === "underweight") {
    return { ...range, targetKg: range.minKg, direction: "gain" };
  }
  if (category === "normal") {
    return { ...range, targetKg: range.maxKg, direction: "maintain" };
  }
  return { ...range, targetKg: range.maxKg, direction: "lose" };
}

export function calculateGoalProgress(
  startingWeightKg: number,
  currentWeightKg: number,
  targetWeightKg: number,
  direction: GoalDirection,
): GoalProgress {
  if (direction === "maintain") return { percent: 100, remainingKg: 0 };

  const totalChange =
    direction === "gain"
      ? targetWeightKg - startingWeightKg
      : startingWeightKg - targetWeightKg;

  if (totalChange <= 0) return { percent: 100, remainingKg: 0 };

  const completedChange =
    direction === "gain"
      ? currentWeightKg - startingWeightKg
      : startingWeightKg - currentWeightKg;
  const percent = Math.min(100, Math.max(0, (completedChange / totalChange) * 100));
  const remainingKg = Math.max(
    0,
    direction === "gain" ? targetWeightKg - currentWeightKg : currentWeightKg - targetWeightKg,
  );

  return { percent, remainingKg: Number(remainingKg.toFixed(1)) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidProfile(value: unknown): value is StoredProfile {
  if (!isRecord(value)) return false;
  const heightCm = value["heightCm"];
  const weightKg = value["weightKg"];
  const ageYears = value["ageYears"];
  const sex = value["sex"];

  return (
    typeof heightCm === "number" && heightCm >= 80 && heightCm <= 250 &&
    typeof weightKg === "number" && weightKg >= 20 && weightKg <= 400 &&
    typeof ageYears === "number" && ageYears >= 1 && ageYears <= 120 &&
    (sex === "female" || sex === "male")
  );
}

function isValidEntry(value: unknown): value is WeightEntry {
  if (!isRecord(value)) return false;
  const id = value["id"];
  const weightKg = value["weightKg"];
  const recordedOn = value["recordedOn"];
  if (
    typeof id !== "string" ||
    typeof weightKg !== "number" || weightKg < 20 || weightKg > 400 ||
    typeof recordedOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(recordedOn)
  ) {
    return false;
  }

  const date = new Date(`${recordedOn}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === recordedOn;
}

export function parseSavedTrackerState(raw: string | null): SavedTrackerState | null {
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;

    const profileValue = parsed["profile"];
    const entriesValue = parsed["entries"];
    const profile = profileValue === null ? null : isValidProfile(profileValue) ? profileValue : null;
    if (profileValue !== null && profile === null) return null;
    if (!Array.isArray(entriesValue) || !entriesValue.every(isValidEntry)) return null;

    return {
      profile,
      entries: [...entriesValue].sort((a, b) => b.recordedOn.localeCompare(a.recordedOn)),
    };
  } catch {
    return null;
  }
}