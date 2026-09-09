import type { IntelEvent, SavedIntel } from '@/types/intel';

export function relativeTime(timestamp: number) {
  const seconds = Math.round((timestamp - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  if (Math.abs(seconds) < 60) return formatter.format(seconds, 'second');
  const minutes = Math.round(seconds / 60);
  if (Math.abs(minutes) < 60) return formatter.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, 'hour');
  return formatter.format(Math.round(hours / 24), 'day');
}

export function coordinates(lat: number, lng: number) {
  return `${Math.abs(lat).toFixed(3)}°${lat >= 0 ? 'N' : 'S'}  ${Math.abs(lng).toFixed(3)}°${
    lng >= 0 ? 'E' : 'W'
  }`;
}

export function eventToSaved(event: IntelEvent): Omit<SavedIntel, 'savedAt'> {
  return {
    id: event.id,
    kind: event.kind,
    title: event.title,
    subtitle: event.subtitle,
    lat: event.lat,
    lng: event.lng,
    timestamp: event.timestamp,
    payload: {
      metricLabel: event.metricLabel,
      metricValue: event.metricValue,
      sourceUrl: event.sourceUrl,
    },
  };
}

export function compactNumber(value?: number) {
  if (value == null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(
    value,
  );
}
