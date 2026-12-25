import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const after = vi.hoisted(() => vi.fn());
vi.mock('next/server', () => ({ after }));

import { LATE, withinBudget } from './budget';

const later = <T>(value: T, ms: number) => new Promise<T>(resolve => setTimeout(() => resolve(value), ms));

describe('withinBudget', () => {
  beforeEach(() => { vi.useFakeTimers(); after.mockClear(); });
  afterEach(() => { vi.useRealTimers(); });

  it('returns work that finishes in time and leaves nothing running', async () => {
    const result = withinBudget(later('ready', 50), 100);
    await vi.advanceTimersByTimeAsync(50);
    await expect(result).resolves.toBe('ready');
    expect(vi.getTimerCount()).toBe(0);
    expect(after).not.toHaveBeenCalled();
  });

  it('answers at the deadline and lets late work finish behind the response', async () => {
    let finished = false;
    const result = withinBudget(later('slow', 500).then(() => { finished = true; }), 100);
    await vi.advanceTimersByTimeAsync(100);
    await expect(result).resolves.toBe(LATE);
    expect(after).toHaveBeenCalledOnce();
    expect(finished).toBe(false);
    await vi.advanceTimersByTimeAsync(400);
    await after.mock.calls[0][0];
    expect(finished).toBe(true);
  });

  it('passes on a failure inside the budget and drops one that comes later', async () => {
    await expect(withinBudget(Promise.reject(new Error('down')), 100)).rejects.toThrow('down');

    const failsLate = later(null, 500).then(() => { throw new Error('down'); });
    const result = withinBudget(failsLate, 100);
    await vi.advanceTimersByTimeAsync(100);
    await expect(result).resolves.toBe(LATE);
    await vi.advanceTimersByTimeAsync(400);
    await expect(after.mock.calls[0][0]).resolves.toBeUndefined();
  });
});
