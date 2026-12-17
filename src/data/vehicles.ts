import type { OwnedVehicle } from '@/types/game';

export type VehicleBodyStyle =
  | 'sedan'
  | 'hatch'
  | 'coupe'
  | 'convertible'
  | 'suv'
  | 'supercar';

export interface VehicleModelSpec {
  id: string;
  name: string;
  brand: string;
  bodyStyle: VehicleBodyStyle;
  price: number;
  assetId: string;
  description: string;
  defaultColor: string;
  dimensions: {
    width: number;
    height: number;
    length: number;
    wheelRadius: number;
    wheelbaseHalf: number;
    trackHalf: number;
  };
  baseStats: {
    topSpeedKmh: number;
    engineForce: number;
    brakeForce: number;
    suspensionStiffness: number;
    mass: number;
  };
}

export const VEHICLE_MODELS: readonly VehicleModelSpec[] = [
  {
    id: 'sedan_solaria',
    name: 'Urban S Executive',
    brand: 'Solaria Motors',
    bodyStyle: 'sedan',
    price: 18000,
    assetId: 'vehicle.sedan_solaria',
    description: 'Sedã executivo equilibrado, confortável e ágil para o dia a dia.',
    defaultColor: '#334155',
    dimensions: {
      width: 1.92,
      height: 1.38,
      length: 4.35,
      wheelRadius: 0.36,
      wheelbaseHalf: 1.38,
      trackHalf: 0.92,
    },
    baseStats: {
      topSpeedKmh: 135,
      engineForce: 1550,
      brakeForce: 68,
      suspensionStiffness: 34,
      mass: 1180,
    },
  },
  {
    id: 'hatch_volt',
    name: 'Volt RS Turbo',
    brand: 'Kuroki',
    bodyStyle: 'hatch',
    price: 24000,
    assetId: 'vehicle.hatch_volt',
    description: 'Hatch esportivo leve com curvas super responsivas.',
    defaultColor: '#38bdf8',
    dimensions: {
      width: 1.84,
      height: 1.36,
      length: 3.9,
      wheelRadius: 0.35,
      wheelbaseHalf: 1.24,
      trackHalf: 0.88,
    },
    baseStats: {
      topSpeedKmh: 150,
      engineForce: 1750,
      brakeForce: 74,
      suspensionStiffness: 38,
      mass: 1050,
    },
  },
  {
    id: 'coupe_vortex',
    name: 'Vortex GT Coupé',
    brand: 'Valenza',
    bodyStyle: 'coupe',
    price: 42000,
    assetId: 'vehicle.coupe_vortex',
    description: 'Cupê esportivo de linhas agressivas e aceleração forte.',
    defaultColor: '#dc2626',
    dimensions: {
      width: 1.98,
      height: 1.26,
      length: 4.45,
      wheelRadius: 0.36,
      wheelbaseHalf: 1.4,
      trackHalf: 0.96,
    },
    baseStats: {
      topSpeedKmh: 178,
      engineForce: 2150,
      brakeForce: 84,
      suspensionStiffness: 42,
      mass: 1220,
    },
  },
  {
    id: 'convertible_sunset',
    name: 'Sunset Spider Cabrio',
    brand: 'Bellavista',
    bodyStyle: 'convertible',
    price: 58000,
    assetId: 'vehicle.convertible_sunset',
    description: 'Conversível de luxo feito para passeios na Orla de Solaria Bay.',
    defaultColor: '#f59e0b',
    dimensions: {
      width: 1.96,
      height: 1.18,
      length: 4.35,
      wheelRadius: 0.35,
      wheelbaseHalf: 1.36,
      trackHalf: 0.94,
    },
    baseStats: {
      topSpeedKmh: 185,
      engineForce: 2250,
      brakeForce: 86,
      suspensionStiffness: 40,
      mass: 1200,
    },
  },
  {
    id: 'suv_atlas',
    name: 'Atlas Horizon V8',
    brand: 'Solaria Motors',
    bodyStyle: 'suv',
    price: 49000,
    assetId: 'vehicle.suv_atlas',
    description: 'SUV premium elevado com presença imponente e suspensão macia.',
    defaultColor: '#f8fafc',
    dimensions: {
      width: 2.12,
      height: 1.72,
      length: 4.75,
      wheelRadius: 0.44,
      wheelbaseHalf: 1.52,
      trackHalf: 1.02,
    },
    baseStats: {
      topSpeedKmh: 158,
      engineForce: 2350,
      brakeForce: 82,
      suspensionStiffness: 32,
      mass: 1560,
    },
  },
  {
    id: 'supercar_apex',
    name: 'Apex V12 Hyper',
    brand: 'Aurelia',
    bodyStyle: 'supercar',
    price: 115000,
    assetId: 'vehicle.supercar_apex',
    description: 'Superesportivo de elite com aerodinâmica extrema e velocidade máxima brutal.',
    defaultColor: '#8b5cf6',
    dimensions: {
      width: 2.08,
      height: 1.12,
      length: 4.58,
      wheelRadius: 0.37,
      wheelbaseHalf: 1.44,
      trackHalf: 1.0,
    },
    baseStats: {
      topSpeedKmh: 225,
      engineForce: 2850,
      brakeForce: 102,
      suspensionStiffness: 48,
      mass: 1190,
    },
  },
] as const;

