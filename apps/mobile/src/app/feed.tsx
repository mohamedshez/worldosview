import { Filter, RefreshCw } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { IntelCard } from '@/components/intel-card';
import { Screen } from '@/components/screen';
import { StatusBanner } from '@/components/status-banner';
import { useConnectivity, useIntelData } from '@/hooks/use-intel-data';
import { palette, radius, spacing, type } from '@/theme/tokens';

type FilterKind = 'all' | 'earthquake' | 'thermal';

export default function FeedScreen() {
  const [filter, setFilter] = useState<FilterKind>('all');
  const { events, isFetching, isCached, error, refetch } = useIntelData();
  const { online } = useConnectivity();
  const visible = useMemo(
    () =>
      events.filter((event) =>
        filter === 'all' ? true : filter === 'earthquake' ? event.kind === 'earthquake' : event.kind !== 'earthquake',
      ),
    [events, filter],
  );

  return (
    <Screen title="Signal feed" subtitle={`${visible.length.toLocaleString()} PUBLIC EVENTS`} padded={false}>
      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <IntelCard event={item} />}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        refreshControl={<RefreshControl refreshing={isFetching} onRefresh={() => void refetch()} tintColor={palette.gold} colors={[palette.gold]} />}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <StatusBanner offline={!online} cached={isCached} error={error?.message} />
            <View style={styles.filters}>
              <Filter color={palette.textMuted} size={16} />
              {(['all', 'earthquake', 'thermal'] as const).map((value) => (
                <Pressable
                  key={value}
                  accessibilityLabel={`Show ${value === 'all' ? 'all signals' : value === 'earthquake' ? 'earthquakes' : 'thermal events'}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filter === value }}
                  onPress={() => setFilter(value)}
                  style={[styles.filter, filter === value && styles.filterActive]}>
                  <Text style={[styles.filterLabel, filter === value && styles.filterLabelActive]}>{value === 'all' ? 'All signals' : value === 'earthquake' ? 'Quakes' : 'Thermal'}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        }
        ListEmptyComponent={<EmptyState icon={RefreshCw} title="No signals available" body="Pull to refresh. If you are offline, a previous snapshot will appear here once one has been stored." />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { width: '100%', maxWidth: 920, alignSelf: 'center', padding: spacing.lg, paddingBottom: spacing.xxl },
  header: { gap: spacing.md, marginBottom: spacing.lg },
  filters: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  filter: { height: 44, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: palette.line, alignItems: 'center', justifyContent: 'center' },
  filterActive: { borderColor: 'rgba(245,185,66,.5)', backgroundColor: 'rgba(245,185,66,.1)' },
  filterLabel: { color: palette.textMuted, fontFamily: type.sans, fontWeight: '600', fontSize: 11 },
  filterLabelActive: { color: palette.goldSoft },
});
