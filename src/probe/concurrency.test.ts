import { describe, it, expect } from 'vitest';
import { pLimit } from './concurrency';

describe('pLimit', () => {
  it('runs tasks up to the concurrency limit', async () => {
    const limit = pLimit(2);
    let active = 0;
    let maxActive = 0;
    const tasks = Array.from({ length: 10 }, () =>
      limit(async () => {
        active++;
        maxActive = Math.max(maxActive, active);
        await new Promise((r) => setTimeout(r, 5));
        active--;
      })
    );
    await Promise.all(tasks);
    expect(maxActive).toBe(2);
  });

  it('returns task results', async () => {
    const limit = pLimit(3);
    const results = await Promise.all([
      limit(async () => 1),
      limit(async () => 2),
      limit(async () => 3),
    ]);
    expect(results).toEqual([1, 2, 3]);
  });

  it('propagates task errors without deadlocking subsequent tasks', async () => {
    const limit = pLimit(1);
    await expect(limit(async () => { throw new Error('boom'); })).rejects.toThrow('boom');
    const result = await limit(async () => 42);
    expect(result).toBe(42);
  });
});
