import { API_BASE_URL } from '@/api/client';
import { Screen } from '@/components/screen';
import { useConnectivity } from '@/hooks/use-intel-data';
import { useIntelStore } from '@/store/intel-store';
import { palette, radius, spacing, type } from '@/theme/tokens';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { Droplets, Database, ExternalLink, Globe2, MapPinned, Radio, ShieldCheck, Trash2 } from 'lucide-react-native';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <View style={styles.section}><Text style={styles.sectionTitle}>{title}</Text><View style={styles.panel}>{children}</View></View>;
}

function SettingRow({ icon: Icon, title, body, value, onChange }: { icon: typeof Radio; title: string; body: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.row}>
      <View style={styles.icon}><Icon color={palette.cyan} size={18} /></View>
      <View style={styles.rowCopy}><Text style={styles.rowTitle}>{title}</Text><Text style={styles.rowBody}>{body}</Text></View>
      <Switch
        accessibilityLabel={`${title} map layer`}
        accessibilityHint={body}
        accessibilityRole="switch"
        accessibilityState={{ checked: value }}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: palette.lineStrong, true: 'rgba(245,185,66,.48)' }}
        thumbColor={value ? palette.gold : palette.textMuted}
      />
    </View>
  );
}

function LinkRow({ title, path }: { title: string; path: string }) {
  return (
    <Pressable
      accessibilityLabel={title}
      accessibilityHint="Opens in your browser"
      accessibilityRole="link"
      onPress={() => { Linking.openURL(`https://osint.shez.app${path}`).catch(() => {}); }}
      style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}>
      <Text style={[styles.rowTitle, styles.linkTitle]}>{title}</Text>
      <ExternalLink color={palette.textMuted} size={16} />
    </Pressable>
  );
}

export default function SettingsScreen() {
  const layers = useIntelStore((state) => state.layers);
  const setLayer = useIntelStore((state) => state.setLayer);
  const recent = useIntelStore((state) => state.recentSearches);
  const clearRecent = useIntelStore((state) => state.clearRecent);
  const { online } = useConnectivity();

  const update = async (key: keyof typeof layers, value: boolean) => {
    await Haptics.selectionAsync();
    if (key === 'location' && value) {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) return;
    }
    await setLayer(key, value);
  };

  return (
    <Screen title="Settings" subtitle="DEVICE & DATA CONTROLS" padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <Section title="MAP LAYERS">
          <SettingRow icon={Radio} title="Earthquakes" body="USGS worldwide M2.5+ from the last 24 hours, and IPMA M2.0+ around Portugal from the last 7 days" value={layers.earthquakes} onChange={(value) => update('earthquakes', value)} />
          <SettingRow icon={Globe2} title="Thermal events" body="NASA FIRMS fire detections and EONET volcanoes" value={layers.fires} onChange={(value) => update('fires', value)} />
          <SettingRow icon={Droplets} title="Flood risk zones" body="Copernicus river flood model worldwide, and ThinkHazard! ratings for Portugal" value={layers.floodZones} onChange={(value) => update('floodZones', value)} />
          <SettingRow icon={MapPinned} title="My location" body="Show foreground location while the app is in use" value={layers.location} onChange={(value) => update('location', value)} />
        </Section>

        <Section title="DATA CONNECTION">
          <View style={styles.infoRow}>
            <View style={styles.icon}><Database color={palette.gold} size={18} /></View>
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>WorldOSView API</Text>
              <Text style={styles.endpoint} numberOfLines={1}>{API_BASE_URL}</Text>
            </View>
            <View style={[styles.status, !online && styles.statusOffline]}><Text style={[styles.statusLabel, !online && styles.statusLabelOffline]}>{online ? 'ONLINE' : 'OFFLINE'}</Text></View>
          </View>
          <View style={styles.note}><Text style={styles.noteText}>Successful public-data responses are cached locally. Saved items, layer choices, and recent searches stay in private local app storage.</Text></View>
        </Section>

        <Section title="PRIVACY & SAFETY">
          <View style={styles.safety}>
            <ShieldCheck color={palette.success} size={22} />
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Public-source mode</Text>
              <Text style={styles.rowBody}>This release intentionally excludes active scanning, CCTV, AIS, and AI analysis. Location is requested only after you turn it on and is not sent to our server. The map loads the area in view from OpenFreeMap and, with flood zones on, from Copernicus.</Text>
            </View>
          </View>
          <LinkRow title="Privacy policy" path="/privacy" />
          <LinkRow title="Support" path="/support" />
        </Section>

        <Section title="DEVICE HISTORY">
          <Pressable
            accessibilityLabel={`Clear ${recent.length} recent ${recent.length === 1 ? 'search' : 'searches'}`}
            accessibilityRole="button"
            accessibilityState={{ disabled: !recent.length }}
            disabled={!recent.length}
            onPress={async () => { await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); await clearRecent(); }}
            style={({ pressed }) => [styles.clearButton, !recent.length && styles.disabled, pressed && styles.pressed]}>
            <Trash2 color={palette.danger} size={17} />
            <Text style={styles.clearLabel}>Clear {recent.length} recent {recent.length === 1 ? 'search' : 'searches'}</Text>
          </Pressable>
        </Section>

        <Text style={styles.version}>WORLDOSVIEW MOBILE · NATIVE v{Constants.expoConfig?.version ?? '1.0.0'}</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 920, alignSelf: 'center', padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.xl },
  section: { gap: spacing.sm },
  sectionTitle: { color: palette.textMuted, fontFamily: type.mono, fontSize: 9, fontWeight: '800', letterSpacing: 1.25 },
  panel: { borderRadius: radius.lg, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.panel, overflow: 'hidden' },
  row: { minHeight: 76, padding: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.line, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  infoRow: { minHeight: 76, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: palette.navy, alignItems: 'center', justifyContent: 'center' },
  rowCopy: { flex: 1, minWidth: 0 },
  rowTitle: { color: palette.text, fontFamily: type.sans, fontSize: 13, fontWeight: '700' },
  rowBody: { marginTop: 3, color: palette.textMuted, fontFamily: type.sans, fontSize: 11, lineHeight: 16 },
  endpoint: { marginTop: 3, color: palette.cyanSoft, fontFamily: type.mono, fontSize: 10 },
  status: { paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: 'rgba(73,214,162,.12)' },
  statusOffline: { backgroundColor: 'rgba(145,165,184,.12)' },
  statusLabel: { color: palette.success, fontFamily: type.mono, fontSize: 8, fontWeight: '800' },
  statusLabelOffline: { color: palette.textMuted },
  note: { padding: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.line, backgroundColor: palette.navy },
  noteText: { color: palette.textMuted, fontFamily: type.sans, fontSize: 11, lineHeight: 17 },
  safety: { padding: spacing.lg, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  linkRow: { minHeight: 48, paddingHorizontal: spacing.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.line, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  linkTitle: { flex: 1 },
  clearButton: { height: 48, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  clearLabel: { color: palette.danger, fontFamily: type.sans, fontSize: 12, fontWeight: '700' },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.7 },
  version: { color: palette.textMuted, fontFamily: type.mono, fontSize: 8, letterSpacing: 1, textAlign: 'center' },
});
