export function median(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export function p95(nums: number[]): number | null {
  if (nums.length === 0) return null;
  if (nums.length === 1) return nums[0];
  const sorted = [...nums].sort((a, b) => a - b);
  const rank = 0.95 * (sorted.length - 1);
  const lo = Math.floor(rank);
  const hi = Math.ceil(rank);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (rank - lo) * (sorted[hi] - sorted[lo]);
}

export function jitter(nums: number[]): number | null {
  if (nums.length < 2) return null;
  const m = median(nums)!;
  const sumSq = nums.reduce((acc, x) => acc + (x - m) ** 2, 0);
  return Math.sqrt(sumSq / nums.length);
}

const LOWER_MS = 1;
const UPPER_MULT = 5;
const UPPER_MIN_SAMPLES = 5;

export function filterOutliers(nums: number[]): number[] {
  const aboveLower = nums.filter((x) => x >= LOWER_MS);
  if (aboveLower.length < UPPER_MIN_SAMPLES) return aboveLower;
  const m = median(aboveLower)!;
  const threshold = m * UPPER_MULT;
  return aboveLower.filter((x) => x <= threshold);
}

export interface ComputedStats {
  median: number | null;
  p95: number | null;
  jitter: number | null;
  validCount: number;
  droppedOutliers: number;
}

export function computeStats(rawMs: number[]): ComputedStats {
  const valid = filterOutliers(rawMs);
  return {
    median: median(valid),
    p95: p95(valid),
    jitter: jitter(valid),
    validCount: valid.length,
    droppedOutliers: rawMs.length - valid.length,
  };
}
