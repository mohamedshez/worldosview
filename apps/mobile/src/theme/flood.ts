/** GloFAS river flood depth, 1-in-100-year event. The website uses the same tiles: src/lib/floodTiles.ts. */
export const FLOOD_TILES =
  'https://ows.globalfloods.eu/glofas-ows/ows.py?service=WMS&version=1.3.0&request=GetMap&layers=FloodHazard100y&styles=&format=image/png&transparent=true&crs=EPSG:3857&width=256&height=256&bbox={bbox-epsg-3857}';

export const FLOOD_ATTRIBUTION =
  '<a href="https://global-flood.emergency.copernicus.eu/">Generated using Copernicus Emergency Management Service information</a>';

/** The colours that GloFAS draws its depths in. */
export const FLOOD_DEPTHS = [
  { color: '#B8DBFF', label: '<1 m' },
  { color: '#99CCFF', label: '1–3 m' },
  { color: '#6699FF', label: '3–10 m' },
  { color: '#3366FF', label: '>10 m' },
  { color: '#3333FF', label: 'always water' },
] as const;

export const FLOOD_LEVEL_COLORS = {
  high: '#D32F2F',
  medium: '#E65100',
  low: '#F9A825',
  'very low': '#66BB6A',
  'no data': '#8A8880',
} as const;

export const FLOOD_DOT_OUTLINE = '#99CCFF';
