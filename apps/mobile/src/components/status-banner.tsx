import { CloudOff, Database, TriangleAlert } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { palette, radius, spacing, type } from '@/theme/tokens';

interface StatusBannerProps {
  offline?: boolean;
  cached?: boolean;
  error?: string | null;
}

export function StatusBanner({ offline, cached, error }: StatusBannerProps) {
  if (!offline && !cached && !error) return null;
  const Icon = error ? TriangleAlert : offline ? CloudOff : Database;
  const message = error
    ? error
    : offline
      ? 'Offline · showing device data where available'
      : 'Showing the last verified device snapshot';
  return (
    <View style={[styles.banner, error && styles.error]}>
      <Icon color={error ? palette.danger : palette.gold} size={15} />
      <Text style={styles.label}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(245,185,66,0.32)',
    backgroundColor: 'rgba(245,185,66,0.08)',
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  error: { borderColor: 'rgba(255,92,108,0.32)', backgroundColor: 'rgba(255,92,108,0.08)' },
  label: { flex: 1, color: palette.textMuted, fontFamily: type.sans, fontSize: 12 },
});
