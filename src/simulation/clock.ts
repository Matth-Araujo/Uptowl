import type { GameClock } from '@/types/game';

export const MINUTES_PER_DAY = 24 * 60;

export type DayPeriod = 'night' | 'dawn' | 'day' | 'sunset';

const WEEKDAYS_PT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] as const;

export function createInitialClock(): GameClock {
  return {
    day: 1,
    minuteOfDay: 8 * 60 + 30, // 08:30
    timeScale: 1, // 1 game minute per real second
    paused: false,
  };
}

export function advanceClock(clock: GameClock, deltaRealSeconds: number): GameClock {
  if (clock.paused || deltaRealSeconds <= 0 || clock.timeScale <= 0) {
    return clock;
  }

  const addedMinutes = deltaRealSeconds * clock.timeScale;
  const totalMinutes = clock.minuteOfDay + addedMinutes;
  const daysPassed = Math.floor(totalMinutes / MINUTES_PER_DAY);
  const nextMinuteOfDay = ((totalMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;

  return {
    ...clock,
    day: clock.day + daysPassed,
    minuteOfDay: nextMinuteOfDay,
  };
}

export function formatClockTime(minuteOfDay: number): string {
  const safeMinutes = ((Math.floor(minuteOfDay) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function getWeekdayLabel(day: number): string {
  const index = (((day - 1) % WEEKDAYS_PT.length) + WEEKDAYS_PT.length) % WEEKDAYS_PT.length;
  return WEEKDAYS_PT[index] ?? 'Seg';
}

export function getDayPeriod(minuteOfDay: number): DayPeriod {
  const hour = (((minuteOfDay % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY) / 60;
  if (hour >= 5.5 && hour < 7.5) return 'dawn';
  if (hour >= 7.5 && hour < 17.5) return 'day';
  if (hour >= 17.5 && hour < 19.75) return 'sunset';
  return 'night';
}

/**
 * Returns normalized sun elevation in [-1, 1], peaking at 12:00 (+1) and lowest at 00:00 (-1).
 */
export function getSunElevation(minuteOfDay: number): number {
  const normalizedDay = (minuteOfDay % MINUTES_PER_DAY) / MINUTES_PER_DAY;
  return -Math.cos(normalizedDay * Math.PI * 2);
}
