import { CURRENT_SAVE_VERSION, createDefaultSave } from '@/persistence/saveSchema';
import type { SaveData } from '@/types/game';

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Migrates a legacy v0 save (e.g. early prototype or partial payload without schemaVersion)
 * into the canonical v1 SaveData format, filling any missing fields safely from defaults.
 */
function migrateV0ToV1(raw: UnknownRecord): SaveData {
  const slotId = typeof raw.slotId === 'string' && raw.slotId.trim() ? raw.slotId : 'slot-1';
  const slotName =
    typeof raw.slotName === 'string' && raw.slotName.trim() ? raw.slotName : 'Save Migrado';
  const base = createDefaultSave(slotId, slotName);

  const rawPlayer = isRecord(raw.player) ? raw.player : {};
  const rawNeeds = isRecord(rawPlayer.needs) ? rawPlayer.needs : {};
  const rawClock = isRecord(raw.clock) ? raw.clock : {};
  const rawPenthouse = isRecord(raw.penthouse) ? raw.penthouse : {};
  const rawVehicles = isRecord(raw.vehicles) ? raw.vehicles : {};

  return {
    ...base,
    schemaVersion: 1,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : base.savedAt,
    playtimeSeconds:
      typeof raw.playtimeSeconds === 'number' && Number.isFinite(raw.playtimeSeconds)
        ? Math.max(0, raw.playtimeSeconds)
        : base.playtimeSeconds,
    activeScene:
      raw.activeScene === 'sandbox' ||
      raw.activeScene === 'creator' ||
      raw.activeScene === 'penthouse' ||
      raw.activeScene === 'city' ||
      raw.activeScene === 'interior' ||
      raw.activeScene === 'garage'
        ? raw.activeScene
        : base.activeScene,
    player: {
      ...base.player,
      name: typeof rawPlayer.name === 'string' && rawPlayer.name.trim() ? rawPlayer.name : base.player.name,
      money:
        typeof rawPlayer.money === 'number' && Number.isFinite(rawPlayer.money)
          ? rawPlayer.money
          : base.player.money,
      appearance: isRecord(rawPlayer.appearance)
        ? {
            ...base.player.appearance,
            ...(rawPlayer.appearance as Partial<SaveData['player']['appearance']>),
            morphTargets: {
              ...base.player.appearance.morphTargets,
              ...(isRecord(rawPlayer.appearance.morphTargets)
                ? (rawPlayer.appearance.morphTargets as Record<string, number>)
                : {}),
            },
          }
        : base.player.appearance,
      needs: {
        energy:
          typeof rawNeeds.energy === 'number' && Number.isFinite(rawNeeds.energy)
            ? rawNeeds.energy
            : base.player.needs.energy,
        hunger:
          typeof rawNeeds.hunger === 'number' && Number.isFinite(rawNeeds.hunger)
            ? rawNeeds.hunger
            : base.player.needs.hunger,
        mood:
          typeof rawNeeds.mood === 'number' && Number.isFinite(rawNeeds.mood)
            ? rawNeeds.mood
            : base.player.needs.mood,
      },
      inventory: Array.isArray(rawPlayer.inventory)
        ? (rawPlayer.inventory as SaveData['player']['inventory'])
        : base.player.inventory,
      ownedClothingIds: Array.isArray(rawPlayer.ownedClothingIds)
        ? (rawPlayer.ownedClothingIds as string[])
        : base.player.ownedClothingIds,
    },
    clock: {
      day:
        typeof rawClock.day === 'number' && rawClock.day >= 1
          ? Math.floor(rawClock.day)
          : base.clock.day,
      minuteOfDay:
        typeof rawClock.minuteOfDay === 'number' && Number.isFinite(rawClock.minuteOfDay)
          ? rawClock.minuteOfDay
          : base.clock.minuteOfDay,
      timeScale:
        typeof rawClock.timeScale === 'number' && rawClock.timeScale >= 0
          ? rawClock.timeScale
          : base.clock.timeScale,
      paused: typeof rawClock.paused === 'boolean' ? rawClock.paused : base.clock.paused,
    },
    weather:
      raw.weather === 'sunny' ||
      raw.weather === 'cloudy' ||
      raw.weather === 'rain' ||
      raw.weather === 'sunset'
        ? raw.weather
        : base.weather,
    penthouse: {
      furniture: Array.isArray(rawPenthouse.furniture)
        ? (rawPenthouse.furniture as SaveData['penthouse']['furniture'])
        : [],
    },
    vehicles: {
      owned: Array.isArray(rawVehicles.owned)
        ? (rawVehicles.owned as SaveData['vehicles']['owned'])
        : base.vehicles.owned,
      activeVehicleInstanceId:
        typeof rawVehicles.activeVehicleInstanceId === 'string'
          ? rawVehicles.activeVehicleInstanceId
          : null,
    },
    relationships: isRecord(raw.relationships)
      ? (raw.relationships as SaveData['relationships'])
      : base.relationships,
  };
}

/**
 * Validates and migrates any persisted save payload up to CURRENT_SAVE_VERSION.
 * Throws if payload is corrupt or from a newer incompatible version.
 */
export function migrateSaveData(raw: unknown): SaveData {
  if (!isRecord(raw)) {
    throw new Error('Arquivo de save inválido: esperado um objeto JSON.');
  }

  const version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 0;

  if (version > CURRENT_SAVE_VERSION) {
    throw new Error(
      `Versão de save (${version}) mais nova que a suportada pelo jogo (${CURRENT_SAVE_VERSION}).`,
    );
  }

  let current: UnknownRecord = raw;
  let currentVersion = version;

  if (currentVersion === 0) {
    current = migrateV0ToV1(current) as unknown as UnknownRecord;
    currentVersion = 1;
  }

  if (currentVersion === 1) {
    // Normalize V1 defensively to guard against partial imports
    return migrateV0ToV1(current);
  }

  throw new Error(`Versão de save não suportada: ${currentVersion}`);
}
