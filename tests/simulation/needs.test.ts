import { describe, expect, it } from 'vitest';
import {
  applyNeedDelta,
  clampNeed,
  createInitialNeeds,
  getOverallWellbeing,
  tickNeeds,
} from '@/simulation/needs';

describe('needs simulation (energy, hunger, social, fun & mood)', () => {
  it('clamps values strictly within 0..100', () => {
    expect(clampNeed(-50)).toBe(0);
    expect(clampNeed(150)).toBe(100);
    expect(clampNeed(Number.NaN)).toBe(0);
  });

  it('decays all four core needs and mood over in-game time', () => {
    const initial = createInitialNeeds();
    const afterTwoHours = tickNeeds(initial, 120);
    expect(afterTwoHours.energy).toBeLessThan(initial.energy);
    expect(afterTwoHours.hunger).toBeLessThan(initial.hunger);
    expect(afterTwoHours.social).toBeLessThan(initial.social);
    expect(afterTwoHours.fun).toBeLessThan(initial.fun);
    expect(afterTwoHours.mood).toBeLessThan(initial.mood);
  });

  it('penalizes mood faster when energy, hunger, social or fun is critical', () => {
    const healthy = tickNeeds({ energy: 80, hunger: 80, social: 80, fun: 80, mood: 80 }, 60);
    const starving = tickNeeds({ energy: 80, hunger: 10, social: 80, fun: 80, mood: 80 }, 60);
    const lonely = tickNeeds({ energy: 80, hunger: 80, social: 10, fun: 80, mood: 80 }, 60);
    expect(starving.mood).toBeLessThan(healthy.mood);
    expect(lonely.mood).toBeLessThan(healthy.mood);
  });

  it('applies deltas and computes overall wellbeing across 4 core needs', () => {
    const updated = applyNeedDelta(
      { energy: 50, hunger: 40, social: 60, fun: 80, mood: 60 },
      { energy: 100, hunger: -50, social: 20 },
    );
    expect(updated.energy).toBe(100);
    expect(updated.hunger).toBe(0);
    expect(updated.social).toBe(80);
    expect(updated.fun).toBe(80);
    expect(getOverallWellbeing(updated)).toBe(65);
  });
});
