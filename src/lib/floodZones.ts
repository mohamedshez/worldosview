import areas from './data/portugal-hazards.json';

/**
 * Two public sources on where floods are likely:
 *  - Copernicus GloFAS: a worldwide map of how deep rivers would flood in a
 *    1-in-100-year event. A model of large rivers, too coarse for one address.
 *  - ThinkHazard! (GFDRR, World Bank): a hazard rating for each district and
 *    island of Portugal. It covers coast and town flooding, and small islands,
 *    which the river map leaves out.
 */

export const HAZARD_LEVELS = ['very low', 'low', 'medium', 'high'] as const;
export type HazardLevel = typeof HAZARD_LEVELS[number];

export interface HazardArea {
  id: number;
  name: string;
  region: string;
  lat: number;
  lng: number;
  /** Ratings by hazard. A hazard without a rating has no data; it is not safe. */
  hazards: Record<string, HazardLevel>;
  /** The highest of the river, urban and coastal flood ratings; null without data. */
  flood: HazardLevel | null;
  url: string;
}

export function highestFloodLevel(hazards: Record<string, string>): HazardLevel | null {
  const rank = Math.max(-1, ...Object.entries(hazards)
    .filter(([name]) => name.endsWith('flood'))
    .map(([, level]) => HAZARD_LEVELS.indexOf(level as HazardLevel)));
  return rank < 0 ? null : HAZARD_LEVELS[rank];
}

export const portugalHazards: HazardArea[] = areas.map(area => {
  const hazards = area.hazards as unknown as Record<string, HazardLevel>;
  return { ...area, hazards, flood: highestFloodLevel(hazards) };
});
