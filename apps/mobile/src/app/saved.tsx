import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Bookmark, Download, MapPin, Share2, Trash2 } from 'lucide-react-native';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useIntelStore } from '@/store/intel-store';
import { palette, radius, spacing, type } from '@/theme/tokens';
import type { SavedIntel } from '@/types/intel';
import { coordinates, relativeTime } from '@/utils/format';
import { exportSavedIntel, shareIntel } from '@/utils/share';

function SavedCard({ item, onMap, onRemove }: { item: SavedIntel; onMap: () => void; onRemove: () => void }) {
  const color = item.kind === 'earthquake' ? palette.cyan : item.kind === 'place' ? palette.gold : palette.fire;
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={[styles.kindDot, { backgroundColor: color }]} />
        <Text style={[styles.kind, { color }]}>{item.kind.toUpperCase()}</Text>
        <Text style={styles.time}>SAVED {relativeTime(item.savedAt).toUpperCase()}</Text>
      </View>
      <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
      <Text style={styles.subtitle} numberOfLines={2}>{item.subtitle}</Text>
      <Text style={styles.coordinates}>{coordinates(item.lat, item.lng)}</Text>
      <View style={styles.cardActions}>
        <Pressable accessibilityLabel={`View ${item.title} on map`} accessibilityRole="button" onPress={onMap} style={({ pressed }) => [styles.mapButton, pressed && styles.pressed]}>
          <MapPin color={palette.ink} size={16} /><Text style={styles.mapLabel}>Map</Text>
        </Pressable>
        <Pressable accessibilityLabel="Share saved item" accessibilityRole="button" onPress={() => shareIntel(item)} style={styles.squareButton}>
          <Share2 color={palette.textMuted} size={17} />
        </Pressable>
        <Pressable accessibilityLabel="Delete saved item" accessibilityRole="button" onPress={onRemove} style={styles.squareButton}>
          <Trash2 color={palette.danger} size={17} />
        </Pressable>
      </View>
    </View>
  );
}

export default function SavedScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const saved = useIntelStore((state) => state.saved);
  const removeSaved = useIntelStore((state) => state.removeSaved);
  const focusMap = useIntelStore((state) => state.focusMap);
  const columns = width >= 760 ? 2 : 1;

  return (
    <Screen
      title="Saved"
      subtitle={`${saved.length} DEVICE-LOCAL ITEMS`}
      padded={false}
      right={saved.length ? (
        <Pressable accessibilityLabel="Export saved intelligence" accessibilityRole="button" hitSlop={4} onPress={() => exportSavedIntel(saved)} style={({ pressed }) => [styles.exportButton, pressed && styles.pressed]}>
          <Download color={palette.gold} size={17} /><Text style={styles.exportLabel}>Export</Text>
        </Pressable>
      ) : null}>
      <FlatList
        key={`columns-${columns}`}
        data={saved}
        numColumns={columns}
        keyExtractor={(item) => item.id}
        columnWrapperStyle={columns > 1 ? styles.columns : undefined}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
        renderItem={({ item }) => (
          <View style={styles.cardSlot}>
            <SavedCard
              item={item}
              onMap={() => {
                focusMap({ lat: item.lat, lng: item.lng, label: item.title });
                router.navigate('/');
              }}
              onRemove={async () => {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                await removeSaved(item.id);
              }}
            />
          </View>
        )}
        ListEmptyComponent={<EmptyState icon={Bookmark} title="Nothing saved yet" body="Bookmark a public signal or region dossier to keep it on this device and export it later." />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { width: '100%', maxWidth: 1000, alignSelf: 'center', padding: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  columns: { gap: spacing.md },
  cardSlot: { flex: 1 },
  card: { minHeight: 190, borderRadius: radius.lg, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.panel, padding: spacing.lg },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kindDot: { width: 5, height: 5, borderRadius: 3 },
  kind: { fontFamily: type.mono, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  time: { marginLeft: 'auto', color: palette.textMuted, fontFamily: type.mono, fontSize: 8 },
  title: { marginTop: spacing.md, color: palette.text, fontFamily: type.sans, fontSize: 16, fontWeight: '800' },
  subtitle: { marginTop: 4, color: palette.textMuted, fontFamily: type.sans, fontSize: 12, lineHeight: 17 },
  coordinates: { marginTop: spacing.md, color: palette.cyanSoft, fontFamily: type.mono, fontSize: 9 },
  cardActions: { marginTop: 'auto', paddingTop: spacing.lg, flexDirection: 'row', gap: spacing.sm },
  mapButton: { flex: 1, height: 44, borderRadius: radius.md, backgroundColor: palette.gold, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  mapLabel: { color: palette.ink, fontFamily: type.sans, fontWeight: '800', fontSize: 12 },
  squareButton: { width: 44, height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: palette.line, alignItems: 'center', justifyContent: 'center' },
  exportButton: { height: 36, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(245,185,66,.35)', flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  exportLabel: { color: palette.goldSoft, fontFamily: type.sans, fontWeight: '700', fontSize: 11 },
  pressed: { opacity: 0.7 },
});
