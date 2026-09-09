import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { palette, radius, spacing, type } from '@/theme/tokens';

export function EmptyState({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <View style={styles.root}>
      <View style={styles.icon}><Icon color={palette.gold} size={25} /></View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 260, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  icon: { width: 52, height: 52, borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(245,185,66,.35)', backgroundColor: 'rgba(245,185,66,.08)', alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: spacing.lg, color: palette.text, fontFamily: type.sans, fontWeight: '700', fontSize: 17 },
  body: { marginTop: spacing.sm, maxWidth: 320, color: palette.textMuted, fontFamily: type.sans, fontSize: 13, lineHeight: 19, textAlign: 'center' },
});
