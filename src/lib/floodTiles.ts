/** GloFAS river flood depth, 1-in-100-year event. Loaded by the browser, one image per map tile. */
export const FLOOD_TILES = 'https://ows.globalfloods.eu/glofas-ows/ows.py?service=WMS&version=1.3.0&request=GetMap&layers=FloodHazard100y&styles=&format=image/png&transparent=true&crs=EPSG:3857&width=256&height=256&bbox={bbox-epsg-3857}';

/** Attribution that the map shows while the river flood tiles are on. */
export const FLOOD_ATTRIBUTION = '<a href="https://global-flood.emergency.copernicus.eu/" target="_blank" rel="noopener">Generated using Copernicus Emergency Management Service information</a>';

/** The colours that GloFAS draws its depths in. */
export const FLOOD_DEPTHS = [
  { color: '#B8DBFF', label: 'under 1 m' },
  { color: '#99CCFF', label: '1–3 m' },
  { color: '#6699FF', label: '3–10 m' },
  { color: '#3366FF', label: 'over 10 m' },
  { color: '#3333FF', label: 'always water' },
] as const;

/** Flood rating of a district or island. */
export const FLOOD_LEVEL_COLORS: Record<string, string> = {
  high: '#D32F2F',
  medium: '#E65100',
  low: '#F9A825',
  'very low': '#66BB6A',
  'no data': '#8A8880',
};
