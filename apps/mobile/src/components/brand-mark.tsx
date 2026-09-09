import { Crosshair } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { palette, radius, spacing, type } from '@/theme/tokens';

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <View style={styles.row}>
      <View style={[styles.mark, compact && styles.markCompact]}>
        <Crosshair color={palette.gold} size={compact ? 16 : 20} strokeWidth={1.8} />
      </View>
      <View>
        <Text style={[styles.wordmark, compact && styles.wordmarkCompact]}>
          WORLD<Text style={styles.accent}>OS</Text>VIEW
        </Text>
        {!compact && <Text style={styles.kicker}>OPEN INTELLIGENCE CONSOLE</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  mark: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(245,185,66,0.45)',
    backgroundColor: 'rgba(245,185,66,0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  markCompact: { width: 30, height: 30, borderRadius: radius.sm },
  wordmark: { color: palette.text, fontFamily: type.sans, fontWeight: '800', fontSize: 17, letterSpacing: 1.1 },
  wordmarkCompact: { fontSize: 14 },
  accent: { color: palette.gold },
  kicker: { marginTop: 1, color: palette.textMuted, fontFamily: type.mono, fontSize: 8, letterSpacing: 1.25 },
});
