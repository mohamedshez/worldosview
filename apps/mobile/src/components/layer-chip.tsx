import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, radius, spacing, type } from '@/theme/tokens';

interface LayerChipProps {
  label: string;
  count?: number;
  active: boolean;
  color: string;
  icon: LucideIcon;
  onPress: () => void;
}

export function LayerChip({ label, count, active, color, icon: Icon, onPress }: LayerChipProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={`${label} map layer`}
      accessibilityState={{ checked: active }}
      aria-checked={active}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, active && styles.active, pressed && styles.pressed]}>
      <View style={[styles.dot, { backgroundColor: active ? color : palette.lineStrong }]} />
      <Icon color={active ? color : palette.textMuted} size={14} />
      <Text style={[styles.label, active && styles.activeLabel]}>{label}</Text>
      {count != null && <Text style={styles.count}>{count}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: 'rgba(8,19,33,0.92)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  active: { borderColor: palette.lineStrong, backgroundColor: 'rgba(13,27,44,0.96)' },
  pressed: { opacity: 0.74, transform: [{ scale: 0.98 }] },
  dot: { width: 5, height: 5, borderRadius: 3 },
  label: { color: palette.textMuted, fontFamily: type.sans, fontWeight: '700', fontSize: 12 },
  activeLabel: { color: palette.text },
  count: { color: palette.textMuted, fontFamily: type.mono, fontSize: 10 },
});
