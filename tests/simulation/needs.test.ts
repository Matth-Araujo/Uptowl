import { describe, expect, it } from 'vitest';
import {
  applyNeedDelta,
  clampNeed,
  createInitialNeeds,
  getOverallWellbeing,
  tickNeeds,
} from '@/simulation/needs';

describe('needs simulation', () => {
  it('clamps values strictly within 0..100', () => {
    expect(clampNeed(-50)).toBe(0);
    expect(clampNeed(150)).toBe(100);
    expect(clampNeed(Number.NaN)).toBe(0);
  });

  it('decays needs over in-game time', () => {
    const initial = createInitialNeeds();
    const afterTwoHours = tickNeeds(initial, 120);
    expect(afterTwoHours.energy).toBeLessThan(initial.energy);
    expect(afterTwoHours.hunger).toBeLessThan(initial.hunger);
    expect(afterTwoHours.mood).toBeLessThan(initial.mood);
  });

  it('penalizes mood faster when energy or hunger is critical', () => {
    const healthy = tickNeeds({ energy: 80, hunger: 80, mood: 80 }, 60);
    const starving = tickNeeds({ energy: 80, hunger: 10, mood: 80 }, 60);
    expect(starving.mood).toBeLessThan(healthy.mood);
  });

  it('applies deltas and computes overall wellbeing', () => {
    const updated = applyNeedDelta({ energy: 50, hunger: 40, mood: 60 }, { energy: 100, hunger: -50 });
    expect(updated.energy).toBe(100);
    expect(updated.hunger).toBe(0);
    expect(updated.mood).toBe(60);
    expect(getOverallWellbeing(updated)).toBe(53);
  });
});
