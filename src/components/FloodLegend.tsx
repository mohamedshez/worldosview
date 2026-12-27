import { FLOOD_DEPTHS, FLOOD_LEVEL_COLORS } from '@/lib/floodTiles';

/** Says what the flood colours mean, and how far to trust them. */
export default function FloodLegend() {
  return (
    <section
      aria-label="Flood risk zones legend"
      className="w-[230px] rounded-xl border border-[var(--border-primary)] bg-[var(--bg-panel)] p-3 font-mono text-[10px] leading-relaxed text-[var(--text-secondary)] backdrop-blur-2xl"
    >
      <p className="mb-1 text-[var(--text-primary)]">River flood depth, 1-in-100-year event</p>
      <ul className="grid grid-cols-2 gap-x-3">
        {FLOOD_DEPTHS.map(({ color, label }) => <Swatch key={label} color={color} label={label} />)}
      </ul>
      <p className="mb-1 mt-2 text-[var(--text-primary)]">Flood rating, Portugal</p>
      <ul className="grid grid-cols-2 gap-x-3">
        {Object.entries(FLOOD_LEVEL_COLORS).map(([label, color]) => <Swatch key={label} color={color} label={label} round />)}
      </ul>
      <p className="mt-2">Modelled on large rivers. Not for decisions about one place.</p>
      <p className="mt-1">
        Sources: <Source href="https://global-flood.emergency.copernicus.eu/">Copernicus EMS</Source>, <Source href="https://thinkhazard.org/">ThinkHazard!</Source>
      </p>
    </section>
  );
}

function Source({ href, children }: { href: string; children: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className="pointer-events-auto underline hover:text-[var(--text-primary)]">{children}</a>;
}

function Swatch({ color, label, round }: { color: string; label: string; round?: boolean }) {
  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 ${round ? 'rounded-full' : 'rounded-[2px]'}`} style={{ background: color }} />
      {label}
    </li>
  );
}
