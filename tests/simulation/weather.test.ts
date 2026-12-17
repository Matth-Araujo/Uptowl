import { describe, expect, it } from 'vitest';
import {
  getAtmosphereState,
  getNextWeatherCycle,
  pickDynamicWeather,
} from '@/simulation/weather';

describe('weather & atmosphere simulation', () => {
  it('activates rain particles and thicker fog during rainy weather', () => {
    const sunny = getAtmosphereState(12 * 60, 'sunny');
    const rainy = getAtmosphereState(12 * 60, 'rain');

    expect(sunny.rainIntensity).toBe(0);
    expect(rainy.rainIntensity).toBe(1);
    expect(rainy.fogDensity).toBeGreaterThan(sunny.fogDensity);
    expect(rainy.sunIntensity).toBeLessThan(sunny.sunIntensity);
  });

  it('activates city night lights after dusk and turns them off at noon', () => {
    const noon = getAtmosphereState(12 * 60, 'sunny');
    const midnight = getAtmosphereState(1 * 60, 'sunny');

    expect(noon.nightLightsFactor).toBe(0);
    expect(midnight.nightLightsFactor).toBeGreaterThan(0.8);
  });

  it('cycles through all weather states deterministically', () => {
    expect(getNextWeatherCycle('sunny')).toBe('cloudy');
    expect(getNextWeatherCycle('cloudy')).toBe('rain');
    expect(getNextWeatherCycle('rain')).toBe('sunset');
    expect(getNextWeatherCycle('sunset')).toBe('sunny');

    const w1 = pickDynamicWeather(3, 600);
    const w2 = pickDynamicWeather(3, 600);
    expect(w1).toBe(w2);
  });
});
