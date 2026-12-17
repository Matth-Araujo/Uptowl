import { getVehicleModel, type VehicleModelSpec } from '@/data/vehicles';
import type { OwnedVehicle } from '@/types/game';

export const MAX_TUNING_LEVEL = 3;
export const UPGRADE_COSTS: Record<number, number> = {
  1: 2800, // Level 1 -> 2
  2: 6500, // Level 2 -> 3
};

export interface ComputedVehiclePerformance {
  topSpeedKmh: number;
  engineForce: number;
  brakeForce: number;
  suspensionStiffness: number;
  /** 0..100 UI rating bars */
  speedScore: number;
  handlingScore: number;
  brakingScore: number;
}

export function sanitizeLicensePlate(raw: string): string {
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 8);
  return cleaned.length > 0 ? cleaned : 'SOL-2026';
}

export function getNextUpgradeCost(currentLevel: number): number | null {
  if (currentLevel >= MAX_TUNING_LEVEL) return null;
  return UPGRADE_COSTS[currentLevel] ?? null;
}

export function computeVehiclePerformance(
  model: VehicleModelSpec,
  tuning: OwnedVehicle['tuning'],
): ComputedVehiclePerformance {
  const engineLvl = Math.max(1, Math.min(MAX_TUNING_LEVEL, Math.round(tuning.engine)));
  const brakesLvl = Math.max(1, Math.min(MAX_TUNING_LEVEL, Math.round(tuning.brakes)));
  const suspLvl = Math.max(1, Math.min(MAX_TUNING_LEVEL, Math.round(tuning.suspension)));

  const engineMult = 1 + (engineLvl - 1) * 0.16;
  const speedMult = 1 + (engineLvl - 1) * 0.11;
  const brakeMult = 1 + (brakesLvl - 1) * 0.22;
  const suspMult = 1 + (suspLvl - 1) * 0.14;

  const topSpeedKmh = Math.round(model.baseStats.topSpeedKmh * speedMult);
  const engineForce = Math.round(model.baseStats.engineForce * engineMult);
  const brakeForce = Math.round(model.baseStats.brakeForce * brakeMult);
  const suspensionStiffness = Math.round(model.baseStats.suspensionStiffness * suspMult);

  return {
    topSpeedKmh,
    engineForce,
    brakeForce,
    suspensionStiffness,
    speedScore: Math.min(100, Math.round((topSpeedKmh / 260) * 100)),
    handlingScore: Math.min(100, Math.round((suspensionStiffness / 62) * 100)),
    brakingScore: Math.min(100, Math.round((brakeForce / 140) * 100)),
  };
}

export function createOwnedVehicleFromModel(modelId: string, customPlate?: string): OwnedVehicle {
  const model = getVehicleModel(modelId);
  return {
    instanceId: `veh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    modelId: model?.id ?? 'sedan_solaria',
    primaryColor: model?.defaultColor ?? '#38bdf8',
    finish: 'gloss',
    wheelId: 'alloy_silver',
    windowTint: 0.35,
    neonColor: null,
    spoilerId: null,
    plate: sanitizeLicensePlate(customPlate ?? 'SOL-2026'),
    interiorColor: '#1e293b',
    tuning: {
      engine: 1,
      brakes: 1,
      suspension: 1,
    },
  };
}
