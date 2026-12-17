import { getSunElevation } from '@/simulation/clock';
import type { WeatherType } from '@/types/game';

export interface AtmosphereState {
  skyHex: string;
  fogHex: string;
  fogDensity: number;
  sunIntensity: number;
  sunColorHex: string;
  hemiIntensity: number;
  nightLightsFactor: number;
  rainIntensity: number;
}

export const WEATHER_LABELS: Record<WeatherType, string> = {
  sunny: 'Ensolarado',
  cloudy: 'Nublado',
  rain: 'Chuva',
  sunset: 'Pôr do Sol Dourado',
};

const WEATHER_ORDER: readonly WeatherType[] = ['sunny', 'cloudy', 'rain', 'sunset'];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, clamped));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, clamped));
  const bl = Math.round(lerp(a & 255, b & 255, clamped));
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

/**
 * Pure atmosphere calculation combining time-of-day solar angle and weather state.
 * Drives sky color, fog density, directional sun, ambient fill, streetlights and rain.
 */
export function getAtmosphereState(minuteOfDay: number, weather: WeatherType): AtmosphereState {
  const elevation = getSunElevation(minuteOfDay); // -1..+1
  const dayFactor = Math.max(0, Math.min(1, (elevation + 0.15) / 0.85));
  const naturalSunsetFactor = Math.max(0, Math.min(1, 1 - Math.abs(elevation - 0.08) * 3.4));
  const sunsetFactor = weather === 'sunset' ? Math.max(0.75, naturalSunsetFactor) : naturalSunsetFactor;
  const nightLightsFactor = Math.max(0, Math.min(1, 1 - dayFactor * 1.35));

  let skyHex = lerpHex('#081024', '#60a5fa', dayFactor);
  skyHex = lerpHex(skyHex, '#fb923c', sunsetFactor * 0.62);

  let sunIntensity = 0.22 + dayFactor * 2.15;
  let hemiIntensity = 0.3 + dayFactor * 0.68;
  let fogDensity = 0.0024;
  let sunColorHex = lerpHex('#fff7ed', '#fb923c', sunsetFactor * 0.72);
  let rainIntensity = 0;

  if (weather === 'cloudy') {
    skyHex = lerpHex(skyHex, '#64748b', 0.55);
    sunIntensity *= 0.58;
    hemiIntensity *= 0.88;
    fogDensity = 0.0042;
  } else if (weather === 'rain') {
    skyHex = lerpHex(skyHex, '#334155', 0.72);
    sunIntensity *= 0.42;
    hemiIntensity *= 0.78;
    fogDensity = 0.0062;
    rainIntensity = 1;
  } else if (weather === 'sunset') {
    skyHex = lerpHex(skyHex, '#f97316', 0.45);
    sunColorHex = '#fb923c';
    fogDensity = 0.0034;
  }

  return {
    skyHex,
    fogHex: skyHex,
    fogDensity,
    sunIntensity,
    sunColorHex,
    hemiIntensity,
    nightLightsFactor,
    rainIntensity,
  };
}

/**
 * Deterministically picks the next weather state given day & hour bucket (every 4 in-game hours).
 */
export function pickDynamicWeather(day: number, minuteOfDay: number): WeatherType {
  const bucket = Math.floor(minuteOfDay / 240); // 6 buckets per day
  const hash = Math.abs((day * 31 + bucket * 17) % 10);
  if (hash <= 4) return 'sunny';
  if (hash <= 6) return 'cloudy';
  if (hash === 7) return 'rain';
  return 'sunset';
}

export function getNextWeatherCycle(current: WeatherType): WeatherType {
  const idx = WEATHER_ORDER.indexOf(current);
  return WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length] ?? 'sunny';
}
