import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as Network from 'expo-network';

import {
  fetchEarthquakes,
  fetchFires,
  fetchHazardAreas,
  fetchRegionDossier,
  searchPlaces,
  toIntelEvents,
} from '@/api/client';

export function useIntelData() {
  const earthquakes = useQuery({
    queryKey: ['earthquakes'],
    queryFn: fetchEarthquakes,
    staleTime: 60_000,
    // The server answers on time without a slow source; ask twice more for the rest.
    refetchInterval: ({ state }) =>
      state.data?.data.partial && !state.data.cached && state.dataUpdateCount < 3 ? 2_000 : 3 * 60_000,
    networkMode: 'always',
  });
  const fires = useQuery({
    queryKey: ['fires'],
    queryFn: fetchFires,
    staleTime: 10 * 60_000,
    // The server answers on time without a slow source; ask twice more for the rest.
    refetchInterval: ({ state }) =>
      state.data?.data.partial && !state.data.cached && state.dataUpdateCount < 3 ? 2_000 : 15 * 60_000,
    networkMode: 'always',
  });
  const events = useMemo(
    () => toIntelEvents(earthquakes.data?.data, fires.data?.data),
    [earthquakes.data?.data, fires.data?.data],
  );
  return {
    earthquakes,
    fires,
    events,
    isLoading: earthquakes.isLoading || fires.isLoading,
    isFetching: earthquakes.isFetching || fires.isFetching,
    isCached: Boolean(earthquakes.data?.cached || fires.data?.cached),
    error: earthquakes.error || fires.error,
    refetch: () => Promise.all([earthquakes.refetch(), fires.refetch()]),
  };
}

/** Asked for only once the flood zones layer is on. */
export function useHazardAreas(enabled: boolean) {
  return useQuery({
    queryKey: ['hazard-areas'],
    queryFn: fetchHazardAreas,
    enabled,
    staleTime: 24 * 60 * 60_000,
    networkMode: 'always',
  });
}

export function usePlaceSearch(query: string) {
  return useQuery({
    queryKey: ['place-search', query.trim().toLowerCase()],
    queryFn: () => searchPlaces(query),
    enabled: query.trim().length >= 2,
    staleTime: 10 * 60_000,
    networkMode: 'always',
  });
}

export function useDossier(lat?: number, lng?: number) {
  return useQuery({
    queryKey: ['dossier', lat, lng],
    queryFn: () => fetchRegionDossier(lat!, lng!),
    enabled: Number.isFinite(lat) && Number.isFinite(lng),
    staleTime: 60 * 60_000,
    // The server answers on time without a slow provider; ask twice more for the rest.
    refetchInterval: ({ state }) =>
      state.data?.data.partial && !state.data.cached && state.dataUpdateCount < 3 ? 2_000 : false,
    networkMode: 'always',
  });
}

export function useConnectivity() {
  const state = Network.useNetworkState();
  return {
    online: state.isConnected !== false && state.isInternetReachable !== false,
    pending: state.isConnected == null,
  };
}
