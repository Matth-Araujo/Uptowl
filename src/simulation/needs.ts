import type { PlayerNeeds } from '@/types/game';

export const NEED_MIN = 0;
export const NEED_MAX = 100;

/** Decay rates per in-game hour */
export const NEED_DECAY_PER_GAME_HOUR = {
  energy: 3.6, // ~27h awake until 0
  hunger: 5.0, // ~20h without eating until 0
  social: 2.8, // ~35h isolated until 0
  fun: 3.2, // ~31h without leisure until 0
  moodBase: 1.5,
  moodPenaltyCritical: 4.5,
} as const;

export function clampNeed(value: number): number {
  if (!Number.isFinite(value)) return NEED_MIN;
  return Math.max(NEED_MIN, Math.min(NEED_MAX, value));
}

export function createInitialNeeds(): PlayerNeeds {
  return {
    energy: 88,
    hunger: 82,
    social: 78,
    fun: 80,
    mood: 85,
  };
}

export function tickNeeds(needs: PlayerNeeds, deltaGameMinutes: number): PlayerNeeds {
  if (deltaGameMinutes <= 0) return needs;
  const deltaHours = deltaGameMinutes / 60;

  const nextEnergy = clampNeed(needs.energy - NEED_DECAY_PER_GAME_HOUR.energy * deltaHours);
  const nextHunger = clampNeed(needs.hunger - NEED_DECAY_PER_GAME_HOUR.hunger * deltaHours);
  const nextSocial = clampNeed(needs.social - NEED_DECAY_PER_GAME_HOUR.social * deltaHours);
  const nextFun = clampNeed(needs.fun - NEED_DECAY_PER_GAME_HOUR.fun * deltaHours);

  const isCritical = nextEnergy < 20 || nextHunger < 20 || nextSocial < 15 || nextFun < 15;
  const moodDecay =
    NEED_DECAY_PER_GAME_HOUR.moodBase +
    (isCritical ? NEED_DECAY_PER_GAME_HOUR.moodPenaltyCritical : 0);
  const nextMood = clampNeed(needs.mood - moodDecay * deltaHours);

  return {
    energy: nextEnergy,
    hunger: nextHunger,
    social: nextSocial,
    fun: nextFun,
    mood: nextMood,
  };
}

export function applyNeedDelta(
  needs: PlayerNeeds,
  delta: Partial<PlayerNeeds>,
): PlayerNeeds {
  return {
    energy: clampNeed(needs.energy + (delta.energy ?? 0)),
    hunger: clampNeed(needs.hunger + (delta.hunger ?? 0)),
    social: clampNeed(needs.social + (delta.social ?? 0)),
    fun: clampNeed(needs.fun + (delta.fun ?? 0)),
    mood: clampNeed(needs.mood + (delta.mood ?? 0)),
  };
}

export function getOverallWellbeing(needs: PlayerNeeds): number {
  return Math.round((needs.energy + needs.hunger + needs.social + needs.fun) / 4);
}
