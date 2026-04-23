import { describe, it, expect } from 'vitest';
import { median, p95, jitter, filterOutliers, computeStats } from './index';

describe('median', () => {
  it('returns null for empty array', () => {
    expect(median([])).toBeNull();
  });
  it('returns the value for a single element', () => {
    expect(median([42])).toBe(42);
  });
  it('returns the middle of an odd-length sorted array', () => {
    expect(median([1, 2, 3, 4, 5])).toBe(3);
  });
  it('returns the mean of the two middle values for even-length', () => {
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });
  it('sorts before computing', () => {
    expect(median([5, 1, 3, 2, 4])).toBe(3);
  });
});

describe('p95', () => {
  it('returns null for empty array', () => {
    expect(p95([])).toBeNull();
  });
  it('returns the only value for a single element', () => {
    expect(p95([10])).toBe(10);
  });
  it('returns the 95th percentile using linear interpolation', () => {
    const xs = Array.from({ length: 100 }, (_, i) => i + 1); // 1..100
    // With linear interpolation over sorted xs, p95 of 1..100 is 95.05
    const result = p95(xs)!;
    expect(result).toBeCloseTo(95.05, 2);
  });
});

describe('jitter', () => {
  it('returns null for fewer than 2 samples', () => {
    expect(jitter([])).toBeNull();
    expect(jitter([5])).toBeNull();
  });
  it('returns 0 for identical samples', () => {
    expect(jitter([10, 10, 10, 10])).toBe(0);
  });
  it('returns stddev of (sample - median)', () => {
    // samples [10, 12, 14, 16]; median = 13; deviations = [-3, -1, 1, 3]
    // population stddev = sqrt((9+1+1+9)/4) = sqrt(5)
    const result = jitter([10, 12, 14, 16])!;
    expect(result).toBeCloseTo(Math.sqrt(5), 5);
  });
});

describe('filterOutliers', () => {
  it('drops samples below 1 ms', () => {
    expect(filterOutliers([0.5, 10, 20, 30, 40, 50])).toEqual([10, 20, 30, 40, 50]);
  });
  it('does not apply upper filter when fewer than 5 samples', () => {
    expect(filterOutliers([10, 10, 10, 500])).toEqual([10, 10, 10, 500]);
  });
  it('drops samples above 5x the running median once >=5 samples exist', () => {
    // median of [10,10,10,10,10] = 10, threshold 50, 500 is out
    expect(filterOutliers([10, 10, 10, 10, 10, 500])).toEqual([10, 10, 10, 10, 10]);
  });
  it('is stable against reordering', () => {
    const a = filterOutliers([10, 500, 10, 10, 10, 10]);
    const b = filterOutliers([500, 10, 10, 10, 10, 10]);
    expect(a.sort()).toEqual(b.sort());
  });
});

describe('computeStats', () => {
  it('returns nulls for an empty sample set', () => {
    const s = computeStats([]);
    expect(s.median).toBeNull();
    expect(s.p95).toBeNull();
    expect(s.jitter).toBeNull();
    expect(s.validCount).toBe(0);
    expect(s.droppedOutliers).toBe(0);
  });
  it('reports dropped outliers', () => {
    const s = computeStats([10, 10, 10, 10, 10, 500, 0.5]);
    expect(s.validCount).toBe(5);
    expect(s.droppedOutliers).toBe(2); // 500 (upper) + 0.5 (lower)
    expect(s.median).toBe(10);
  });
});
