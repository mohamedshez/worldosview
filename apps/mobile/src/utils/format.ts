import type { IntelEvent, SavedIntel } from '@/types/intel';

// Hermes, the native JavaScript engine, has no Intl.RelativeTimeFormat.
function relativeUnit(value: number, unit: 'minute' | 'hour' | 'day') {
  if (unit === 'day' && value === -1) return 'yesterday';
  if (unit === 'day' && value === 1) return 'tomorrow';
  const amount = Math.abs(value);
  const label = `${amount} ${unit}${amount === 1 ? '' : 's'}`;
  return value < 0 ? `${label} ago` : `in ${label}`;
}

export function relativeTime(timestamp: number) {
  const seconds = Math.round((timestamp - Date.now()) / 1000);
  if (Math.abs(seconds) < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (Math.abs(minutes) < 60) return relativeUnit(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relativeUnit(hours, 'hour');
  return relativeUnit(Math.round(hours / 24), 'day');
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
