import { describe, expect, it } from 'vitest';
import { CITY_LOCATIONS, findNearestLocation } from '@/data/locations';
import {
  CITY_CHUNK_SIZE,
  CITY_ROAD_WIDTH,
  generateChunkBlueprint,
  getActiveChunkCoords,
  selectLodTier,
  worldToChunkCoord,
} from '@/simulation/cityWorld';

describe('cityWorld simulation (chunks, LOD & deterministic blueprints)', () => {
  it('maps world coordinates to exact chunk coordinates', () => {
    expect(worldToChunkCoord(0, 0)).toEqual({ cx: 0, cz: 0, key: '0,0' });
    expect(worldToChunkCoord(CITY_CHUNK_SIZE, 0)).toEqual({ cx: 1, cz: 0, key: '1,0' });
    expect(worldToChunkCoord(-CITY_CHUNK_SIZE, -CITY_CHUNK_SIZE)).toEqual({
      cx: -1,
      cz: -1,
      key: '-1,-1',
    });
  });

  it('computes 3x3 active chunks at city center and clamps at corners', () => {
    const centerChunks = getActiveChunkCoords(0, 0, 1);
    expect(centerChunks).toHaveLength(9);

    const cornerChunks = getActiveChunkCoords(-CITY_CHUNK_SIZE * 2, -CITY_CHUNK_SIZE * 2, 1);
    expect(cornerChunks).toHaveLength(4);
    expect(cornerChunks.every((c) => c.cx >= -2 && c.cz >= -2)).toBe(true);
  });

  it('selects 3-tier LOD levels cleanly by distance', () => {
    expect(selectLodTier(10)).toBe(0);
    expect(selectLodTier(54.9)).toBe(0);
    expect(selectLodTier(55)).toBe(1);
    expect(selectLodTier(120)).toBe(1);
    expect(selectLodTier(140)).toBe(2);
  });

  it('generates deterministic blueprints where no building overlaps road lanes', () => {
    const halfRoad = CITY_ROAD_WIDTH / 2;

    for (let cx = -2; cx <= 2; cx++) {
      for (let cz = -2; cz <= 2; cz++) {
        const bpA = generateChunkBlueprint(cx, cz);
        const bpB = generateChunkBlueprint(cx, cz);
        expect(bpA).toEqual(bpB);

        for (const b of bpA.buildings) {
          const minX = b.localX - b.width / 2;
          const maxX = b.localX + b.width / 2;
          const minZ = b.localZ - b.depth / 2;
          const maxZ = b.localZ + b.depth / 2;

          // Every building must sit strictly outside the central N-S and E-W road corridors
          const overlapsNSRoad = minX < halfRoad && maxX > -halfRoad;
          const overlapsEWRoad = minZ < halfRoad && maxZ > -halfRoad;
          expect(overlapsNSRoad).toBe(false);
          expect(overlapsEWRoad).toBe(false);
        }
      }
    }
  });

  it('places landmarks and Central Park lake in expected chunks', () => {
    const downtown = generateChunkBlueprint(0, 0);
    expect(downtown.biome).toBe('downtown');
    expect(downtown.buildings.some((b) => b.isLandmark)).toBe(true);

    const park = generateChunkBlueprint(1, 0);
    expect(park.biome).toBe('park');
    expect(park.hasLake).toBe(true);
    expect(park.trees.length).toBeGreaterThanOrEqual(20);

    const nearestToPark = findNearestLocation(122, 4);
    expect(nearestToPark.location.id).toBe('central_park');
    expect(CITY_LOCATIONS.length).toBeGreaterThanOrEqual(8);
  });
});
