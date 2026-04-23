export interface Region {
  id: string;           // e.g. "us-east-1"
  name: string;         // e.g. "US East (N. Virginia)"
  lat: number;
  lon: number;
}

export interface SampleResult {
  ms: number;           // elapsed milliseconds
  ok: boolean;          // false if fetch failed
  timestamp: number;    // performance.now() at start
}

export interface RegionStats {
  regionId: string;
  samples: SampleResult[];       // all raw samples (including failed and filtered)
  validSamples: number[];        // ms values that passed outlier filter
  median: number | null;
  p95: number | null;
  jitter: number | null;         // stddev of (sample - median)
  sampleCount: number;           // length of validSamples
  failureCount: number;
  droppedOutliers: number;
  unreachable: boolean;          // failureCount / total > 0.5
  phase: 1 | 2 | null;           // highest phase reached; null = untouched
}

export type ProbePhase = 'idle' | 'screening' | 'selecting' | 'deep' | 'done' | 'aborted';

export function emptyRegionStats(regionId: string): RegionStats {
  return {
    regionId,
    samples: [],
    validSamples: [],
    median: null,
    p95: null,
    jitter: null,
    sampleCount: 0,
    failureCount: 0,
    droppedOutliers: 0,
    unreachable: false,
    phase: null,
  };
}

export interface ProbeUpdate {
  phase: ProbePhase;
  regions: Record<string, RegionStats>;
  screened: number;       // regions that have completed phase 1
  deepDone: number;       // regions that have completed phase 2
  totalRegions: number;
  deepTargets: string[];  // region ids selected for phase 2
}

export interface ProbeConfig {
  primeCount: number;        // default 1
  screenSamples: number;     // default 5
  deepSamples: number;       // default 30
  deepTopN: number;          // default 8
  concurrency: number;       // default 16
  sampleTimeoutMs: number;   // default 3000
}

export const DEFAULT_CONFIG: ProbeConfig = {
  primeCount: 1,
  screenSamples: 5,
  deepSamples: 30,
  deepTopN: 8,
  concurrency: 16,
  sampleTimeoutMs: 3000,
};
