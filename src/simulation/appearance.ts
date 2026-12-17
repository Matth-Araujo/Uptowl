import {
  ACCESSORY_OPTIONS,
  BOTTOM_OPTIONS,
  CLOTHING_COLORS,
  EYE_COLORS,
  EYE_SHAPES,
  HAIR_COLORS,
  HAIR_STYLES,
  LIPSTICK_COLORS,
  MORPH_SLIDERS,
  SCAR_OPTIONS,
  SHOES_OPTIONS,
  SKIN_TONES,
  TOP_OPTIONS,
  getDefaultMorphTargets,
} from '@/data/avatarOptions';
import { createDefaultAppearance } from '@/persistence/saveSchema';
import type { CharacterAppearance, Gender } from '@/types/game';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function validHex(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value) ? value : fallback;
}

function validOptionId(value: unknown, allowed: readonly { id: string }[], fallback: string): string {
  if (typeof value === 'string' && allowed.some((opt) => opt.id === value)) {
    return value;
  }
  return fallback;
}

export function cloneAppearance(appearance: CharacterAppearance): CharacterAppearance {
  return {
    ...appearance,
    morphTargets: { ...appearance.morphTargets },
    facialMarks: { ...appearance.facialMarks },
    makeup: { ...appearance.makeup },
    outfit: { ...appearance.outfit },
  };
}

/**
 * Validates and clamps any partial/deserialized appearance payload so both
 * the procedural rig and future GLB morph targets always receive safe values.
 */
export function sanitizeAppearance(
  input: Partial<CharacterAppearance> | null | undefined,
): CharacterAppearance {
  const base = createDefaultAppearance();
  if (!input) return base;

  const gender: Gender = input.gender === 'male' ? 'male' : 'female';
  const defaultMorphs = getDefaultMorphTargets(gender);
  const morphTargets: Record<string, number> = {};

  for (const slider of MORPH_SLIDERS) {
    const rawVal = input.morphTargets?.[slider.key];
    const fallback = defaultMorphs[slider.key] ?? slider.defaultValue;
    morphTargets[slider.key] = clamp(
      typeof rawVal === 'number' ? rawVal : fallback,
      slider.min,
      slider.max,
    );
  }

  const rawScar = input.facialMarks?.scarId;
  const scarId =
    rawScar && rawScar !== 'none' && SCAR_OPTIONS.some((s) => s.id === rawScar) ? rawScar : null;

  const rawAcc = input.outfit?.accessoryId;
  const accessoryId =
    rawAcc && rawAcc !== 'none' && ACCESSORY_OPTIONS.some((a) => a.id === rawAcc) ? rawAcc : null;

  const rawLip = input.makeup?.lipstickColor;
  const lipstickColor = rawLip ? validHex(rawLip, '#c07a74') : null;

  return {
    gender,
    skinTone: validHex(input.skinTone, base.skinTone),
    morphTargets,
    eyeShape: validOptionId(input.eyeShape, EYE_SHAPES, base.eyeShape),
    eyeColor: validHex(input.eyeColor, base.eyeColor),
    hairStyle: validOptionId(input.hairStyle, HAIR_STYLES, base.hairStyle),
    hairLength: clamp(
      typeof input.hairLength === 'number' ? input.hairLength : base.hairLength,
      0.1,
      1,
    ),
    hairColor: validHex(input.hairColor, base.hairColor),
    facialMarks: {
      freckles: clamp(input.facialMarks?.freckles ?? base.facialMarks.freckles, 0, 1),
      beautyMark: Boolean(input.facialMarks?.beautyMark),
      scarId,
    },
    makeup: {
      lipstickColor,
      lipstickOpacity: clamp(input.makeup?.lipstickOpacity ?? base.makeup.lipstickOpacity, 0, 1),
      blushOpacity: clamp(input.makeup?.blushOpacity ?? base.makeup.blushOpacity, 0, 1),
      eyelinerOpacity: clamp(input.makeup?.eyelinerOpacity ?? base.makeup.eyelinerOpacity, 0, 1),
    },
    outfit: {
      topId: validOptionId(input.outfit?.topId, TOP_OPTIONS, base.outfit.topId),
      topColor: validHex(input.outfit?.topColor, base.outfit.topColor),
      bottomId: validOptionId(input.outfit?.bottomId, BOTTOM_OPTIONS, base.outfit.bottomId),
      bottomColor: validHex(input.outfit?.bottomColor, base.outfit.bottomColor),
      shoesId: validOptionId(input.outfit?.shoesId, SHOES_OPTIONS, base.outfit.shoesId),
      shoesColor: validHex(input.outfit?.shoesColor, base.outfit.shoesColor),
      accessoryId,
      accessoryColor: validHex(input.outfit?.accessoryColor, base.outfit.accessoryColor),
    },
  };
}

