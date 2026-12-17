import { getFurnitureItem } from '@/data/furniture';
import type { PlacedFurniture } from '@/types/game';

export const PENTHOUSE_GRID_WIDTH = 20;
export const PENTHOUSE_GRID_DEPTH = 16;
export const PENTHOUSE_CELL_SIZE = 1.0;

/**
 * Internal partition walls placed along grid lines.
 * - orientation 'vertical': wall runs along x = line from z = start to z = end (exclusive)
 * - orientation 'horizontal': wall runs along z = line from x = start to x = end (exclusive)
 * Doorways are represented simply as gaps between wall segments!
 */
export interface GridWallSegment {
  id: string;
  orientation: 'vertical' | 'horizontal';
  line: number;
  start: number;
  end: number;
  isGlass?: boolean;
}

export const PENTHOUSE_INTERNAL_WALLS: readonly GridWallSegment[] = [
  // Glass partition separating Balcony (Z: 0..3) from Interior (Z: 4..15), with wide sliding door at X: 6..11
  { id: 'balcony_glass_left', orientation: 'horizontal', line: 4, start: 0, end: 6, isGlass: true },
  { id: 'balcony_glass_right', orientation: 'horizontal', line: 4, start: 11, end: 20, isGlass: true },

  // Living/Kitchen vs Bedroom/Bathroom vertical divider at X = 12, doorway to Bedroom at Z: 6..8
  { id: 'suite_wall_north', orientation: 'vertical', line: 12, start: 4, end: 6 },
  { id: 'suite_wall_south', orientation: 'vertical', line: 12, start: 8, end: 16 },

  // Bedroom (Z: 4..11) vs Bathroom (Z: 12..15) horizontal divider at Z = 12, doorway at X: 14..16
  { id: 'bath_wall_left', orientation: 'horizontal', line: 12, start: 12, end: 14 },
  { id: 'bath_wall_right', orientation: 'horizontal', line: 12, start: 16, end: 20 },
] as const;

export interface FootprintDimensions {
  width: number;
  depth: number;
}

export interface PlacementValidationResult {
  valid: boolean;
  reason?: string;
}

export function getRotatedFootprint(
  widthCells: number,
  depthCells: number,
  rotationQuarterTurns: 0 | 1 | 2 | 3,
): FootprintDimensions {
  if (rotationQuarterTurns === 1 || rotationQuarterTurns === 3) {
    return { width: depthCells, depth: widthCells };
  }
  return { width: widthCells, depth: depthCells };
}

/**
 * Converts a furniture grid origin + footprint into world coordinates (center of footprint).
 * Grid [0..PENTHOUSE_GRID_WIDTH] maps to world X [-10..+10], Z [-8..+8].
 */
export function gridToWorldCenter(
  gridX: number,
  gridZ: number,
  footprintWidth: number,
  footprintDepth: number,
): { x: number; z: number } {
  const originWorldX = -((PENTHOUSE_GRID_WIDTH * PENTHOUSE_CELL_SIZE) / 2);
  const originWorldZ = -((PENTHOUSE_GRID_DEPTH * PENTHOUSE_CELL_SIZE) / 2);
  return {
    x: originWorldX + (gridX + footprintWidth / 2) * PENTHOUSE_CELL_SIZE,
    z: originWorldZ + (gridZ + footprintDepth / 2) * PENTHOUSE_CELL_SIZE,
  };
}

/**
 * Snaps a world point onto the nearest valid integer grid origin for a given footprint.
 */
export function worldToGridOrigin(
  worldX: number,
  worldZ: number,
  footprintWidth: number,
  footprintDepth: number,
): { gridX: number; gridZ: number } {
  const originWorldX = -((PENTHOUSE_GRID_WIDTH * PENTHOUSE_CELL_SIZE) / 2);
  const originWorldZ = -((PENTHOUSE_GRID_DEPTH * PENTHOUSE_CELL_SIZE) / 2);
  const rawX = (worldX - originWorldX) / PENTHOUSE_CELL_SIZE - footprintWidth / 2;
  const rawZ = (worldZ - originWorldZ) / PENTHOUSE_CELL_SIZE - footprintDepth / 2;
  return {
    gridX: Math.round(rawX),
    gridZ: Math.round(rawZ),
  };
}

