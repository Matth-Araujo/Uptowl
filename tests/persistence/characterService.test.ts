import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CharacterService } from '@/persistence/characterService';
import { SolariaGameDB } from '@/persistence/db';
import { randomizeAppearance } from '@/simulation/appearance';

describe('persistence: CharacterService (IndexedDB)', () => {
  let db: SolariaGameDB;
  let service: CharacterService;

  beforeEach(() => {
    db = new SolariaGameDB(`TestCharDB_${Math.random().toString(36).slice(2)}`);
    service = new CharacterService(db);
  });

  afterEach(async () => {
    await db.delete();
  });

  it('saves, lists, loads, overwrites and deletes characters in IndexedDB', async () => {
    const app1 = randomizeAppearance({ gender: 'female', seed: 101 });
    const app2 = randomizeAppearance({ gender: 'male', seed: 202 });

    const saved1 = await service.saveCharacter('Luna', app1, 'char-luna');
    const saved2 = await service.saveCharacter('Mateus', app2, 'char-mateus');

    expect(saved1.id).toBe('char-luna');
    expect(saved2.name).toBe('Mateus');

    const loaded = await service.loadCharacter('char-luna');
    expect(loaded).not.toBeNull();
    expect(loaded?.appearance.skinTone).toBe(app1.skinTone);
    expect(loaded?.appearance.hairStyle).toBe(app1.hairStyle);

    // Overwrite same ID
    const updated = await service.saveCharacter('Luna Silva', app2, 'char-luna');
    expect(updated.name).toBe('Luna Silva');
    expect((await service.loadCharacter('char-luna'))?.appearance.gender).toBe('male');

    const all = await service.listCharacters();
    expect(all).toHaveLength(2);

    await service.deleteCharacter('char-mateus');
    expect(await service.loadCharacter('char-mateus')).toBeNull();
    expect(await service.listCharacters()).toHaveLength(1);
  });
});
