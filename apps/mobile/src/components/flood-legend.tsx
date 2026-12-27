import { StyleSheet, Text, View } from 'react-native';

import { FLOOD_DEPTHS, FLOOD_LEVEL_COLORS } from '@/theme/flood';
import { palette, radius, spacing, type } from '@/theme/tokens';

/** Says what the flood colours mean, and how far to trust them. */
export function FloodLegend() {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>River flood depth, 1-in-100-year event</Text>
      <View style={styles.row}>
        {FLOOD_DEPTHS.map((item) => <Swatch key={item.label} {...item} />)}
      </View>
      <Text style={styles.title}>Flood rating, Portugal</Text>
      <View style={styles.row}>
        {Object.entries(FLOOD_LEVEL_COLORS).map(([label, color]) => <Swatch key={label} label={label} color={color} round />)}
      </View>
      <Text style={styles.note}>Modelled on large rivers. Not for decisions about one place. Copernicus EMS, ThinkHazard!</Text>
    </View>
  );
}

function Swatch({ color, label, round }: { color: string; label: string; round?: boolean }) {
  return (
    <View style={styles.swatch}>
      <View style={[styles.dot, { backgroundColor: color, borderRadius: round ? 5 : 2 }]} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.panel, padding: spacing.md, gap: 6 },
  title: { color: palette.text, fontFamily: type.sans, fontSize: 12, fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: 4 },
  swatch: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 10, height: 10 },
  label: { color: palette.textMuted, fontFamily: type.sans, fontSize: 11 },
  note: { color: palette.textMuted, fontFamily: type.sans, fontSize: 11, lineHeight: 15 },
});
