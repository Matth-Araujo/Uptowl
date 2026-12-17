import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SolariaGameDB } from '@/persistence/db';
import { migrateSaveData } from '@/persistence/migrations';
import { AUTOSAVE_SLOT_ID, CURRENT_SAVE_VERSION, createDefaultSave } from '@/persistence/saveSchema';
import { SaveService } from '@/persistence/saveService';

describe('persistence: migrations & IndexedDB SaveService', () => {
  let db: SolariaGameDB;
  let service: SaveService;

  beforeEach(() => {
    db = new SolariaGameDB(`TestSolariaDB_${Math.random().toString(36).slice(2)}`);
    service = new SaveService(db);
  });

  afterEach(async () => {
    await db.delete();
  });

  it('migrates a legacy v0 save payload to v2 with safe defaults', () => {
    const legacyRaw = {
      slotId: 'legacy-1',
      player: {
        name: 'Marina',
        money: 12345,
      },
      clock: {
        day: 4,
        minuteOfDay: 600,
      },
    };

    const migrated = migrateSaveData(legacyRaw);
    expect(migrated.schemaVersion).toBe(CURRENT_SAVE_VERSION);
    expect(migrated.player.name).toBe('Marina');
    expect(migrated.player.money).toBe(12345);
    expect(migrated.clock.day).toBe(4);
    expect(migrated.penthouse.furniture).toEqual([]);
    expect(migrated.relationships).toEqual({});
    expect(migrated.player.needs.social).toBeDefined();
    expect(migrated.player.needs.fun).toBeDefined();
    expect(migrated.player.appearance.morphTargets).toBeDefined();
  });

  it('migrates a v1 save without social/fun needs by seeding them from legacy mood', () => {
    const v1Raw = {
      schemaVersion: 1,
      slotId: 'v1-slot',
      slotName: 'Save V1',
      player: {
        name: 'Alex',
        money: 40000,
        needs: { energy: 70, hunger: 60, mood: 88 },
      },
    };

    const migrated = migrateSaveData(v1Raw);
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.player.needs.energy).toBe(70);
    expect(migrated.player.needs.hunger).toBe(60);
    expect(migrated.player.needs.social).toBe(88);
    expect(migrated.player.needs.fun).toBe(88);
    expect(migrated.player.needs.mood).toBe(88);
  });

  it('rejects save payloads from unsupported future schema versions', () => {
    expect(() =>
      migrateSaveData({
        schemaVersion: CURRENT_SAVE_VERSION + 5,
      }),
    ).toThrow(/mais nova/i);
  });

  it('saves, loads, lists, autosaves and deletes slots in IndexedDB', async () => {
    const save1 = createDefaultSave('slot-1', 'Meu Apartamento');
    save1.player.money = 98765;
    save1.penthouse.furniture = [
      {
        instanceId: 'furn-1',
        catalogId: 'sofa_luxury',
        gridX: 4,
        gridZ: 6,
        rotationQuarterTurns: 1,
        primaryColor: '#334155',
      },
    ];

    await service.saveToSlot(save1);
    await service.autosave(save1);

    const loaded = await service.loadFromSlot('slot-1');
    expect(loaded).not.toBeNull();
    expect(loaded?.player.money).toBe(98765);
    expect(loaded?.penthouse.furniture).toHaveLength(1);
    expect(loaded?.penthouse.furniture[0]?.catalogId).toBe('sofa_luxury');

    const slots = await service.listSlots();
    expect(slots).toHaveLength(2);
    expect(slots.some((s) => s.slotId === AUTOSAVE_SLOT_ID)).toBe(true);

    await service.deleteSlot('slot-1');
    expect(await service.loadFromSlot('slot-1')).toBeNull();
  });

  it('exports and imports save JSON safely', async () => {
    const original = createDefaultSave('slot-2', 'Backup');
    original.player.name = 'Lucas';
    original.clock.day = 12;

    const json = service.exportSaveToJson(original);
    const imported = await service.importSaveFromJson(json, 'slot-3');

    expect(imported.slotId).toBe('slot-3');
    expect(imported.player.name).toBe('Lucas');
    expect(imported.clock.day).toBe(12);

    const fromDb = await service.loadFromSlot('slot-3');
    expect(fromDb?.player.name).toBe('Lucas');
  });
});
