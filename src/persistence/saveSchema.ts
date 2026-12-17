import { createStarterPenthouseFurniture } from '@/data/furniture';
import { createStarterOwnedVehicle } from '@/data/vehicles';
import { createInitialClock } from '@/simulation/clock';
import { createInitialNeeds } from '@/simulation/needs';
import type { CharacterAppearance, SaveData, SaveSlotSummary } from '@/types/game';

export const CURRENT_SAVE_VERSION = 1 as const;
export const AUTOSAVE_SLOT_ID = 'autosave';
export const STARTING_MONEY = 25000;

export function createDefaultAppearance(): CharacterAppearance {
  return {
    gender: 'female',
    skinTone: '#d9a482',
    morphTargets: {
      height: 0,
      weight: 0,
      muscle: 0.2,
      curves: 0.35,
      faceWidth: 0,
      jawWidth: 0,
      cheekbones: 0.1,
      noseLength: 0,
      noseWidth: 0,
      mouthWidth: 0,
      lipFullness: 0.15,
      browHeight: 0,
      browArch: 0.1,
    },
    eyeShape: 'almond',
    eyeColor: '#5c4033',
    hairStyle: 'medium_wave',
    hairLength: 0.6,
    hairColor: '#2c1e16',
    facialMarks: {
      freckles: 0,
      beautyMark: false,
      scarId: null,
    },
    makeup: {
      lipstickColor: null,
      lipstickOpacity: 0,
      blushOpacity: 0,
      eyelinerOpacity: 0,
    },
    outfit: {
      topId: 'top_casual_tee',
      topColor: '#e2e8f0',
      bottomId: 'bottom_slim_jeans',
      bottomColor: '#334155',
      shoesId: 'shoes_sneakers',
      shoesColor: '#f8fafc',
      accessoryId: null,
      accessoryColor: '#f59e0b',
    },
  };
}

export function createDefaultSave(
  slotId: string = 'slot-1',
  slotName: string = 'Novo Jogo',
): SaveData {
  const starterCar = createStarterOwnedVehicle();
  return {
    schemaVersion: CURRENT_SAVE_VERSION,
    slotId,
    slotName,
    savedAt: new Date().toISOString(),
    playtimeSeconds: 0,
    activeScene: 'penthouse',
    player: {
      name: 'Alex',
      money: STARTING_MONEY,
      appearance: createDefaultAppearance(),
      needs: createInitialNeeds(),
      inventory: [],
      ownedClothingIds: ['top_casual_tee', 'bottom_slim_jeans', 'shoes_sneakers'],
    },
    clock: createInitialClock(),
    weather: 'sunny',
    penthouse: {
      furniture: createStarterPenthouseFurniture(),
    },
    vehicles: {
      owned: [starterCar],
      activeVehicleInstanceId: starterCar.instanceId,
    },
    relationships: {},
  };
}

export function toSaveSlotSummary(save: SaveData): SaveSlotSummary {
  return {
    slotId: save.slotId,
    slotName: save.slotName,
    savedAt: save.savedAt,
    playtimeSeconds: save.playtimeSeconds,
    day: save.clock.day,
    money: save.player.money,
    playerName: save.player.name,
    schemaVersion: save.schemaVersion,
  };
}
