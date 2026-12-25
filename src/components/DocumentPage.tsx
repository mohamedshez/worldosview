import Link from 'next/link';
import type { ReactNode } from 'react';

/** Shell for plain text pages. `docs-root` releases the map's scroll lock. */
export function DocumentPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="docs-root min-h-screen bg-[var(--bg-void)] text-[var(--text-primary)] antialiased">
      <main className="mx-auto max-w-3xl px-5 py-12 text-base leading-7">
        <nav aria-label="Site" className="flex gap-5 text-sm text-[var(--cyan-primary)]">
          <Link href="/">Map</Link>
          <Link href="/docs">Documentation</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/support">Support</Link>
        </nav>
        <h1 className="mt-10 text-3xl font-semibold">{title}</h1>
        <div className="mt-4 text-[var(--text-secondary)]">{intro}</div>
        {children}
      </main>
    </div>
  );
}

export function DocumentSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="mt-3 space-y-3 text-[var(--text-secondary)] [&_a]:text-[var(--cyan-primary)] [&_a]:underline [&_strong]:text-[var(--text-primary)] [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}