export function doesFootprintCrossWall(
  gridX: number,
  gridZ: number,
  width: number,
  depth: number,
  walls: readonly GridWallSegment[] = PENTHOUSE_INTERNAL_WALLS,
): boolean {
  const minX = gridX;
  const maxX = gridX + width;
  const minZ = gridZ;
  const maxZ = gridZ + depth;

  for (const wall of walls) {
    if (wall.orientation === 'vertical') {
      // Strictly crosses the vertical line x = wall.line and overlaps [wall.start, wall.end]
      if (minX < wall.line && maxX > wall.line && maxZ > wall.start && minZ < wall.end) {
        return true;
      }
    } else {
      // Strictly crosses the horizontal line z = wall.line and overlaps [wall.start, wall.end]
      if (minZ < wall.line && maxZ > wall.line && maxX > wall.start && minX < wall.end) {
        return true;
      }
    }
  }

  return false;
}

export function rectsOverlap(
  ax: number,
  az: number,
  aw: number,
  ad: number,
  bx: number,
  bz: number,
  bw: number,
  bd: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && az < bz + bd && az + ad > bz;
}

export function validateFurniturePlacement(
  candidate: {
    catalogId: string;
    gridX: number;
    gridZ: number;
    rotationQuarterTurns: 0 | 1 | 2 | 3;
    ignoreInstanceId?: string;
  },
  existingFurniture: readonly PlacedFurniture[],
): PlacementValidationResult {
  const item = getFurnitureItem(candidate.catalogId);
  if (!item) {
    return { valid: false, reason: 'Item não encontrado no catálogo.' };
  }

  const { width, depth } = getRotatedFootprint(
    item.widthCells,
    item.depthCells,
    candidate.rotationQuarterTurns,
  );

  // 1. Check penthouse bounds
  if (
    candidate.gridX < 0 ||
    candidate.gridZ < 0 ||
    candidate.gridX + width > PENTHOUSE_GRID_WIDTH ||
    candidate.gridZ + depth > PENTHOUSE_GRID_DEPTH
  ) {
    return { valid: false, reason: 'Fora dos limites da cobertura.' };
  }

  // 2. Check internal partition walls
  if (doesFootprintCrossWall(candidate.gridX, candidate.gridZ, width, depth)) {
    return { valid: false, reason: 'Atravessando uma parede ou divisória de vidro.' };
  }

  // 3. Check overlap against existing furniture (rugs only collide with other rugs)
  for (const placed of existingFurniture) {
    if (candidate.ignoreInstanceId && placed.instanceId === candidate.ignoreInstanceId) {
      continue;
    }
    const otherItem = getFurnitureItem(placed.catalogId);
    if (!otherItem) continue;

    // Allow placing furniture on top of rugs and rugs underneath furniture
    if (Boolean(item.isRug) !== Boolean(otherItem.isRug)) {
      continue;
    }

    const otherSize = getRotatedFootprint(
      otherItem.widthCells,
      otherItem.depthCells,
      placed.rotationQuarterTurns,
    );

    if (
      rectsOverlap(
        candidate.gridX,
        candidate.gridZ,
        width,
        depth,
        placed.gridX,
        placed.gridZ,
        otherSize.width,
        otherSize.depth,
      )
    ) {
      return { valid: false, reason: `Colisão com ${otherItem.name}.` };
    }
  }

  return { valid: true };
}

export function findFurnitureAtGridCell(
  cellX: number,
  cellZ: number,
  furniture: readonly PlacedFurniture[],
): PlacedFurniture | null {
  // Prefer non-rug items first when clicking overlapping objects
  let rugMatch: PlacedFurniture | null = null;

  for (const placed of furniture) {
    const item = getFurnitureItem(placed.catalogId);
    if (!item) continue;
    const { width, depth } = getRotatedFootprint(
      item.widthCells,
      item.depthCells,
      placed.rotationQuarterTurns,
    );
    if (
      cellX >= placed.gridX &&
      cellX < placed.gridX + width &&
      cellZ >= placed.gridZ &&
      cellZ < placed.gridZ + depth
    ) {
      if (item.isRug) {
        rugMatch = placed;
      } else {
        return placed;
      }
    }
  }

  return rugMatch;
}
