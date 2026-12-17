import { describe, expect, it } from 'vitest';
import {
  advanceClock,
  createInitialClock,
  formatClockTime,
  getDayPeriod,
  getSunElevation,
  getWeekdayLabel,
} from '@/simulation/clock';

describe('clock simulation', () => {
  it('advances minutes and rolls over days accurately', () => {
    const start = { ...createInitialClock(), day: 1, minuteOfDay: 23 * 60 + 45, timeScale: 1 };
    const next = advanceClock(start, 30); // +30 in-game minutes => Day 2 00:15
    expect(next.day).toBe(2);
    expect(next.minuteOfDay).toBe(15);
    expect(formatClockTime(next.minuteOfDay)).toBe('00:15');
  });

  it('does not advance when paused', () => {
    const paused = { ...createInitialClock(), paused: true };
    const next = advanceClock(paused, 120);
    expect(next).toEqual(paused);
  });

  it('computes day periods and weekday labels', () => {
    expect(getDayPeriod(6 * 60)).toBe('dawn');
    expect(getDayPeriod(12 * 60)).toBe('day');
    expect(getDayPeriod(18 * 60 + 30)).toBe('sunset');
    expect(getDayPeriod(2 * 60)).toBe('night');

    expect(getWeekdayLabel(1)).toBe('Seg');
    expect(getWeekdayLabel(7)).toBe('Dom');
    expect(getWeekdayLabel(8)).toBe('Seg');
  });

  it('computes peak sun elevation at noon and trough at midnight', () => {
    expect(getSunElevation(12 * 60)).toBeCloseTo(1, 5);
    expect(getSunElevation(0)).toBeCloseTo(-1, 5);
  });
});
