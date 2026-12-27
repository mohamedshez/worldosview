import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { Droplets, Flame, LocateFixed, RefreshCw, Waves, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand-mark';
import { FloodLegend } from '@/components/flood-legend';
import { HazardCard } from '@/components/hazard-card';
import { IntelCard } from '@/components/intel-card';
import { IntelMap } from '@/components/intel-map';
import { LayerChip } from '@/components/layer-chip';
import { StatusBanner } from '@/components/status-banner';
import { useConnectivity, useHazardAreas, useIntelData } from '@/hooks/use-intel-data';
import { useIntelStore } from '@/store/intel-store';
import { FLOOD_DOT_OUTLINE } from '@/theme/flood';
import { palette, radius, shadow, spacing, type } from '@/theme/tokens';
import type { HazardArea, IntelEvent } from '@/types/intel';
import { isPhoneLandscape } from '@/utils/layout';

export default function MapScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const landscape = isPhoneLandscape({ width, height });
  const tablet = width >= 760 && !landscape;
  // Absolutely positioned controls ignore SafeAreaView padding, so inset them here.
  const edgeLeft = insets.left + spacing.md;
  const edgeRight = insets.right + spacing.md;
  // Always an explicit width: swapping `right` for `width` on rotation collapses an open card.
  const selectionWidth = tablet || landscape ? 430 : width - edgeLeft - insets.right - 74;
  const { earthquakes, fires, events, isLoading, isFetching, isCached, error, refetch } = useIntelData();
  const { online } = useConnectivity();
  const layers = useIntelStore((state) => state.layers);
  const setLayer = useIntelStore((state) => state.setLayer);
  const focus = useIntelStore((state) => state.mapFocus);
  const focusMap = useIntelStore((state) => state.focusMap);
  const hazardAreas = useHazardAreas(layers.floodZones);
  const [selected, setSelected] = useState<IntelEvent | null>(null);
  const [selectedArea, setSelectedArea] = useState<HazardArea | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const toggle = async (key: 'earthquakes' | 'fires' | 'floodZones') => {
    await Haptics.selectionAsync();
    if (key === 'floodZones') setSelectedArea(null);
    await setLayer(key, !layers[key]);
  };

  const locate = async () => {
    if (isLocating) return;
    setIsLocating(true);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setLocationError(null);
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setLocationError('Location access is off. Enable it in device settings to center the map.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      await setLayer('location', true);
      focusMap({ lat: position.coords.latitude, lng: position.coords.longitude, label: 'Current location' });
    } catch {
      setLocationError('Unable to get your location right now. Check device location services and try again.');
    } finally {
      setIsLocating(false);
    }
  };

  const layerChips = (
    <>
      <LayerChip label="Earthquakes" count={earthquakes.data?.data.total ?? 0} active={layers.earthquakes} color={palette.cyan} icon={Waves} onPress={() => toggle('earthquakes')} />
      <LayerChip label="Thermal" count={fires.data?.data.total ?? 0} active={layers.fires} color={palette.fire} icon={Flame} onPress={() => toggle('fires')} />
      <LayerChip label="Flood zones" active={layers.floodZones} color={FLOOD_DOT_OUTLINE} icon={Droplets} onPress={() => toggle('floodZones')} />
    </>
  );

  return (
    <View role="main" style={styles.root}>
      <IntelMap
        events={events}
        showEarthquakes={layers.earthquakes}
        showFires={layers.fires}
        showFloodZones={layers.floodZones}
        hazardAreas={hazardAreas.data?.data.areas ?? []}
        showLocation={layers.location}
        focus={focus}
        onSelect={(event) => {
          Haptics.selectionAsync();
          setSelectedArea(null);
          setSelected(event);
        }}
        onSelectArea={(area) => {
          Haptics.selectionAsync();
          setSelected(null);
          setSelectedArea(area);
        }}
      />

      <SafeAreaView edges={['top', 'left', 'right']} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        <View
          pointerEvents="box-none"
          style={[
            styles.topBar,
            landscape && styles.topBarLandscape,
            tablet && styles.topBarTablet,
            tablet && { width: Math.min(width - 48, 1080) },
          ]}>
          {landscape ? (
            <View pointerEvents="box-none" style={styles.landscapeLeft}>
              <View pointerEvents="none"><BrandMark compact /></View>
              {layerChips}
            </View>
          ) : (
            <BrandMark />
          )}
          <View style={[styles.liveGroup, landscape && styles.liveGroupLandscape]}>
            <View style={[styles.liveDot, !online && styles.offlineDot]} />
            <Text style={styles.liveText}>{online ? 'LIVE' : 'OFFLINE'}</Text>
            <Pressable
              accessibilityLabel="Refresh intelligence"
              accessibilityRole="button"
              accessibilityState={{ busy: isFetching, disabled: isFetching }}
              disabled={isFetching}
              hitSlop={3}
              onPress={async () => {
                await Haptics.selectionAsync();
                await refetch();
              }}
              style={({ pressed }) => [styles.iconButton, landscape && styles.iconButtonLandscape, pressed && styles.pressed]}>
              {isFetching ? <ActivityIndicator color={palette.gold} size="small" /> : <RefreshCw color={palette.text} size={17} />}
            </Pressable>
          </View>
        </View>

        {!landscape && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.layersScroll}
            contentContainerStyle={[styles.layers, tablet && styles.layersTablet]}>
            {layerChips}
          </ScrollView>
        )}

        <View pointerEvents="box-none" style={[styles.statusWrap, { left: edgeLeft, right: edgeRight }, landscape && styles.statusWrapLandscape]}>
          <StatusBanner offline={!online} cached={isCached} error={locationError || error?.message} />
        </View>

        <Pressable
          accessibilityLabel={isLocating ? 'Getting current location' : 'Center on my location'}
          accessibilityRole="button"
          accessibilityState={{ busy: isLocating, disabled: isLocating, selected: layers.location }}
          disabled={isLocating}
          onPress={locate}
          style={({ pressed }) => [styles.locate, { right: edgeRight }, layers.location && styles.locateActive, pressed && styles.pressed]}>
          {isLocating
            ? <ActivityIndicator color={layers.location ? palette.ink : palette.gold} size="small" />
            : <LocateFixed color={layers.location ? palette.ink : palette.gold} size={21} />}
        </Pressable>

        {isLoading && events.length === 0 && (
          <View style={styles.loadingCard}>
            <ActivityIndicator color={palette.cyan} />
            <Text style={styles.loadingText}>Acquiring public signals…</Text>
          </View>
        )}

        {layers.floodZones && !selected && !selectedArea && (
          <View style={[styles.selection, { left: tablet ? 36 : edgeLeft, width: selectionWidth }]}>
            <FloodLegend />
          </View>
        )}

        {(selected || selectedArea) && (
          <View style={[styles.selection, { left: tablet ? 36 : edgeLeft, width: selectionWidth }]}>
            <Pressable accessibilityLabel="Close details" accessibilityRole="button" onPress={() => { setSelected(null); setSelectedArea(null); }} style={styles.close}>
              <X color={palette.textMuted} size={17} />
            </Pressable>
            {selected && <IntelCard event={selected} />}
            {selectedArea && <HazardCard area={selectedArea} />}
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.ink },
  topBar: { marginHorizontal: spacing.md, marginTop: spacing.sm, height: 58, borderRadius: radius.lg, borderWidth: 1, borderColor: palette.line, backgroundColor: 'rgba(8,19,33,0.94)', paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', ...shadow },
  // One see-through row, so the map shows (and can be dragged) between the controls.
  topBarLandscape: { height: 44, paddingHorizontal: 0, borderWidth: 0, backgroundColor: 'transparent', shadowOpacity: 0, elevation: 0 },
  landscapeLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  topBarTablet: { alignSelf: 'center' },
  liveGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.success },
  offlineDot: { backgroundColor: palette.textMuted },
  liveText: { color: palette.textMuted, fontFamily: type.mono, fontSize: 9, letterSpacing: 1 },
  iconButton: { width: 38, height: 38, marginLeft: 4, borderRadius: radius.md, borderWidth: 1, borderColor: palette.line, alignItems: 'center', justifyContent: 'center' },
  liveGroupLandscape: { height: 44, paddingLeft: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: palette.line, backgroundColor: 'rgba(8,19,33,0.92)' },
  iconButtonLandscape: { width: 42, height: 42, marginLeft: 0, borderWidth: 0 },
  // ScrollView grows by default, which would cover the map and swallow its touches.
  layersScroll: { flexGrow: 0 },
  layers: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.sm },
  layersTablet: { paddingLeft: 36 },
  statusWrap: { position: 'absolute', top: 126, maxWidth: 430 },
  statusWrapLandscape: { top: 60 },
  locate: { position: 'absolute', bottom: 44, width: 48, height: 48, borderRadius: radius.pill, borderWidth: 1, borderColor: 'rgba(245,185,66,.45)', backgroundColor: 'rgba(8,19,33,.96)', alignItems: 'center', justifyContent: 'center', ...shadow },
  locateActive: { backgroundColor: palette.gold },
  selection: { position: 'absolute', bottom: 20, ...shadow },
  close: { position: 'absolute', zIndex: 2, right: -8, top: -20, width: 44, height: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: palette.lineStrong, backgroundColor: palette.navy, alignItems: 'center', justifyContent: 'center', ...shadow },
  loadingCard: { position: 'absolute', top: '46%', alignSelf: 'center', borderRadius: radius.pill, paddingHorizontal: spacing.lg, height: 44, backgroundColor: palette.scrim, flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  loadingText: { color: palette.text, fontFamily: type.sans, fontSize: 12, fontWeight: '600' },
  pressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },
});