export const VEHICLE_MODELS_MAP = new Map<string, VehicleModelSpec>(
  VEHICLE_MODELS.map((m) => [m.id, m]),
);

export function getVehicleModel(modelId: string): VehicleModelSpec | undefined {
  return VEHICLE_MODELS_MAP.get(modelId);
}

export const VEHICLE_PAINT_COLORS: readonly { id: string; label: string; hex: string }[] = [
  { id: 'obsidian', label: 'Preto Obsidiana', hex: '#18181b' },
  { id: 'pearl_white', label: 'Branco Pérola', hex: '#f8fafc' },
  { id: 'graphite', label: 'Grafite Metálico', hex: '#334155' },
  { id: 'silver', label: 'Prata Lunar', hex: '#94a3b8' },
  { id: 'crimson', label: 'Vermelho Corsa', hex: '#dc2626' },
  { id: 'sunset_orange', label: 'Laranja Solar', hex: '#f97316' },
  { id: 'gold_amber', label: 'Amarelo Ouro', hex: '#f59e0b' },
  { id: 'emerald', label: 'Verde Esmeralda', hex: '#059669' },
  { id: 'sky_cyan', label: 'Azul Solaria', hex: '#0ea5e9' },
  { id: 'midnight_blue', label: 'Azul Noturno', hex: '#1d4ed8' },
  { id: 'royal_violet', label: 'Roxo Neon', hex: '#7c3aed' },
  { id: 'rose_magenta', label: 'Magenta Vice', hex: '#ec4899' },
] as const;

export const VEHICLE_FINISHES: readonly {
  id: OwnedVehicle['finish'];
  label: string;
  roughness: number;
  metalness: number;
}[] = [
  { id: 'gloss', label: 'Brilhante', roughness: 0.16, metalness: 0.32 },
  { id: 'metallic', label: 'Metálico', roughness: 0.22, metalness: 0.78 },
  { id: 'matte', label: 'Fosco Stealth', roughness: 0.76, metalness: 0.12 },
] as const;

export const VEHICLE_WHEELS: readonly {
  id: string;
  label: string;
  rimColor: string;
  price: number;
}[] = [
  { id: 'alloy_silver', label: 'Liga Prata', rimColor: '#cbd5e1', price: 0 },
  { id: 'sport_black', label: 'Esportiva Preta', rimColor: '#18181b', price: 1200 },
  { id: 'gold_mesh', label: 'Dourada Racing', rimColor: '#eab308', price: 1800 },
  { id: 'chrome_cyan', label: 'Cromada Titanium', rimColor: '#e0f2fe', price: 2200 },
] as const;

export const VEHICLE_SPOILERS: readonly { id: string; label: string; price: number }[] = [
  { id: 'none', label: 'Sem Spoiler', price: 0 },
  { id: 'lip_sport', label: 'Lip Esportivo', price: 900 },
  { id: 'gt_wing', label: 'Asa GT Carbono', price: 2400 },
  { id: 'carbon_aero', label: 'Aero Duplo Track', price: 3600 },
] as const;

export const VEHICLE_NEON_COLORS: readonly { id: string; label: string; hex: string | null }[] = [
  { id: 'none', label: 'Desligado', hex: null },
  { id: 'cyan', label: 'Ciano', hex: '#38bdf8' },
  { id: 'magenta', label: 'Magenta', hex: '#ec4899' },
  { id: 'purple', label: 'Violeta', hex: '#a855f7' },
  { id: 'emerald', label: 'Verde Neon', hex: '#22c55e' },
  { id: 'amber', label: 'Âmbar', hex: '#f59e0b' },
  { id: 'crimson', label: 'Vermelho', hex: '#ef4444' },
  { id: 'white', label: 'Branco LED', hex: '#f8fafc' },
] as const;

export const VEHICLE_INTERIOR_COLORS: readonly { id: string; label: string; hex: string }[] = [
  { id: 'charcoal', label: 'Couro Preto', hex: '#1e293b' },
  { id: 'tan_camel', label: 'Caramelo Luxo', hex: '#b47b49' },
  { id: 'cream', label: 'Bege Creme', hex: '#e7e5e4' },
  { id: 'burgundy', label: 'Vinho Sport', hex: '#881337' },
  { id: 'red_race', label: 'Vermelho Racing', hex: '#b91c1c' },
  { id: 'navy', label: 'Azul Marinho', hex: '#1e3a8a' },
] as const;

export function createStarterOwnedVehicle(): OwnedVehicle {
  return {
    instanceId: 'veh-starter-1',
    modelId: 'sedan_solaria',
    primaryColor: '#0ea5e9',
    finish: 'metallic',
    wheelId: 'alloy_silver',
    windowTint: 0.45,
    neonColor: '#38bdf8',
    spoilerId: 'lip_sport',
    plate: 'SOL-2026',
    interiorColor: '#1e293b',
    tuning: {
      engine: 1,
      brakes: 1,
      suspension: 1,
    },
  };
}
