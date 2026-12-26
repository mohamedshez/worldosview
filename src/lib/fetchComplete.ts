const RETRY_DELAY_MS = 2000;
const MAX_TRIES = 3;

/**
 * Fetches JSON from a route that answers on time even when a provider is slow.
 *
 * Such an answer is marked `partial` or `pending`, and the missing part is
 * loaded behind it. Each answer is handed to `onAnswer` as it arrives, and an
 * incomplete one is asked for again. `isCurrent` ends that once the user has
 * moved on.
 */
export async function fetchComplete<T extends object>(
  url: string,
  onAnswer: (data: T) => void,
  isCurrent: () => boolean = () => true,
  maxTries = MAX_TRIES,
): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    const res = await fetch(url);
    if (!isCurrent()) return;
    if (!res.ok) {
      if (attempt > 1) return; // the first answer stands
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json() as T & { partial?: boolean; pending?: boolean };
    if (!isCurrent()) return;
    onAnswer(data);
    if (!(data.partial || data.pending) || attempt === maxTries) return;
    await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));
    if (!isCurrent()) return;
  }
}
