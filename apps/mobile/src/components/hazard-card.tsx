import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { FLOOD_DOT_OUTLINE, FLOOD_LEVEL_COLORS } from '@/theme/flood';
import { palette, radius, spacing, type } from '@/theme/tokens';
import type { HazardArea } from '@/types/intel';

/** All hazard ratings of one Portuguese district or island. */
export function HazardCard({ area }: { area: HazardArea }) {
  return (
    <View style={styles.card}>
      <Text style={styles.kind}>HAZARD RATINGS · {area.region.toUpperCase()}</Text>
      <Text style={styles.title}>{area.name}</Text>
      <View style={styles.grid}>
        {Object.entries(area.hazards).map(([hazard, level]) => (
          <View key={hazard} style={styles.rating}>
            <View style={[styles.dot, { backgroundColor: FLOOD_LEVEL_COLORS[level as keyof typeof FLOOD_LEVEL_COLORS] ?? palette.textMuted }]} />
            <Text style={styles.label}>{hazard}: <Text style={styles.level}>{level}</Text></Text>
          </View>
        ))}
      </View>
      <Text style={styles.note}>Rating for the whole area, last published in 2020. Not for decisions about one place. ThinkHazard!, GFDRR / World Bank, CC BY.</Text>
      <Pressable accessibilityRole="link" onPress={() => { Linking.openURL(area.url).catch(() => {}); }} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
        <Text style={styles.linkText}>Full report</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.panel, padding: spacing.md },
  kind: { color: FLOOD_DOT_OUTLINE, fontFamily: type.mono, fontSize: 9, fontWeight: '800', letterSpacing: 1.1, marginRight: spacing.xl },
  title: { marginTop: 4, color: palette.text, fontFamily: type.sans, fontSize: 15, fontWeight: '700' },
  grid: { marginTop: spacing.sm, flexDirection: 'row', flexWrap: 'wrap', rowGap: 5 },
  rating: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { flexShrink: 1, color: palette.textMuted, fontFamily: type.sans, fontSize: 11 },
  level: { color: palette.text, fontWeight: '700' },
  note: { marginTop: spacing.sm, color: palette.textMuted, fontFamily: type.sans, fontSize: 11, lineHeight: 15 },
  link: { height: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { color: palette.gold, fontFamily: type.sans, fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.7 },
});
