import { describe, expect, it } from 'vitest';
import { HAZARD_LEVELS, highestFloodLevel, portugalHazards } from './floodZones';

describe('highestFloodLevel', () => {
  it('takes the worst of the flood ratings and ignores other hazards', () => {
    expect(highestFloodLevel({ 'River flood': 'low', 'Coastal flood': 'medium', Wildfire: 'high' })).toBe('medium');
  });
  it('is null, not "very low", when there is no flood data', () => {
    expect(highestFloodLevel({ Earthquake: 'high' })).toBeNull();
  });
});

describe('the stored ratings', () => {
  it('cover Portugal with known levels, positions and report links', () => {
    expect(portugalHazards).toHaveLength(29);
    for (const area of portugalHazards) {
      expect(area.lat).toBeGreaterThan(32);
      expect(area.lat).toBeLessThan(43);
      expect(area.lng).toBeGreaterThan(-32);
      expect(area.lng).toBeLessThan(-6);
      expect(area.url).toMatch(/^https:\/\/thinkhazard\.org\/en\/report\/\d+/);
      for (const level of Object.values(area.hazards)) expect(HAZARD_LEVELS).toContain(level);
    }
    expect(portugalHazards.find(a => a.id === 2402)).toMatchObject({ name: 'Ilha do Faial', flood: 'medium' });
  });
});
