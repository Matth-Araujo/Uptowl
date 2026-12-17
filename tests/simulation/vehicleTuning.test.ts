import { describe, expect, it } from 'vitest';
import { getVehicleModel, VEHICLE_MODELS } from '@/data/vehicles';
import {
  computeVehiclePerformance,
  getNextUpgradeCost,
  MAX_TUNING_LEVEL,
  sanitizeLicensePlate,
} from '@/simulation/vehicleTuning';
import { useGameStore } from '@/store/useGameStore';

describe('vehicle tuning, customization & garage store (Phase 4)', () => {
  it('sanitizes custom license plates cleanly', () => {
    expect(sanitizeLicensePlate('sol-99!@#')).toBe('SOL-99');
    expect(sanitizeLicensePlate('abcdefghijkl')).toBe('ABCDEFGH');
    expect(sanitizeLicensePlate('   ')).toBe('SOL-2026');
  });

  it('scales vehicle performance stats with engine, brake and suspension upgrades', () => {
    const sport = getVehicleModel('coupe_vortex')!;
    expect(VEHICLE_MODELS.length).toBeGreaterThanOrEqual(6);

    const stock = computeVehiclePerformance(sport, { engine: 1, brakes: 1, suspension: 1 });
    const maxed = computeVehiclePerformance(sport, { engine: 3, brakes: 3, suspension: 3 });

    expect(maxed.topSpeedKmh).toBeGreaterThan(stock.topSpeedKmh);
    expect(maxed.engineForce).toBeGreaterThan(stock.engineForce);
    expect(maxed.brakeForce).toBeGreaterThan(stock.brakeForce);
    expect(maxed.suspensionStiffness).toBeGreaterThan(stock.suspensionStiffness);
    expect(maxed.speedScore).toBeLessThanOrEqual(100);
    expect(maxed.handlingScore).toBeLessThanOrEqual(100);
    expect(maxed.brakingScore).toBeLessThanOrEqual(100);
  });

  it('computes upgrade costs and stops at MAX_TUNING_LEVEL', () => {
    expect(getNextUpgradeCost(1)).toBeGreaterThan(0);
    expect(getNextUpgradeCost(2)).toBeGreaterThan(getNextUpgradeCost(1)!);
    expect(getNextUpgradeCost(MAX_TUNING_LEVEL)).toBeNull();
  });

  it('buys, customizes, upgrades and serializes vehicles in useGameStore', () => {
    const store = useGameStore.getState();
    store.resetNewGame();
    store.earnMoney(100000);

    expect(useGameStore.getState().ownedVehicles.length).toBeGreaterThanOrEqual(1);

    const bought = useGameStore.getState().buyVehicleModel('convertible_sunset');
    expect(bought).toBe(true);
    expect(useGameStore.getState().ownedVehicles).toHaveLength(2);

    const customOk = useGameStore.getState().customizeActiveVehicle({
      primaryColor: '#ec4899',
      finish: 'matte',
      neonColor: '#38bdf8',
      windowTint: 0.85,
      plate: 'vice-01',
      interiorColor: '#b47b49',
      spoilerId: 'gt_wing',
    });
    expect(customOk).toBe(true);

    expect(useGameStore.getState().upgradeActiveVehicleStat('engine')).toBe(true);
    expect(useGameStore.getState().upgradeActiveVehicleStat('engine')).toBe(true);
    // Already at level 3 => rejected
    expect(useGameStore.getState().upgradeActiveVehicleStat('engine')).toBe(false);

    const save = useGameStore.getState().toSaveData();
    const active = save.vehicles.owned.find(
      (v) => v.instanceId === save.vehicles.activeVehicleInstanceId,
    );
    expect(active?.plate).toBe('VICE-01');
    expect(active?.finish).toBe('matte');
    expect(active?.neonColor).toBe('#38bdf8');
    expect(active?.tuning.engine).toBe(3);
  });
});
