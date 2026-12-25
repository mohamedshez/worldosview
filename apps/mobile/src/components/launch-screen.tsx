import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useIntelData } from '@/hooks/use-intel-data';
import { useIntelStore } from '@/store/intel-store';
import { palette, radius, type } from '@/theme/tokens';
import { isPhoneLandscape } from '@/utils/layout';

/** Matches the native launch image in app.json, so the logo does not move when this takes over. */
const LOGO_SIZE = 180;
/** Slow connections continue on the map, which shows its own loading state. */
const LONGEST_WAIT_MS = 5_000;
/** Time for the map to draw behind this screen before it fades. */
const MAP_START_MS = 350;

SplashScreen.preventAutoHideAsync().catch(() => {});

interface LaunchScreenProps {
  /** The bar is full: mount the app behind this screen. */
  onReady: () => void;
  /** The screen has faded out and can be removed. */
  onDone: () => void;
}

/**
 * Covers the app while it starts. The bar follows real steps: the device store, then each feed.
 * The app mounts only once the bar is full, because starting the map would freeze the bar.
 */
export function LaunchScreen({ onReady, onDone }: LaunchScreenProps) {
  const landscape = isPhoneLandscape(useWindowDimensions());
  const hydrated = useIntelStore((state) => state.hydrated);
  const { earthquakes, fires } = useIntelData();
  const [visible, setVisible] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [fill] = useState(() => new Animated.Value(0));
  const [opacity] = useState(() => new Animated.Value(1));

  // A feed that failed is settled too: the map explains what went wrong.
  const settled = [!earthquakes.isLoading, !fires.isLoading].filter(Boolean).length;
  const ready = hydrated && (settled === 2 || timedOut);
  const progress = ready ? 1 : 0.15 + (hydrated ? 0.25 : 0) + settled * 0.25;

  // Removes the native launch image, which looks the same but has no bar.
  const reveal = useCallback(() => {
    SplashScreen.hideAsync().catch(() => {});
    setVisible(true);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setTimedOut(true);
      reveal();
    }, LONGEST_WAIT_MS);
    return () => clearTimeout(timer);
  }, [reveal]);

  useEffect(() => {
    if (!visible) return;
    const animation = Animated.timing(fill, {
      toValue: progress,
      duration: 600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start(({ finished }) => {
      if (!finished || !ready) return;
      onReady();
      Animated.timing(opacity, {
        toValue: 0,
        duration: 280,
        delay: MAP_START_MS,
        useNativeDriver: Platform.OS !== 'web',
      }).start(onDone);
    });
    return () => animation.stop();
  }, [fill, onDone, onReady, opacity, progress, ready, visible]);

  return (
    <Animated.View style={[styles.root, { opacity }]} accessibilityViewIsModal>
      <Image
        source={require('../../assets/images/worldosview-splash.png')}
        style={styles.logo}
        onDisplay={reveal}
        onError={reveal}
        accessible={false}
      />
      <View style={[styles.details, landscape && styles.detailsLandscape]}>
        <Text style={styles.wordmark}>
          WORLD<Text style={styles.accent}>OS</Text>VIEW
        </Text>
        {!landscape && <Text style={styles.tagline}>Open intelligence console</Text>}
        <View
          style={[styles.track, landscape && styles.trackLandscape]}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Loading WorldOSView"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}>
          <Animated.View style={[styles.bar, { transform: [{ scaleX: fill }] }]} />
        </View>
        <Text style={styles.status}>
          {ready ? 'Opening the map' : hydrated ? 'Loading live events' : 'Opening saved items'}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.ink,
  },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
  // Hangs below the centred logo without pushing it up.
  details: { position: 'absolute', top: '50%', marginTop: LOGO_SIZE / 2 + 32, alignItems: 'center' },
  detailsLandscape: { marginTop: LOGO_SIZE / 2 + 8 },
  wordmark: { color: palette.text, fontFamily: type.sans, fontSize: 24, fontWeight: '700', letterSpacing: 3 },
  accent: { color: palette.gold },
  tagline: { marginTop: 6, color: palette.textMuted, fontFamily: type.sans, fontSize: 14 },
  track: {
    width: 200,
    height: 3,
    marginTop: 36,
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: palette.line,
  },
  trackLandscape: { marginTop: 10 },
  bar: { height: 3, borderRadius: radius.pill, backgroundColor: palette.gold, transformOrigin: 'left' },
  status: { marginTop: 10, color: palette.textMuted, fontFamily: type.sans, fontSize: 12 },
});
