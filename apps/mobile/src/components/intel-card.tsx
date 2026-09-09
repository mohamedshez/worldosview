import * as Haptics from 'expo-haptics';
import { Bookmark, BookmarkCheck, Flame, Mountain, Share2, Waves } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, radius, spacing, type } from '@/theme/tokens';
import type { IntelEvent } from '@/types/intel';
import { coordinates, eventToSaved, relativeTime } from '@/utils/format';
import { shareIntel } from '@/utils/share';
import { useIntelStore } from '@/store/intel-store';

interface IntelCardProps {
  event: IntelEvent;
  onPress?: () => void;
  compact?: boolean;
}

export function IntelCard({ event, onPress, compact = false }: IntelCardProps) {
  const saved = useIntelStore((state) => state.saved.some((item) => item.id === event.id));
  const save = useIntelStore((state) => state.save);
  const removeSaved = useIntelStore((state) => state.removeSaved);
  const color = event.kind === 'earthquake' ? palette.cyan : event.kind === 'volcano' ? palette.gold : palette.fire;
  const Icon = event.kind === 'earthquake' ? Waves : event.kind === 'volcano' ? Mountain : Flame;

  const toggleSaved = async () => {
    await Haptics.selectionAsync();
    if (saved) await removeSaved(event.id);
    else await save(eventToSaved(event));
  };

  const content = (
    <>
      <View style={[styles.iconWell, { borderColor: `${color}66`, backgroundColor: `${color}12` }]}>
        <Icon color={color} size={20} />
      </View>
      <View style={styles.content}>
        <View style={styles.metaRow}>
          <Text style={[styles.kind, { color }]}>{event.kind.toUpperCase()}</Text>
          <Text style={styles.time}>{relativeTime(event.timestamp)}</Text>
        </View>
        <Text style={styles.title} numberOfLines={1}>{event.title}</Text>
        <Text style={styles.subtitle} numberOfLines={compact ? 1 : 2}>{event.subtitle}</Text>
        {!compact && (
          <View style={styles.coordinateRow}>
            <Text style={styles.coordinates}>{coordinates(event.lat, event.lng)}</Text>
            <Text style={styles.metric}>{event.metricLabel} {event.metricValue}</Text>
          </View>
        )}
      </View>
      <View style={styles.actions}>
        <Pressable accessibilityLabel={saved ? 'Remove saved item' : 'Save item'} accessibilityRole="button" accessibilityState={{ selected: saved }} hitSlop={8} onPress={toggleSaved} style={styles.action}>
          {saved ? <BookmarkCheck color={palette.gold} size={19} /> : <Bookmark color={palette.textMuted} size={19} />}
        </Pressable>
        {!compact && (
          <Pressable accessibilityLabel="Share intelligence" accessibilityRole="button" hitSlop={8} onPress={() => shareIntel(event)} style={styles.action}>
            <Share2 color={palette.textMuted} size={18} />
          </Pressable>
        )}
      </View>
    </>
  );

  if (!onPress) {
    return <View style={[styles.card, compact && styles.compact]}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityLabel={`Open ${event.title}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, compact && styles.compact, pressed && styles.pressed]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 116,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.panel,
    padding: spacing.md,
    flexDirection: 'row',
    gap: spacing.md,
  },
  compact: { minHeight: 92 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.995 }] },
  iconWell: { width: 42, height: 42, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, minWidth: 0 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kind: { fontFamily: type.mono, fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  time: { color: palette.textMuted, fontFamily: type.mono, fontSize: 9 },
  title: { marginTop: 4, color: palette.text, fontFamily: type.sans, fontSize: 15, fontWeight: '700' },
  subtitle: { marginTop: 3, color: palette.textMuted, fontFamily: type.sans, fontSize: 12, lineHeight: 17 },
  coordinateRow: { marginTop: spacing.sm, flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  coordinates: { color: palette.cyanSoft, fontFamily: type.mono, fontSize: 9 },
  metric: { color: palette.goldSoft, fontFamily: type.mono, fontSize: 9 },
  actions: { gap: spacing.md },
  action: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
});
