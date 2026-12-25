import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';

import type { IntelEvent, SavedIntel } from '@/types/intel';
import { coordinates } from '@/utils/format';

export async function shareIntel(item: IntelEvent | SavedIntel) {
  const message = [
    item.title,
    item.subtitle,
    coordinates(item.lat, item.lng),
    'Source: WorldOSView',
  ].join('\n');
  await Share.share({ title: item.title, message });
}
export async function exportSavedIntel(items: SavedIntel[]) {
  const payload = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      source: 'WorldOSView mobile',
      count: items.length,
      items,
    },
    null,
    2,
  );

  if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) {
    await Share.share({ title: 'WorldOSView saved intelligence', message: payload });
    return;
  }

  const file = new File(Paths.cache, `worldosview-export-${Date.now()}.json`);
  file.create({ overwrite: true });
  file.writeSync(payload);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Export WorldOSView intelligence',
    UTI: 'public.json',
  });
}
