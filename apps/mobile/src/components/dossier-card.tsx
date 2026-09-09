import { BookmarkPlus, LocateFixed, MapPinned, ShieldCheck } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { palette, radius, spacing, type } from '@/theme/tokens';
import type { CachedResult, Dossier, GeoResult } from '@/types/intel';
import { compactNumber, coordinates } from '@/utils/format';

interface DossierCardProps {
  result: GeoResult;
  dossier?: CachedResult<Dossier>;
  loading?: boolean;
  error?: string | null;
  onMap: () => void;
  onSave: () => void;
}

function Fact({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

export function DossierCard({ result, dossier, loading, error, onMap, onSave }: DossierCardProps) {
  const data = dossier?.data;
  return (
    <View style={styles.card}>
      <View style={styles.headingRow}>
        <View style={styles.marker}><MapPinned color={palette.gold} size={21} /></View>
        <View style={styles.headingCopy}>
          <Text style={styles.eyebrow}>REGION DOSSIER</Text>
          <Text style={styles.title}>{data?.location?.city || data?.country?.name || result.name}</Text>
          <Text style={styles.context} numberOfLines={2}>{data?.location?.display_name || result.context}</Text>
        </View>
        {dossier?.cached && <Text style={styles.cached}>CACHED</Text>}
      </View>

      {loading && <ActivityIndicator color={palette.cyan} style={styles.loader} />}
      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.grid}>
        <Fact label="COORDINATES" value={coordinates(result.lat, result.lng)} />
        <Fact label="CAPITAL" value={data?.country?.capital} />
        <Fact label="POPULATION" value={data?.country?.population ? compactNumber(data.country.population) : undefined} />
        <Fact label="AREA" value={data?.country?.area ? `${compactNumber(data.country.area)} km²` : undefined} />
        <Fact label="REGION" value={data?.country?.region} />
        <Fact label="CURRENCIES" value={data?.country?.currencies?.join(', ')} />
      </View>

      {data?.head_of_state && (
        <View style={styles.leader}>
          <ShieldCheck color={palette.cyan} size={17} />
          <View>
            <Text style={styles.leaderLabel}>{data.head_of_state.position}</Text>
            <Text style={styles.leaderName}>{data.head_of_state.name}</Text>
          </View>
        </View>
      )}

      {data?.wikipedia?.extract && <Text style={styles.extract}>{data.wikipedia.extract}</Text>}

      <View style={styles.actions}>
        <Pressable accessibilityLabel={`View ${result.name} on map`} accessibilityRole="button" onPress={onMap} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
          <LocateFixed color={palette.ink} size={17} />
          <Text style={styles.primaryLabel}>View on map</Text>
        </Pressable>
        <Pressable accessibilityLabel={`Save ${result.name} dossier`} accessibilityRole="button" onPress={onSave} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
          <BookmarkPlus color={palette.gold} size={17} />
          <Text style={styles.secondaryLabel}>Save dossier</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, borderColor: palette.lineStrong, backgroundColor: palette.panel, padding: spacing.lg },
  headingRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  marker: { width: 42, height: 42, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(245,185,66,.35)', backgroundColor: 'rgba(245,185,66,.08)', alignItems: 'center', justifyContent: 'center' },
  headingCopy: { flex: 1 },
  eyebrow: { color: palette.gold, fontFamily: type.mono, fontSize: 9, fontWeight: '800', letterSpacing: 1.2 },
  title: { marginTop: 4, color: palette.text, fontFamily: type.sans, fontSize: 19, fontWeight: '800' },
  context: { marginTop: 3, color: palette.textMuted, fontFamily: type.sans, fontSize: 12, lineHeight: 17 },
  cached: { color: palette.gold, fontFamily: type.mono, fontSize: 8 },
  loader: { marginVertical: spacing.lg },
  error: { color: palette.danger, fontFamily: type.sans, fontSize: 12, marginTop: spacing.md },
  grid: { marginTop: spacing.lg, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fact: { width: '48%', minHeight: 54, borderRadius: radius.md, backgroundColor: palette.navy, padding: spacing.sm },
  factLabel: { color: palette.textMuted, fontFamily: type.mono, fontSize: 8, letterSpacing: 0.8 },
  factValue: { marginTop: 4, color: palette.text, fontFamily: type.sans, fontWeight: '600', fontSize: 12 },
  leader: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(77,217,242,.25)', flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  leaderLabel: { color: palette.textMuted, fontFamily: type.mono, fontSize: 8, textTransform: 'uppercase' },
  leaderName: { marginTop: 2, color: palette.cyanSoft, fontFamily: type.sans, fontWeight: '700', fontSize: 12 },
  extract: { marginTop: spacing.md, color: palette.textMuted, fontFamily: type.sans, fontSize: 12, lineHeight: 19 },
  actions: { marginTop: spacing.lg, flexDirection: 'row', gap: spacing.sm },
  primaryButton: { flex: 1, height: 44, borderRadius: radius.md, backgroundColor: palette.gold, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  secondaryButton: { flex: 1, height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: palette.lineStrong, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  primaryLabel: { color: palette.ink, fontFamily: type.sans, fontWeight: '800', fontSize: 12 },
  secondaryLabel: { color: palette.text, fontFamily: type.sans, fontWeight: '700', fontSize: 12 },
  pressed: { opacity: 0.72 },
});