export function switchAppearanceGender(
  current: CharacterAppearance,
  nextGender: Gender,
): CharacterAppearance {
  if (current.gender === nextGender) return cloneAppearance(current);
  const next = cloneAppearance(current);
  next.gender = nextGender;
  const defaults = getDefaultMorphTargets(nextGender);
  next.morphTargets.curves = defaults.curves ?? next.morphTargets.curves ?? 0.2;
  next.morphTargets.muscle = defaults.muscle ?? next.morphTargets.muscle ?? 0.3;
  next.morphTargets.jawWidth = defaults.jawWidth ?? next.morphTargets.jawWidth ?? 0;
  return sanitizeAppearance(next);
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: readonly T[], rand: () => number): T {
  const idx = Math.floor(rand() * arr.length);
  return arr[Math.min(arr.length - 1, Math.max(0, idx))] as T;
}

export function randomizeAppearance(
  options?: { gender?: Gender; seed?: number },
): CharacterAppearance {
  const rand = options?.seed !== undefined ? createMulberry32(options.seed) : Math.random;
  const gender: Gender = options?.gender ?? (rand() > 0.5 ? 'female' : 'male');

  const morphTargets: Record<string, number> = {};
  for (const slider of MORPH_SLIDERS) {
    // Keep random faces/bodies attractive and within realistic variation
    const spread = (slider.max - slider.min) * 0.55;
    const center = (slider.min + slider.max) * 0.5;
    const raw = center + (rand() - 0.5) * spread;
    morphTargets[slider.key] = Math.round(clamp(raw, slider.min, slider.max) * 20) / 20;
  }

  if (gender === 'male') {
    morphTargets.curves = Math.round(rand() * 0.15 * 20) / 20;
    morphTargets.muscle = Math.round((0.25 + rand() * 0.65) * 20) / 20;
  } else {
    morphTargets.curves = Math.round((0.25 + rand() * 0.65) * 20) / 20;
  }

  const scarChoice = rand() < 0.22 ? pick(SCAR_OPTIONS.slice(1), rand).id : null;
  const accChoice = rand() < 0.55 ? pick(ACCESSORY_OPTIONS.slice(1), rand).id : null;
  const wearMakeup = gender === 'female' ? rand() < 0.7 : rand() < 0.15;

  return sanitizeAppearance({
    gender,
    skinTone: pick(SKIN_TONES, rand).hex,
    morphTargets,
    eyeShape: pick(EYE_SHAPES, rand).id,
    eyeColor: pick(EYE_COLORS, rand).hex,
    hairStyle: pick(HAIR_STYLES, rand).id,
    hairLength: Math.round((0.3 + rand() * 0.7) * 20) / 20,
    hairColor: pick(HAIR_COLORS, rand).hex,
    facialMarks: {
      freckles: rand() < 0.35 ? Math.round((0.2 + rand() * 0.6) * 20) / 20 : 0,
      beautyMark: rand() < 0.25,
      scarId: scarChoice,
    },
    makeup: {
      lipstickColor: wearMakeup ? pick(LIPSTICK_COLORS, rand).hex : null,
      lipstickOpacity: wearMakeup ? Math.round((0.35 + rand() * 0.5) * 20) / 20 : 0,
      blushOpacity: wearMakeup ? Math.round((0.15 + rand() * 0.35) * 20) / 20 : 0,
      eyelinerOpacity: wearMakeup ? Math.round((0.25 + rand() * 0.55) * 20) / 20 : 0,
    },
    outfit: {
      topId: pick(TOP_OPTIONS, rand).id,
      topColor: pick(CLOTHING_COLORS, rand).hex,
      bottomId: pick(BOTTOM_OPTIONS, rand).id,
      bottomColor: pick(CLOTHING_COLORS, rand).hex,
      shoesId: pick(SHOES_OPTIONS, rand).id,
      shoesColor: pick(CLOTHING_COLORS, rand).hex,
      accessoryId: accChoice,
      accessoryColor: pick(CLOTHING_COLORS, rand).hex,
    },
  });
}
