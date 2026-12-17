import { describe, expect, it } from 'vitest';
import {
  computeDrivingFov,
  computeSkydomePalette,
  expDamp,
  expDampAngle,
} from '@/simulation/cameraMath';

describe('V2 Etapa 1: cameraMath (damping, dynamic FOV & skydome palette)', () => {
  it('damps linearly independent of frame rate and keeps value unchanged when dt <= 0', () => {
    expect(expDamp(10, 50, 10, 0)).toBe(10);
    expect(expDamp(10, 50, 10, -0.1)).toBe(10);

    const oneStep = expDamp(0, 100, 6, 1 / 30);
    const twoSteps = expDamp(expDamp(0, 100, 6, 1 / 60), 100, 6, 1 / 60);
    expect(oneStep).toBeCloseTo(twoSteps, 6);
    expect(oneStep).toBeGreaterThan(0);
    expect(oneStep).toBeLessThan(100);
  });

  it('damps angles across the -PI / +PI wrap boundary via the shortest arc', () => {
    const start = Math.PI - 0.1;
    const target = -Math.PI + 0.1; // 0.2 rad away clockwise
    const next = expDampAngle(start, target, 10, 0.05);
    // Moving across +PI means increasing slightly above start
    expect(next).toBeGreaterThan(start);
    expect(next).toBeLessThan(start + 0.2);
  });

  it('computes dynamic driving FOV smoothly from base to max without overshoot', () => {
    expect(computeDrivingFov(0, 58, 72, 180)).toBe(58);
    expect(computeDrivingFov(10, 58, 72, 180)).toBe(58);

    const mid = computeDrivingFov(96, 58, 72, 180);
    expect(mid).toBeGreaterThan(60);
    expect(mid).toBeLessThan(70);

    expect(computeDrivingFov(180, 58, 72, 180)).toBeCloseTo(72, 5);
    expect(computeDrivingFov(320, 58, 72, 180)).toBe(72);
  });

  it('produces valid normalized sun/moon vectors and day/night/weather sky palettes', () => {
    const noon = computeSkydomePalette(12 * 60, 'sunny');
    const sunLen = Math.hypot(noon.sunDirection.x, noon.sunDirection.y, noon.sunDirection.z);
    const moonLen = Math.hypot(noon.moonDirection.x, noon.moonDirection.y, noon.moonDirection.z);
    expect(sunLen).toBeCloseTo(1, 5);
    expect(moonLen).toBeCloseTo(1, 5);
    expect(noon.sunDirection.y).toBeGreaterThan(0.7);
    expect(noon.sunDiscOpacity).toBeGreaterThan(0.9);
    expect(noon.starOpacity).toBe(0);
    expect(noon.moonOpacity).toBe(0);

    const midnight = computeSkydomePalette(0, 'sunny');
    expect(midnight.sunDirection.y).toBeLessThan(-0.7);
    expect(midnight.starOpacity).toBeGreaterThan(0.7);
    expect(midnight.moonOpacity).toBeGreaterThan(0.7);
    expect(midnight.sunDiscOpacity).toBe(0);

    const rainNight = computeSkydomePalette(0, 'rain');
    expect(rainNight.starOpacity).toBe(0);
    expect(rainNight.cloudOpacity).toBeGreaterThan(0.85);

    const sunset = computeSkydomePalette(18 * 60, 'sunset', -1);
    expect(sunset.sunDirection.z).toBeLessThan(0);
    expect(sunset.sunDiscOpacity).toBeGreaterThan(0.5);
    expect(sunset.horizonHex).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
