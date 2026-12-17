export const CITY_CHUNK_SIZE = 120; // meters
export const CITY_GRID_MIN = -2;
export const CITY_GRID_MAX = 2;
export const CITY_ACTIVE_CHUNK_RADIUS = 1; // 3x3 active chunks around player
export const CITY_ROAD_WIDTH = 16; // central avenue width per chunk

export type ChunkBiome = 'downtown' | 'park' | 'shopping' | 'nightlife' | 'coastal' | 'residential';

export type LodTier = 0 | 1 | 2;

export interface ChunkCoord {
  cx: number;
  cz: number;
  key: string;
}

export interface BuildingBlueprint {
  localX: number;
  localZ: number;
  width: number;
  depth: number;
  height: number;
  color: string;
  accentColor?: string;
  isLandmark?: boolean;
}

export interface TreeBlueprint {
  localX: number;
  localZ: number;
  scale: number;
}

export interface StreetLampBlueprint {
  localX: number;
  localZ: number;
  facingAngle: number;
}

export interface ChunkBlueprint {
  coord: ChunkCoord;
  biome: ChunkBiome;
  buildings: BuildingBlueprint[];
  trees: TreeBlueprint[];
  lamps: StreetLampBlueprint[];
  hasLake: boolean;
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function worldToChunkCoord(worldX: number, worldZ: number): ChunkCoord {
  const cx = Math.floor((worldX + CITY_CHUNK_SIZE / 2) / CITY_CHUNK_SIZE);
  const cz = Math.floor((worldZ + CITY_CHUNK_SIZE / 2) / CITY_CHUNK_SIZE);
  return { cx, cz, key: chunkKey(cx, cz) };
}

export function isChunkInCityBounds(cx: number, cz: number): boolean {
  return cx >= CITY_GRID_MIN && cx <= CITY_GRID_MAX && cz >= CITY_GRID_MIN && cz <= CITY_GRID_MAX;
}

/**
 * Computes the list of active chunk coordinates within [radius] of the player's current chunk,
 * clamped to valid city bounds (5x5 city grid = 600m x 600m).
 */
export function getActiveChunkCoords(
  playerX: number,
  playerZ: number,
  radius: number = CITY_ACTIVE_CHUNK_RADIUS,
): ChunkCoord[] {
  const center = worldToChunkCoord(playerX, playerZ);
  const result: ChunkCoord[] = [];

  for (let dx = -radius; dx <= radius; dx++) {
    for (let dz = -radius; dz <= radius; dz++) {
      const cx = center.cx + dx;
      const cz = center.cz + dz;
      if (isChunkInCityBounds(cx, cz)) {
        result.push({ cx, cz, key: chunkKey(cx, cz) });
      }
    }
  }
  return result;
}

/**
 * 3-tier LOD selection based on distance from the camera/player.
 * LOD 0: < 55m (full detail + physics colliders)
 * LOD 1: 55..135m (simplified meshes)
 * LOD 2: > 135m (distant silhouette proxy)
 */
export function selectLodTier(distanceMeters: number): LodTier {
  if (distanceMeters < 55) return 0;
  if (distanceMeters < 135) return 1;
  return 2;
}

export function getChunkBiome(cx: number, cz: number): ChunkBiome {
  if (cx === 0 && cz === 0) return 'downtown';
  if (cx === 1 && cz === 0) return 'park';
  if (cx === -1 && cz === 0) return 'shopping';
  if (cz === -1 && Math.abs(cx) <= 1) return 'nightlife';
  if (cz === 2 || cz === -2) return 'coastal';
  return 'residential';
}

function createSeededRand(cx: number, cz: number): () => number {
  let seed = ((cx + 37) * 73856093) ^ ((cz + 53) * 19349663) ^ 0x9e3779b9;
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BUILDING_PALETTES: Record<ChunkBiome, readonly string[]> = {
  downtown: ['#334155', '#475569', '#1e293b', '#64748b', '#3b526b'],
  park: ['#475569', '#64748b'],
  shopping: ['#4c1d95', '#334155', '#64748b', '#475569'],
  nightlife: ['#1e1b4b', '#312e81', '#3f1d38', '#1e293b'],
  coastal: ['#e2e8f0', '#cbd5e1', '#94a3b8', '#f1f5f9'],
  residential: ['#94a3b8', '#cbd5e1', '#64748b', '#a8a29e', '#78716c'],
};

/**
 * Generates deterministic, road-safe city block blueprints for a given chunk.
 * Roads run cleanly through local X = 0 (width 16m => -8..+8) and local Z = 0 (-8..+8),
 * plus sidewalks from +/-8m to +/-12m, leaving 4 clean quadrants for buildings & parks.
 */
export function generateChunkBlueprint(cx: number, cz: number): ChunkBlueprint {
  const biome = getChunkBiome(cx, cz);
  const rand = createSeededRand(cx, cz);
  const palette = BUILDING_PALETTES[biome];

  const buildings: BuildingBlueprint[] = [];
  const trees: TreeBlueprint[] = [];
  const lamps: StreetLampBlueprint[] = [];
  const hasLake = biome === 'park';

  // Street lamps neatly aligned along sidewalks of the cross-avenues
  for (const offset of [-42, -18, 18, 42]) {
    lamps.push({ localX: offset, localZ: -10.5, facingAngle: 0 });
    lamps.push({ localX: offset, localZ: 10.5, facingAngle: Math.PI });
    lamps.push({ localX: -10.5, localZ: offset, facingAngle: Math.PI / 2 });
    lamps.push({ localX: 10.5, localZ: offset, facingAngle: -Math.PI / 2 });
  }

  // Four city quadrants per chunk: each spans [15..55] in absolute local coords
  const quadrants: Array<{ sx: -1 | 1; sz: -1 | 1 }> = [
    { sx: -1, sz: -1 },
    { sx: 1, sz: -1 },
    { sx: -1, sz: 1 },
    { sx: 1, sz: 1 },
  ];

  if (biome === 'park') {
    // Lush central park with trees distributed across all 4 quadrants
    for (const q of quadrants) {
      for (let i = 0; i < 8; i++) {
        const lx = q.sx * (17 + rand() * 36);
        const lz = q.sz * (17 + rand() * 36);
        // Leave center of (+1,+1) quadrant open for the park lake
        if (q.sx === 1 && q.sz === 1 && Math.hypot(lx - 34, lz - 34) < 15) continue;
        trees.push({ localX: lx, localZ: lz, scale: 0.85 + rand() * 0.65 });
      }
    }
  } else {
    for (const q of quadrants) {
      // Special landmark in downtown (-1,-1): Player's Solaria Penthouse Tower
      if (biome === 'downtown' && q.sx === -1 && q.sz === -1) {
        buildings.push({
          localX: -30,
          localZ: -30,
          width: 24,
          depth: 24,
          height: 58,
          color: '#1e293b',
          accentColor: '#38bdf8',
          isLandmark: true,
        });
        trees.push({ localX: -16, localZ: -16, scale: 1.0 });
        trees.push({ localX: -46, localZ: -16, scale: 1.1 });
        continue;
      }

      // Special landmark in shopping (-1,-1): Solaria Plaza Mall
      if (biome === 'shopping' && q.sx === -1 && q.sz === -1) {
        buildings.push({
          localX: -34,
          localZ: -34,
          width: 34,
          depth: 30,
          height: 22,
          color: '#312e81',
          accentColor: '#a855f7',
          isLandmark: true,
        });
        trees.push({ localX: -15, localZ: -16, scale: 0.95 });
        continue;
      }

      // Standard modular city block: 2x2 buildings per quadrant
      for (let bx = 0; bx < 2; bx++) {
        for (let bz = 0; bz < 2; bz++) {
          const baseCenterX = q.sx * (24 + bx * 22);
          const baseCenterZ = q.sz * (24 + bz * 22);
          const width = 12 + Math.floor(rand() * 6);
          const depth = 12 + Math.floor(rand() * 6);

          let minH = 12;
          let maxH = 26;
          if (biome === 'downtown') {
            minH = 26;
            maxH = 56;
          } else if (biome === 'nightlife') {
            minH = 14;
            maxH = 34;
          } else if (biome === 'coastal') {
            minH = 10;
            maxH = 22;
          }

          const height = Math.round(minH + rand() * (maxH - minH));
          const color = palette[Math.floor(rand() * palette.length)] ?? '#475569';
          const accentColor =
            biome === 'nightlife'
              ? rand() > 0.5
                ? '#ec4899'
                : '#38bdf8'
              : biome === 'downtown' && rand() > 0.65
                ? '#38bdf8'
                : undefined;

          buildings.push({
            localX: baseCenterX,
            localZ: baseCenterZ,
            width,
            depth,
            height,
            color,
            accentColor,
          });
        }
      }

      // Decorative sidewalk trees in each quadrant
      for (let t = 0; t < 3; t++) {
        trees.push({
          localX: q.sx * (14.5 + t * 14),
          localZ: q.sz * 13.5,
          scale: 0.8 + rand() * 0.45,
        });
      }
    }
  }

  return {
    coord: { cx, cz, key: chunkKey(cx, cz) },
    biome,
    buildings,
    trees,
    lamps,
    hasLake,
  };
}
