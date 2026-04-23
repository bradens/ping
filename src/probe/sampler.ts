import type { SampleResult } from '../types';
import { endpointFor } from '../regions';

export interface SampleRegionOptions {
  regionId: string;
  primeCount: number;
  sampleCount: number;
  timeoutMs: number;
  fetchFn: typeof fetch;
  now: () => number;
  signal: AbortSignal;
}

export async function sampleRegion(opts: SampleRegionOptions): Promise<SampleResult[]> {
  const { regionId, primeCount, sampleCount, timeoutMs, fetchFn, now, signal } = opts;
  const results: SampleResult[] = [];

  if (signal.aborted) return results;

  // Priming fetches — discard timing. These pay DNS + TCP + TLS.
  for (let i = 0; i < primeCount; i++) {
    if (signal.aborted) return results;
    now();
    await doFetch(regionId, timeoutMs, fetchFn, signal).catch(() => undefined);
    now();
  }

  for (let i = 0; i < sampleCount; i++) {
    if (signal.aborted) return results;
    const start = now();
    try {
      await doFetch(regionId, timeoutMs, fetchFn, signal);
      const end = now();
      results.push({ ms: end - start, ok: true, timestamp: start });
    } catch {
      const end = now();
      results.push({ ms: end - start, ok: false, timestamp: start });
    }
  }

  return results;
}

async function doFetch(
  regionId: string,
  timeoutMs: number,
  fetchFn: typeof fetch,
  parentSignal: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  const onParentAbort = () => controller.abort();
  parentSignal.addEventListener('abort', onParentAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = endpointFor(regionId, Math.random().toString(36).slice(2));
    return await fetchFn(url, {
      method: 'GET',
      cache: 'no-store',
      mode: 'no-cors',
      signal: controller.signal,
      redirect: 'manual',
    });
  } finally {
    clearTimeout(timer);
    parentSignal.removeEventListener('abort', onParentAbort);
  }
}
