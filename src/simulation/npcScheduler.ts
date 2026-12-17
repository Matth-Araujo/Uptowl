import { CITY_LOCATIONS, type LocationId } from '@/data/locations';
import { MINUTES_PER_DAY } from '@/simulation/clock';
import type { NPCDefinition, NPCScheduleBlock } from '@/types/npc';

export interface Vec2XZ {
  x: number;
  z: number;
}

export function getNPCScheduleBlock(
  npc: NPCDefinition,
  minuteOfDay: number,
): NPCScheduleBlock {
  const safeMin = ((minuteOfDay % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hour = safeMin / 60;

  for (const block of npc.schedule) {
    if (hour >= block.startHour && hour < block.endHour) {
      return block;
    }
  }

  return (
    npc.schedule[0] ?? {
      startHour: 0,
      endHour: 24,
      locationId: 'cafe_solaria',
      activityLabel: 'Passeando pela cidade',
    }
  );
}

/**
 * Computes a deterministic sidewalk target coordinate near the NPC's scheduled venue,
 * fanning multiple NPCs cleanly around the entrance so they never overlap.
 */
export function getNPCTargetWorldPosition(
  npc: NPCDefinition,
  minuteOfDay: number,
  npcIndex: number,
): { x: number; z: number; locationId: LocationId; activityLabel: string } {
  const block = getNPCScheduleBlock(npc, minuteOfDay);
  const loc = CITY_LOCATIONS.find((l) => l.id === block.locationId) ?? CITY_LOCATIONS[0]!;

  const angle = ((npcIndex * 1.6180339) % 1) * Math.PI * 2;
  const radius = 3.2 + (npcIndex % 3) * 1.1;

  return {
    x: loc.worldX + Math.cos(angle) * radius,
    z: loc.worldZ + Math.sin(angle) * radius,
    locationId: block.locationId,
    activityLabel: block.activityLabel,
  };
}

/**
 * Simple smooth orthogonal-biased pathfinding step toward a city destination.
 * Moves primarily along sidewalks/avenues to avoid awkwardly clipping straight through blocks.
 */
export function stepNPCPathfinding(
  current: Vec2XZ,
  target: Vec2XZ,
  speedMetersPerSec: number,
  dt: number,
): { x: number; z: number; yaw: number; moving: boolean } {
  const dx = target.x - current.x;
  const dz = target.z - current.z;
  const dist = Math.hypot(dx, dz);

  if (dist < 0.35 || dt <= 0 || speedMetersPerSec <= 0) {
    return { x: current.x, z: current.z, yaw: Math.atan2(dx, dz), moving: false };
  }

  // If far away across blocks, align along X axis first, then Z (Manhattan-style sidewalk routing)
  let dirX = dx;
  let dirZ = dz;
  if (dist > 28 && Math.abs(dx) > 4 && Math.abs(dz) > 4) {
    if (Math.abs(dx) > Math.abs(dz)) {
      dirZ = 0;
    } else {
      dirX = 0;
    }
  }

  const len = Math.hypot(dirX, dirZ) || 1;
  const step = Math.min(dist, speedMetersPerSec * dt);
  const nx = current.x + (dirX / len) * step;
  const nz = current.z + (dirZ / len) * step;

  return {
    x: nx,
    z: nz,
    yaw: Math.atan2(dirX, dirZ),
    moving: true,
  };
}

export function getNPCsAtLocation(
  npcs: readonly NPCDefinition[],
  locationId: LocationId,
  minuteOfDay: number,
): NPCDefinition[] {
  return npcs.filter((npc) => getNPCScheduleBlock(npc, minuteOfDay).locationId === locationId);
}
