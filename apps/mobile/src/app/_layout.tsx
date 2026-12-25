import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Tabs } from 'expo-router';
import Head from 'expo-router/head';
import { StatusBar } from 'expo-status-bar';
import { Bookmark, Map, Newspaper, Search, Settings } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LaunchScreen } from '@/components/launch-screen';
import { useIntelStore } from '@/store/intel-store';
import { palette, type } from '@/theme/tokens';
import { isPhoneLandscape } from '@/utils/layout';

function StoreBootstrap({ ready, children }: { ready: boolean; children: React.ReactNode }) {
  const hydrate = useIntelStore((state) => state.hydrate);

  useEffect(() => {
    hydrate().catch(() => {
      // The online experience remains usable if local persistence is unavailable.
    });
  }, [hydrate]);

  return ready ? children : null;
}

export default function RootLayout() {
  const insets = useSafeAreaInsets();
  // Keep the tabs above the home indicator and the rounded screen corners.
  // A phone on its side has little height to spare, so the bar is slimmer there.
  const landscape = isPhoneLandscape(useWindowDimensions());
  const tabBarStyle = landscape
    ? { height: 40 + Math.min(insets.bottom, 14), paddingTop: 0, paddingBottom: Math.min(insets.bottom, 14) }
    : { height: 61 + Math.max(insets.bottom, 7), paddingBottom: Math.max(insets.bottom, 7) };
  const [launch, setLaunch] = useState<'loading' | 'opening' | 'done'>('loading');
  const openApp = useCallback(() => setLaunch('opening'), []);
  const finishLaunch = useCallback(() => setLaunch('done'), []);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );

  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        {/* On iOS, Head sets up Handoff, which this app does not use. */}
        {Platform.OS === 'web' && (
          <Head>
            <title>WorldOSView Mobile</title>
            <meta
              name="description"
              content="WorldOSView mobile open-source intelligence workspace"
            />
          </Head>
        )}
        <StoreBootstrap ready={launch !== 'loading'}>
          <StatusBar style="light" />
          <Tabs
            screenOptions={{
              headerShown: false,
              sceneStyle: { backgroundColor: palette.ink },
              tabBarActiveTintColor: palette.gold,
              tabBarInactiveTintColor: palette.textMuted,
              tabBarLabelStyle: styles.tabLabel,
              tabBarStyle: [styles.tabBar, tabBarStyle],
              tabBarItemStyle: styles.tabItem,
              tabBarHideOnKeyboard: true,
            }}>
            <Tabs.Screen name="index" options={{ title: 'Map', tabBarIcon: ({ color, size }) => <Map color={color} size={size} /> }} />
            <Tabs.Screen name="feed" options={{ title: 'Feed', tabBarIcon: ({ color, size }) => <Newspaper color={color} size={size} /> }} />
            <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: ({ color, size }) => <Search color={color} size={size} /> }} />
            <Tabs.Screen name="saved" options={{ title: 'Saved', tabBarIcon: ({ color, size }) => <Bookmark color={color} size={size} /> }} />
            <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: ({ color, size }) => <Settings color={color} size={size} /> }} />
          </Tabs>
        </StoreBootstrap>
        {launch !== 'done' && <LaunchScreen onReady={openApp} onDone={finishLaunch} />}
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.ink },
  tabBar: { paddingTop: 7, backgroundColor: palette.navy, borderTopColor: palette.line, borderTopWidth: StyleSheet.hairlineWidth },
  tabItem: { paddingVertical: 2 },
  tabLabel: { fontFamily: type.sans, fontSize: 10, fontWeight: '700' },
});
