import type { ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand-mark';
import { palette, spacing, type } from '@/theme/tokens';

interface ScreenProps {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  right?: ReactNode;
  padded?: boolean;
}

export function Screen({ title, subtitle, children, right, padded = true }: ScreenProps) {
  const { width } = useWindowDimensions();
  const tablet = width >= 760;
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      <View style={[styles.shell, tablet && styles.shellTablet]}>
        <View style={styles.header}>
          <View style={styles.headerTitle}>
            <BrandMark compact />
            {title && (
              <View style={styles.divider}>
                <Text style={styles.title}>{title}</Text>
                {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
              </View>
            )}
          </View>
          {right}
        </View>
        <View role="main" style={[styles.body, padded && styles.padded]}>{children}</View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.ink },
  shell: { flex: 1, width: '100%', alignSelf: 'center' },
  shellTablet: { maxWidth: 1120 },
  header: {
    minHeight: 58,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.navy,
  },
  headerTitle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  divider: { borderLeftWidth: 1, borderLeftColor: palette.line, paddingLeft: spacing.md, flexShrink: 1 },
  title: { color: palette.text, fontFamily: type.sans, fontSize: 15, fontWeight: '700' },
  subtitle: { marginTop: 1, color: palette.textMuted, fontFamily: type.mono, fontSize: 8, letterSpacing: 0.7 },
  body: { flex: 1 },
  padded: { paddingHorizontal: spacing.lg },
});
