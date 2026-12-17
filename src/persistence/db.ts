import Dexie, { type EntityTable } from 'dexie';
import type { CharacterAppearance, SaveData } from '@/types/game';

export interface SavedCharacterRecord {
  id: string;
  name: string;
  updatedAt: string;
  appearance: CharacterAppearance;
}

export class SolariaGameDB extends Dexie {
  saves!: EntityTable<SaveData, 'slotId'>;
  characters!: EntityTable<SavedCharacterRecord, 'id'>;

  constructor(name: string = 'SolariaLifeSimDB') {
    super(name);
    this.version(1).stores({
      saves: 'slotId, savedAt, schemaVersion',
    });
    this.version(2).stores({
      saves: 'slotId, savedAt, schemaVersion',
      characters: 'id, updatedAt, name',
    });
  }
}

export const gameDB = new SolariaGameDB();
