import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
  UserLocation,
  type CameraRef,
} from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { OPENFREEMAP_STYLE_URL, palette } from '@/theme/tokens';
import type { IntelEvent, MapFocus } from '@/types/intel';

interface IntelMapProps {
  events: IntelEvent[];
  showEarthquakes: boolean;
  showFires: boolean;
  showLocation: boolean;
  focus?: MapFocus | null;
  onSelect: (event: IntelEvent) => void;
}

function eventCollection(events: IntelEvent[], kind: 'earthquake' | 'thermal') {
  const filtered = events.filter((event) =>
    kind === 'earthquake' ? event.kind === 'earthquake' : event.kind === 'fire' || event.kind === 'volcano',
  );
  return {
    type: 'FeatureCollection' as const,
    features: filtered.map((event) => ({
      type: 'Feature' as const,
      id: event.id,
      geometry: { type: 'Point' as const, coordinates: [event.lng, event.lat] },
      properties: {
        eventId: event.id,
        severity: event.severity,
        volcano: event.kind === 'volcano' ? 1 : 0,
      },
    })),
  };
}

export function IntelMap({
  events,
  showEarthquakes,
  showFires,
  showLocation,
  focus,
  onSelect,
}: IntelMapProps) {
  const camera = useRef<CameraRef>(null);
  const quakeData = useMemo(() => eventCollection(events, 'earthquake'), [events]);
  const fireData = useMemo(() => eventCollection(events, 'thermal'), [events]);

  useEffect(() => {
    if (!focus) return;
    camera.current?.flyTo({ center: [focus.lng, focus.lat], zoom: 7, duration: 900 });
  }, [focus]);

  const handlePress = (pressedId?: string | number | null) => {
    if (!pressedId) return;
    const match = events.find((event) => event.id === String(pressedId));
    if (match) onSelect(match);
  };

  return (
    <View style={styles.root}>
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={OPENFREEMAP_STYLE_URL}
        logo={false}
        attribution
        attributionPosition={{ bottom: 8, right: 8 }}
        compass
        compassPosition={{ top: 88, right: 12 }}
        scaleBar={false}
        tintColor={palette.gold}>
        <Camera
          ref={camera}
          minZoom={1}
          maxZoom={18}
          initialViewState={{ center: [10, 24], zoom: 1.8 }}
        />
        {showLocation && <UserLocation animated minDisplacement={8} />}

        {showEarthquakes && (
          <GeoJSONSource
            id="earthquakes-source"
            data={quakeData}
            hitbox={{ top: 16, right: 16, bottom: 16, left: 16 }}
            onPress={(event) => {
              event.stopPropagation();
              handlePress(event.nativeEvent.features[0]?.properties?.eventId as string | undefined);
            }}>
            <Layer
              id="earthquake-halo"
              type="circle"
              paint={{
                'circle-color': palette.cyan,
                'circle-opacity': 0.16,
                'circle-radius': ['interpolate', ['linear'], ['get', 'severity'], 0, 8, 1, 22],
              }}
            />
            <Layer
              id="earthquake-points"
              type="circle"
              paint={{
                'circle-color': palette.cyan,
                'circle-radius': ['interpolate', ['linear'], ['get', 'severity'], 0, 3, 1, 9],
                'circle-stroke-color': palette.cyanSoft,
                'circle-stroke-width': 1.2,
                'circle-opacity': 0.86,
              }}
            />
          </GeoJSONSource>
        )}

        {showFires && (
          <GeoJSONSource
            id="thermal-source"
            data={fireData}
            hitbox={{ top: 16, right: 16, bottom: 16, left: 16 }}
            onPress={(event) => {
              event.stopPropagation();
              handlePress(event.nativeEvent.features[0]?.properties?.eventId as string | undefined);
            }}>
            <Layer
              id="thermal-halo"
              type="circle"
              paint={{
                'circle-color': ['case', ['==', ['get', 'volcano'], 1], palette.gold, palette.fire],
                'circle-opacity': 0.14,
                'circle-radius': ['interpolate', ['linear'], ['get', 'severity'], 0, 6, 1, 18],
              }}
            />
            <Layer
              id="thermal-points"
              type="circle"
              paint={{
                'circle-color': ['case', ['==', ['get', 'volcano'], 1], palette.gold, palette.fire],
                'circle-radius': ['interpolate', ['linear'], ['get', 'severity'], 0, 2.5, 1, 7],
                'circle-stroke-color': '#FFE1D6',
                'circle-stroke-width': 0.8,
                'circle-opacity': 0.82,
              }}
            />
          </GeoJSONSource>
        )}
      </Map>
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: palette.navy } });
