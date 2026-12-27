import { Globe2 } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { palette, spacing, type } from '@/theme/tokens';
import type { HazardArea, IntelEvent, MapFocus } from '@/types/intel';

interface IntelMapProps {
  events: IntelEvent[];
  showEarthquakes: boolean;
  showFires: boolean;
  showFloodZones: boolean;
  showLocation: boolean;
  hazardAreas: HazardArea[];
  focus?: MapFocus | null;
  onSelect: (event: IntelEvent) => void;
  onSelectArea: (area: HazardArea) => void;
}

export function IntelMap({ events, showEarthquakes, showFires }: IntelMapProps) {
  const visible = events.filter((event) =>
    event.kind === 'earthquake' ? showEarthquakes : showFires,
  ).length;
  return (
    <View style={styles.root}>
      <View style={styles.grid} />
      <Globe2 color={palette.cyan} size={64} strokeWidth={1} />
      <Text style={styles.title}>Native intelligence map</Text>
      <Text style={styles.body}>{visible.toLocaleString()} signals ready · Open on Android or iOS for the interactive MapLibre view.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 480, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: palette.navy, overflow: 'hidden' },
  grid: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.15, borderWidth: 1, borderColor: palette.lineStrong },
  title: { marginTop: spacing.lg, color: palette.text, fontFamily: type.sans, fontWeight: '800', fontSize: 20 },
  body: { marginTop: spacing.sm, maxWidth: 420, color: palette.textMuted, fontFamily: type.sans, fontSize: 13, lineHeight: 20, textAlign: 'center' },
});
