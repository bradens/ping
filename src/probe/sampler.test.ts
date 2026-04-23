import { describe, it, expect, vi } from 'vitest';
import { sampleRegion } from './sampler';

function makeClock(times: number[]): () => number {
  let i = 0;
  return () => times[i++] ?? times[times.length - 1];
}

describe('sampleRegion', () => {
  it('issues primeCount + sampleCount fetches', async () => {
    const fetchMock = vi.fn(async () => new Response(null));
    // Prime loop does not call now(); now() is only called around samples.
    // With sampleCount=2: start0=0, end0=10, start1=20, end1=30.
    let next = 0;
    const now = () => next++ * 10;
    const results = await sampleRegion({
      regionId: 'us-east-1',
      primeCount: 1,
      sampleCount: 2,
      timeoutMs: 1000,
      fetchFn: fetchMock,
      now,
      signal: new AbortController().signal,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(results.length).toBe(2);
    expect(results[0].ms).toBe(10);
    expect(results[1].ms).toBe(10);
    expect(results.every((r) => r.ok)).toBe(true);
  });

  it('records a failed sample when fetch rejects', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null))    // prime succeeds
      .mockRejectedValueOnce(new Error('net down')); // sample fails
    // Prime does not call now(); sample gets start=0, end=7.
    const now = makeClock([0, 7]);
    const results = await sampleRegion({
      regionId: 'us-east-1',
      primeCount: 1,
      sampleCount: 1,
      timeoutMs: 1000,
      fetchFn: fetchMock,
      now,
      signal: new AbortController().signal,
    });
    expect(results.length).toBe(1);
    expect(results[0].ok).toBe(false);
    expect(results[0].ms).toBe(7);
  });

  it('aborts cleanly when signal is pre-aborted', async () => {
    const fetchMock = vi.fn(async () => new Response(null));
    const controller = new AbortController();
    controller.abort();
    const results = await sampleRegion({
      regionId: 'us-east-1',
      primeCount: 1,
      sampleCount: 5,
      timeoutMs: 1000,
      fetchFn: fetchMock,
      now: () => 0,
      signal: controller.signal,
    });
    expect(results).toEqual([]);
  });

  it('calls fetch with no-store and no-cors', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(null));
    await sampleRegion({
      regionId: 'us-east-1',
      primeCount: 0,
      sampleCount: 1,
      timeoutMs: 1000,
      fetchFn: fetchMock,
      now: makeClock([0, 5]),
      signal: new AbortController().signal,
    });
    const [, init] = fetchMock.mock.calls[0];
    expect(init!.cache).toBe('no-store');
    expect(init!.mode).toBe('no-cors');
  });
});
