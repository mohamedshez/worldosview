import { after } from 'next/server';

/** Returned in place of a value that was not ready in time. */
export const LATE = Symbol('late');

/**
 * Waits for `work`, but no longer than `ms`.
 *
 * Late work is not cancelled: it goes on behind the response, so whatever cache
 * it fills is ready for the next request. A rejection inside the budget is
 * passed on; one that comes later has nobody left to tell and is dropped.
 */
export async function withinBudget<T>(work: Promise<T>, ms: number): Promise<T | typeof LATE> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<typeof LATE>(resolve => {
    timer = setTimeout(() => {
      // Keeps the instance awake until the work has reached its cache.
      after(work.then(() => {}, () => {}));
      resolve(LATE);
    }, ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}
