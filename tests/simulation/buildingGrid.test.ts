import { describe, expect, it } from 'vitest';
import {
  FURNITURE_CATALOG,
  createStarterPenthouseFurniture,
  getFurnitureItem,
} from '@/data/furniture';
import {
  PENTHOUSE_GRID_DEPTH,
  PENTHOUSE_GRID_WIDTH,
  findFurnitureAtGridCell,
  getRotatedFootprint,
  gridToWorldCenter,
  validateFurniturePlacement,
  worldToGridOrigin,
} from '@/simulation/buildingGrid';
import { useGameStore } from '@/store/useGameStore';
import type { PlacedFurniture } from '@/types/game';

describe('buildingGrid simulation (Penthouse Build Mode)', () => {
  it('rotates footprints accurately across 90-degree quarter turns', () => {
    expect(getRotatedFootprint(3, 1, 0)).toEqual({ width: 3, depth: 1 });
    expect(getRotatedFootprint(3, 1, 1)).toEqual({ width: 1, depth: 3 });
    expect(getRotatedFootprint(3, 1, 2)).toEqual({ width: 3, depth: 1 });
    expect(getRotatedFootprint(3, 1, 3)).toEqual({ width: 1, depth: 3 });
  });

  it('snaps world coordinates back to exact grid origins', () => {
    const center = gridToWorldCenter(5, 7, 3, 2);
    const snapped = worldToGridOrigin(center.x + 0.12, center.z - 0.15, 3, 2);
    expect(snapped).toEqual({ gridX: 5, gridZ: 7 });
  });

  it('rejects placements outside penthouse bounds', () => {
    const resNegative = validateFurniturePlacement(
      { catalogId: 'sofa_luxury', gridX: -1, gridZ: 5, rotationQuarterTurns: 0 },
      [],
    );
    expect(resNegative.valid).toBe(false);

    const resOverflow = validateFurniturePlacement(
      {
        catalogId: 'sofa_luxury',
        gridX: PENTHOUSE_GRID_WIDTH - 2, // 3-wide overflows width 20
        gridZ: 5,
        rotationQuarterTurns: 0,
      },
      [],
    );
    expect(resOverflow.valid).toBe(false);

    const resDepthOverflow = validateFurniturePlacement(
      {
        catalogId: 'bed_king',
        gridX: 15,
        gridZ: PENTHOUSE_GRID_DEPTH - 2, // 3-deep overflows depth 16
        rotationQuarterTurns: 0,
      },
      [],
    );
    expect(resDepthOverflow.valid).toBe(false);
  });

  it('blocks furniture crossing internal partition walls but allows valid room placement', () => {
    // Wall at X = 12 between Z = 8..16: a 2-wide item at X=11..12 crosses the wall
    const crossesSuiteWall = validateFurniturePlacement(
      { catalogId: 'coffee_table', gridX: 11, gridZ: 9, rotationQuarterTurns: 0 },
      [],
    );
    expect(crossesSuiteWall.valid).toBe(false);

    // Glass wall at Z = 4 from X = 0..6: a 2-deep item at Z=3..4 crosses the balcony glass
    const crossesBalconyGlass = validateFurniturePlacement(
      { catalogId: 'sun_lounger', gridX: 2, gridZ: 3, rotationQuarterTurns: 0 },
      [],
    );
    expect(crossesBalconyGlass.valid).toBe(false);

    // Valid placement completely inside balcony (Z: 1..2)
    const insideBalcony = validateFurniturePlacement(
      { catalogId: 'sun_lounger', gridX: 2, gridZ: 1, rotationQuarterTurns: 0 },
      [],
    );
    expect(insideBalcony.valid).toBe(true);
  });

  it('detects collisions between solid furniture while allowing furniture on top of rugs', () => {
    const existing: PlacedFurniture[] = [
      {
        instanceId: 'rug-1',
        catalogId: 'rug_designer',
        gridX: 4,
        gridZ: 6,
        rotationQuarterTurns: 0,
      },
      {
        instanceId: 'sofa-1',
        catalogId: 'sofa_luxury',
        gridX: 4,
        gridZ: 8,
        rotationQuarterTurns: 0,
      },
    ];

    // Coffee table on top of rug => ALLOWED
    const onRug = validateFurniturePlacement(
      { catalogId: 'coffee_table', gridX: 4, gridZ: 6, rotationQuarterTurns: 0 },
      existing,
    );
    expect(onRug.valid).toBe(true);

    // Another rug overlapping rug-1 => BLOCKED
    const rugOnRug = validateFurniturePlacement(
      { catalogId: 'rug_designer', gridX: 5, gridZ: 6, rotationQuarterTurns: 0 },
      existing,
    );
    expect(rugOnRug.valid).toBe(false);

    // Armchair overlapping sofa-1 => BLOCKED
    const hitSofa = validateFurniturePlacement(
      { catalogId: 'armchair_velvet', gridX: 5, gridZ: 8, rotationQuarterTurns: 0 },
      existing,
    );
    expect(hitSofa.valid).toBe(false);

    // Moving sofa-1 slightly while ignoring itself => ALLOWED
    const selfMove = validateFurniturePlacement(
      {
        catalogId: 'sofa_luxury',
        gridX: 5,
        gridZ: 8,
        rotationQuarterTurns: 0,
        ignoreInstanceId: 'sofa-1',
      },
      existing,
    );
    expect(selfMove.valid).toBe(true);
  });

  it('validates that every starter penthouse furniture item has a conflict-free layout', () => {
    const starter = createStarterPenthouseFurniture();
    expect(starter.length).toBeGreaterThanOrEqual(5);

    for (const placed of starter) {
      const check = validateFurniturePlacement(
        {
          catalogId: placed.catalogId,
          gridX: placed.gridX,
          gridZ: placed.gridZ,
          rotationQuarterTurns: placed.rotationQuarterTurns,
          ignoreInstanceId: placed.instanceId,
        },
        starter,
      );
      expect(check.valid).toBe(true);
    }
  });

  it('prefers selecting solid furniture over a rug on the same grid cell', () => {
    const starter = createStarterPenthouseFurniture();
    // At (4, 6) both starter-rug-1 and starter-coffee-1 exist
    const found = findFurnitureAtGridCell(4, 6, starter);
    expect(found?.catalogId).toBe('coffee_table');
  });

  it('supports buying, recoloring, moving and selling furniture in useGameStore', () => {
    const store = useGameStore.getState();
    store.resetNewGame();

    const startMoney = useGameStore.getState().money;
    const lamp = getFurnitureItem('floor_lamp');
    expect(lamp).toBeDefined();
    expect(FURNITURE_CATALOG.length).toBeGreaterThanOrEqual(24);

    useGameStore.getState().startPlacingCatalogItem('floor_lamp');
    const placedOk = useGameStore.getState().placeNewFurnitureAt(1, 5);
    expect(placedOk).toBe(true);
    expect(useGameStore.getState().money).toBe(startMoney - (lamp?.price ?? 0));

    const placedItem = useGameStore
      .getState()
      .penthouseFurniture.find((f) => f.catalogId === 'floor_lamp');
    expect(placedItem).toBeDefined();

    useGameStore.getState().selectPlacedFurniture(placedItem!.instanceId);
    useGameStore.getState().setPlacementStyle('#d4af37', 'metallic');
    const recolored = useGameStore
      .getState()
      .penthouseFurniture.find((f) => f.instanceId === placedItem!.instanceId);
    expect(recolored?.primaryColor).toBe('#d4af37');
    expect(recolored?.materialVariant).toBe('metallic');

    const movedOk = useGameStore.getState().moveFurnitureTo(placedItem!.instanceId, 2, 5, 1);
    expect(movedOk).toBe(true);

    const moneyBeforeSell = useGameStore.getState().money;
    const soldOk = useGameStore.getState().sellSelectedFurniture();
    expect(soldOk).toBe(true);
    expect(useGameStore.getState().money).toBeGreaterThan(moneyBeforeSell);
    expect(
      useGameStore
        .getState()
        .penthouseFurniture.some((f) => f.instanceId === placedItem!.instanceId),
    ).toBe(false);
  });
});
