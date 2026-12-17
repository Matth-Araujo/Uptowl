import { getSunElevation, MINUTES_PER_DAY } from '@/simulation/clock';
import type { WeatherType } from '@/types/game';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SkydomePalette {
  zenithHex: string;
  horizonHex: string;
  groundHex: string;
  sunColorHex: string;
  cloudColorHex: string;
  sunDirection: Vec3;
  moonDirection: Vec3;
  sunDiscOpacity: number;
  moonOpacity: number;
  starOpacity: number;
  cloudOpacity: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const clamped = clamp(t, 0, 1);
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, clamped));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, clamped));
  const bl = Math.round(lerp(a & 255, b & 255, clamped));
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

/**
 * Frame-rate independent exponential damping toward a target value.
 * Higher `lambda` responds faster; `dt <= 0` returns `current` unchanged.
 */
export function expDamp(current: number, target: number, lambda: number, dt: number): number {
  if (dt <= 0 || lambda <= 0) return current;
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

/**
 * Shortest-arc frame-rate independent angular damping (in radians).
 */
export function expDampAngle(current: number, target: number, lambda: number, dt: number): number {
  if (dt <= 0 || lambda <= 0) return current;
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

/**
 * Computes dynamic camera FOV (degrees) while driving based on vehicle speed.
 * Smoothly ramps from `baseFov` at low speeds up to `maxFov` at `maxSpeedKmh`.
 */
export function computeDrivingFov(
  speedKmh: number,
  baseFov: number = 58,
  maxFov: number = 72,
  maxSpeedKmh: number = 180,
): number {
  if (speedKmh <= 12) return baseFov;
  const factor = smoothstep(12, Math.max(20, maxSpeedKmh), speedKmh);
  return baseFov + (maxFov - baseFov) * factor;
}

/**
 * Computes a stylized atmospheric palette and normalized sun/moon vectors
 * for the procedural skydome shader given time of day and weather.
 */
export function computeSkydomePalette(
  minuteOfDay: number,
  weather: WeatherType,
  sunZSign: 1 | -1 = 1,
): SkydomePalette {
  const safeMinute = ((minuteOfDay % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const elevation = getSunElevation(safeMinute); // -1..+1
  const dayFactor = clamp((elevation + 0.14) / 0.82, 0, 1);
  const naturalSunset = clamp(1 - Math.abs(elevation - 0.06) * 3.1, 0, 1);
  const sunsetFactor = weather === 'sunset' ? Math.max(0.82, naturalSunset) : naturalSunset;
  const nightFactor = clamp(1 - dayFactor * 1.45, 0, 1);

  // Base clear-sky gradients
  let zenithHex = lerpHex('#040818', '#1d4ed8', dayFactor);
  let horizonHex = lerpHex('#111d3a', '#93c5fd', dayFactor);
  let groundHex = lerpHex('#050914', '#334155', dayFactor);
  let sunColorHex = lerpHex('#fff7ed', '#fdba74', sunsetFactor * 0.8);
  let cloudColorHex = lerpHex('#1e293b', '#f8fafc', dayFactor);

  // Warm golden-hour / coral sunset tint (GTA 6 / Vice City inspired)
  zenithHex = lerpHex(zenithHex, '#3b245c', sunsetFactor * 0.65);
  horizonHex = lerpHex(horizonHex, '#fb7185', sunsetFactor * 0.45);
  horizonHex = lerpHex(horizonHex, '#fb923c', sunsetFactor * 0.62);
  groundHex = lerpHex(groundHex, '#451a03', sunsetFactor * 0.35);
  cloudColorHex = lerpHex(cloudColorHex, '#fed7aa', sunsetFactor * 0.78);

  let sunDiscOpacity = smoothstep(-0.08, 0.14, elevation);
  let starOpacity = nightFactor * 0.92;
  let cloudOpacity = 0.28 + sunsetFactor * 0.12;
  let moonOpacity = smoothstep(-0.05, 0.25, -elevation) * 0.88;

  if (weather === 'cloudy') {
    zenithHex = lerpHex(zenithHex, '#475569', 0.62);
    horizonHex = lerpHex(horizonHex, '#94a3b8', 0.58);
    groundHex = lerpHex(groundHex, '#334155', 0.5);
    cloudColorHex = lerpHex(cloudColorHex, '#cbd5e1', 0.55);
    sunDiscOpacity *= 0.22;
    starOpacity *= 0.18;
    moonOpacity *= 0.25;
    cloudOpacity = 0.78;
  } else if (weather === 'rain') {
    zenithHex = lerpHex(zenithHex, '#1e293b', 0.78);
    horizonHex = lerpHex(horizonHex, '#475569', 0.75);
    groundHex = lerpHex(groundHex, '#0f172a', 0.7);
    cloudColorHex = lerpHex(cloudColorHex, '#64748b', 0.7);
    sunDiscOpacity *= 0.05;
    starOpacity = 0;
    moonOpacity *= 0.08;
    cloudOpacity = 0.92;
  } else if (weather === 'sunset') {
    zenithHex = lerpHex(zenithHex, '#4c1d95', 0.32);
    horizonHex = lerpHex(horizonHex, '#f97316', 0.42);
    sunColorHex = '#fdba74';
    cloudColorHex = '#fde68a';
    sunDiscOpacity = Math.max(sunDiscOpacity, 0.75);
    cloudOpacity = 0.45;
  }

  const sunAngle = (safeMinute / MINUTES_PER_DAY) * Math.PI * 2 - Math.PI / 2;
  const rawX = Math.cos(sunAngle) * 0.9;
  // When user forces the "sunset" weather preset at night, lift the visual sun near the horizon
  const rawY =
    weather === 'sunset' ? Math.max(0.09, Math.min(0.28, Math.sin(sunAngle) * 0.4 + 0.16)) : Math.sin(sunAngle);
  const rawZ = 0.42 * sunZSign;
  const len = Math.hypot(rawX, rawY, rawZ) || 1;

  const sunDirection: Vec3 = { x: rawX / len, y: rawY / len, z: rawZ / len };
  const moonDirection: Vec3 = { x: -sunDirection.x, y: -sunDirection.y, z: -sunDirection.z };

  return {
    zenithHex,
    horizonHex,
    groundHex,
    sunColorHex,
    cloudColorHex,
    sunDirection,
    moonDirection,
    sunDiscOpacity,
    moonOpacity,
    starOpacity,
    cloudOpacity,
  };
}
