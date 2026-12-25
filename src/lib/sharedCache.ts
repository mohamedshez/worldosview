import { unstable_cache } from 'next/cache';
import { brotliCompressSync, brotliDecompressSync, constants } from 'zlib';

/**
 * JSON kept in Next's data cache, which every server instance shares.
 *
 * A module-level variable only helps the instance that filled it: on Vercel
 * each cold instance started empty and made its visitor wait for the upstream
 * all over again. Here an expired value is still returned at once and is
 * refreshed behind the response, so only the first request ever has to wait.
 *
 * `load` must throw when the result is not worth keeping. A failed refresh
 * leaves the previous good value in place; a failed first load rejects.
 *
 * Values are compressed because one cache entry may not exceed 2 MB and the
 * satellite catalogue and the OFAC list are both larger than that as JSON.
 */
export function sharedJson<T>(key: string, revalidateSeconds: number, load: () => Promise<T>): () => Promise<T> {
  const read = unstable_cache(async () => pack(await load()), [key], { revalidate: revalidateSeconds });
  let inflight: Promise<T> | null = null;

  return () => {
    // Concurrent requests on a cold instance share one load.
    inflight ??= read().then(value => unpack<T>(value)).finally(() => { inflight = null; });
    return inflight;
  };
}

export function pack(value: unknown): string {
  return brotliCompressSync(JSON.stringify(value), {
    // The default quality (11) takes seconds on these sizes for little gain.
    params: { [constants.BROTLI_PARAM_QUALITY]: 5 },
  }).toString('base64');
}

export function unpack<T>(packed: string): T {
  return JSON.parse(brotliDecompressSync(Buffer.from(packed, 'base64')).toString('utf8')) as T;
}
