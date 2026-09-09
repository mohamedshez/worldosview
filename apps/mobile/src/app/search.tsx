import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Clock3, MapPin, Search, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { DossierCard } from '@/components/dossier-card';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { StatusBanner } from '@/components/status-banner';
import { useConnectivity, useDossier, usePlaceSearch } from '@/hooks/use-intel-data';
import { useIntelStore } from '@/store/intel-store';
import { palette, radius, spacing, type } from '@/theme/tokens';
import type { GeoResult } from '@/types/intel';
import { coordinates } from '@/utils/format';

export default function SearchScreen() {
  const router = useRouter();
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<GeoResult | null>(null);
  const search = usePlaceSearch(query);
  const dossier = useDossier(selected?.lat, selected?.lng);
  const { online } = useConnectivity();
  const recent = useIntelStore((state) => state.recentSearches);
  const addRecent = useIntelStore((state) => state.addRecentSearch);
  const focusMap = useIntelStore((state) => state.focusMap);
  const save = useIntelStore((state) => state.save);

  const submit = () => {
    const value = input.trim();
    if (value.length < 2) return;
    Keyboard.dismiss();
    setSelected(null);
    setQuery(value);
  };

  const choose = async (result: GeoResult, sourceQuery = query || input || result.name) => {
    await Haptics.selectionAsync();
    setSelected(result);
    await addRecent(sourceQuery, result);
  };

  const viewOnMap = () => {
    if (!selected) return;
    focusMap({ lat: selected.lat, lng: selected.lng, label: selected.name });
    router.navigate('/');
  };

  const saveDossier = async () => {
    if (!selected) return;
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await save({
      id: `place:${selected.lat.toFixed(5)},${selected.lng.toFixed(5)}`,
      kind: 'place',
      title: selected.name,
      subtitle: dossier.data?.data.location?.display_name || selected.context,
      lat: selected.lat,
      lng: selected.lng,
      timestamp: Date.now(),
      payload: dossier.data?.data.country ?? undefined,
    });
  };

  return (
    <Screen title="Search" subtitle="PLACES & REGION DOSSIERS" padded={false}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <View style={styles.searchBar}>
          <Search color={palette.cyan} size={20} />
          <TextInput
            accessibilityLabel="Search places"
            value={input}
            onChangeText={setInput}
            onSubmitEditing={submit}
            placeholder="City, country or landmark"
            placeholderTextColor={palette.textMuted}
            returnKeyType="search"
            autoCapitalize="words"
            autoCorrect={false}
            style={styles.input}
          />
          {input.length > 0 && (
            <Pressable accessibilityLabel="Clear search" accessibilityRole="button" hitSlop={8} onPress={() => { setInput(''); setQuery(''); setSelected(null); }} style={styles.clearButton}>
              <X color={palette.textMuted} size={19} />
            </Pressable>
          )}
          <Pressable accessibilityLabel="Search places" accessibilityRole="button" accessibilityState={{ disabled: input.trim().length < 2 }} onPress={submit} disabled={input.trim().length < 2} style={({ pressed }) => [styles.searchButton, input.trim().length < 2 && styles.disabled, pressed && styles.pressed]}>
            <Text style={styles.searchButtonLabel}>Search</Text>
          </Pressable>
        </View>

        <StatusBanner
          offline={!online}
          cached={search.data?.cached || dossier.data?.cached}
          error={(search.error || dossier.error)?.message ?? null}
        />

        {search.isFetching && !selected && <ActivityIndicator color={palette.gold} style={styles.loader} />}

        {!selected && search.data?.data && search.data.data.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>SEARCH RESULTS</Text>
            <View style={styles.resultList}>
              {search.data.data.map((result) => (
                <Pressable
                  key={`${result.lat}:${result.lng}:${result.name}`}
                  accessibilityLabel={`Open dossier for ${result.name}`}
                  accessibilityRole="button"
                  onPress={() => choose(result)}
                  style={({ pressed }) => [styles.result, pressed && styles.pressed]}>
                  <View style={styles.resultIcon}><MapPin color={palette.cyan} size={18} /></View>
                  <View style={styles.resultCopy}>
                    <Text style={styles.resultName}>{result.name}</Text>
                    <Text style={styles.resultContext} numberOfLines={1}>{result.context || coordinates(result.lat, result.lng)}</Text>
                  </View>
                  <Text style={styles.resultKind}>{result.kind.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {!selected && query.length > 0 && !search.isFetching && search.data?.data?.length === 0 && (
          <EmptyState icon={Search} title="No places found" body={`No results matched “${query}”. Check the spelling or try a broader place name.`} />
        )}

        {selected && (
          <DossierCard
            result={selected}
            dossier={dossier.data}
            loading={dossier.isLoading}
            error={dossier.error?.message}
            onMap={viewOnMap}
            onSave={saveDossier}
          />
        )}

        {!selected && !query && recent.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionLabel}>RECENT SEARCHES</Text>
              <Text style={styles.localLabel}>ON THIS DEVICE</Text>
            </View>
            <View style={styles.resultList}>
              {recent.map((item) => {
                const result: GeoResult = { name: item.name, context: item.context, lat: item.lat, lng: item.lng, kind: 'place', source: 'photon' };
                return (
                  <Pressable
                    key={item.id}
                    accessibilityLabel={`Open recent search ${item.name}`}
                    accessibilityRole="button"
                    onPress={() => choose(result, item.query)}
                    style={({ pressed }) => [styles.result, pressed && styles.pressed]}>
                    <View style={styles.resultIcon}><Clock3 color={palette.textMuted} size={17} /></View>
                    <View style={styles.resultCopy}>
                      <Text style={styles.resultName}>{item.name}</Text>
                      <Text style={styles.resultContext} numberOfLines={1}>{item.context || coordinates(item.lat, item.lng)}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {!selected && !query && recent.length === 0 && (
          <EmptyState icon={Search} title="Search the world" body="Find a place, inspect public geographic context, then save the dossier locally or jump straight to the map." />
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 920, alignSelf: 'center', padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.lg },
  searchBar: { minHeight: 58, borderRadius: radius.lg, borderWidth: 1, borderColor: palette.lineStrong, backgroundColor: palette.panel, paddingLeft: spacing.lg, paddingRight: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  input: { flex: 1, height: 54, color: palette.text, fontFamily: type.sans, fontSize: 15 },
  clearButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  searchButton: { height: 44, borderRadius: radius.md, backgroundColor: palette.gold, paddingHorizontal: spacing.lg, alignItems: 'center', justifyContent: 'center' },
  searchButtonLabel: { color: palette.ink, fontFamily: type.sans, fontSize: 12, fontWeight: '800' },
  disabled: { opacity: 0.36 },
  pressed: { opacity: 0.7 },
  loader: { padding: spacing.xl },
  section: { gap: spacing.sm },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionLabel: { color: palette.textMuted, fontFamily: type.mono, fontSize: 9, fontWeight: '800', letterSpacing: 1.25 },
  localLabel: { color: palette.cyan, fontFamily: type.mono, fontSize: 8 },
  resultList: { borderRadius: radius.lg, borderWidth: 1, borderColor: palette.line, overflow: 'hidden' },
  result: { minHeight: 66, paddingHorizontal: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.line, backgroundColor: palette.panel, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  resultIcon: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: palette.navy, alignItems: 'center', justifyContent: 'center' },
  resultCopy: { flex: 1, minWidth: 0 },
  resultName: { color: palette.text, fontFamily: type.sans, fontWeight: '700', fontSize: 14 },
  resultContext: { marginTop: 3, color: palette.textMuted, fontFamily: type.sans, fontSize: 11 },
  resultKind: { color: palette.gold, fontFamily: type.mono, fontSize: 8 },
});
