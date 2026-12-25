import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, unknown>();
vi.mock('next/cache', () => ({
  unstable_cache: (fn: () => Promise<unknown>, [key]: string[]) => async () => {
    if (!store.has(key)) store.set(key, await fn());
    return store.get(key);
  },
}));

import { pack, sharedJson, unpack } from './sharedCache';

beforeEach(() => store.clear());

describe('sharedJson', () => {
  it('round-trips values through compression', () => {
    const value = { name: 'Ünïcode', list: [1, null, 'x'] };
    expect(unpack(pack(value))).toEqual(value);
  });

  it('fits a satellite-sized catalogue under the 2 MB entry limit', () => {
    const digits = (n: number, len: number) => String(Math.abs(Math.sin(n) * 1e15)).replace('.', '').slice(0, len);
    const tles = Array.from({ length: 16000 }, (_, i) => ({
      name: `SAT-${i}`,
      line1: `1 ${String(i).padStart(5, '0')}U 24001A   26350.${digits(i, 8)}  .0000${digits(i + 1, 4)}  00000-0  ${digits(i + 2, 5)}-3 0  9990`,
      line2: `2 ${String(i).padStart(5, '0')}  53.${digits(i + 3, 4)} ${digits(i + 4, 3)}.${digits(i + 5, 4)} 000${digits(i + 6, 4)} ${digits(i + 7, 3)}.${digits(i + 8, 4)} 15.${digits(i + 9, 13)}`,
    }));
    expect(JSON.stringify(tles).length).toBeGreaterThan(2 * 1024 * 1024);
    expect(pack(tles).length).toBeLessThan(2 * 1024 * 1024);
  });

  it('shares one load between concurrent requests', async () => {
    const load = vi.fn(async () => ({ ok: true }));
    const read = sharedJson('concurrent', 60, load);
    await Promise.all([read(), read(), read()]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not keep a failed load', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('thin')).mockResolvedValueOnce([1]);
    const read = sharedJson('failing', 60, load);
    await expect(read()).rejects.toThrow('thin');
    await expect(read()).resolves.toEqual([1]);
  });
});
