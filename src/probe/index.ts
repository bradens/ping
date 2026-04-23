import type {
  ProbeConfig,
  ProbePhase,
  ProbeUpdate,
  Region,
  RegionStats,
  SampleResult,
} from '../types';
import { DEFAULT_CONFIG, emptyRegionStats } from '../types';
import { computeStats } from '../stats';
import { pLimit } from './concurrency';
import { sampleRegion } from './sampler';

export interface RunProbeOptions {
  regions: Region[];
  config?: Partial<ProbeConfig>;
  onUpdate: (update: ProbeUpdate) => void;
  signal: AbortSignal;
  fetchFn?: typeof fetch;
  now?: () => number;
}

export async function runProbe(opts: RunProbeOptions): Promise<ProbeUpdate> {
  const config: ProbeConfig = { ...DEFAULT_CONFIG, ...opts.config };
  const fetchFn = opts.fetchFn ?? fetch.bind(globalThis);
  const now = opts.now ?? (() => performance.now());
  const { regions, onUpdate, signal } = opts;

  const state: Record<string, RegionStats> = {};
  for (const r of regions) {
    state[r.id] = emptyRegionStats(r.id);
  }

  let phase: ProbePhase = 'screening';
  let screened = 0;
  let deepDone = 0;
  let deepTargets: string[] = [];

  const emit = () => {
    onUpdate({
      phase,
      regions: { ...state },
      screened,
      deepDone,
      totalRegions: regions.length,
      deepTargets,
    });
  };

  emit();

  // Phase 1: screen all regions in parallel.
  const limit = pLimit(config.concurrency);
  const screenTasks = regions.map((r) =>
    limit(async () => {
      const samples = await sampleRegion({
        regionId: r.id,
        primeCount: config.primeCount,
        sampleCount: config.screenSamples,
        timeoutMs: config.sampleTimeoutMs,
        fetchFn,
        now,
        signal,
      });
      mergeSamples(state[r.id], samples, 1);
      screened++;
      emit();
    })
  );

  await Promise.allSettled(screenTasks);

  if (signal.aborted) {
    phase = 'aborted';
    emit();
    return currentUpdate();
  }

  // Select deep targets: lowest median among regions that are not unreachable.
  const contenders = regions
    .map((r) => state[r.id])
    .filter((s) => !s.unreachable && s.median !== null)
    .sort((a, b) => (a.median! - b.median!))
    .slice(0, config.deepTopN)
    .map((s) => s.regionId);

  // Transient "selecting" phase so the UI surfaces the handoff rather than
  // silently jumping from screening/33 to deep/0.
  phase = 'selecting';
  deepTargets = contenders;
  emit();
  await new Promise((r) => setTimeout(r, 450));
  if (signal.aborted) {
    phase = 'aborted';
    emit();
    return currentUpdate();
  }

  phase = 'deep';
  emit();

  // Phase 2: deep-sample top-N in parallel (no further concurrency cap needed;
  // deepTopN is small and each sampler serializes its own requests).
  const deepTasks = contenders.map((id) =>
    (async () => {
      const samples = await sampleRegion({
        regionId: id,
        primeCount: 1, // re-prime to avoid stale-connection inflation of first sample
        sampleCount: config.deepSamples,
        timeoutMs: config.sampleTimeoutMs,
        fetchFn,
        now,
        signal,
      });
      mergeSamples(state[id], samples, 2);
      deepDone++;
      emit();
    })()
  );

  await Promise.allSettled(deepTasks);

  phase = signal.aborted ? 'aborted' : 'done';
  emit();
  return currentUpdate();

  function currentUpdate(): ProbeUpdate {
    return {
      phase,
      regions: { ...state },
      screened,
      deepDone,
      totalRegions: regions.length,
      deepTargets,
    };
  }
}

function mergeSamples(stats: RegionStats, samples: SampleResult[], phase: 1 | 2): void {
  stats.samples.push(...samples);
  const ok = stats.samples.filter((s) => s.ok).map((s) => s.ms);
  const fail = stats.samples.length - ok.length;
  const computed = computeStats(ok);
  stats.validSamples = ok;
  stats.median = computed.median;
  stats.p95 = computed.p95;
  stats.jitter = computed.jitter;
  stats.sampleCount = computed.validCount;
  stats.droppedOutliers = computed.droppedOutliers;
  stats.failureCount = fail;
  const total = stats.samples.length;
  stats.unreachable = total >= 3 && fail / total > 0.5;
  stats.phase = phase;
}
