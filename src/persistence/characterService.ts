import { gameDB, type SavedCharacterRecord, type SolariaGameDB } from '@/persistence/db';
import { sanitizeAppearance } from '@/simulation/appearance';
import type { CharacterAppearance } from '@/types/game';

export class CharacterService {
  private readonly db: SolariaGameDB;

  constructor(db: SolariaGameDB = gameDB) {
    this.db = db;
  }

  async saveCharacter(
    name: string,
    appearance: CharacterAppearance,
    existingId?: string,
  ): Promise<SavedCharacterRecord> {
    const cleanName = name.trim() || 'Personagem';
    const record: SavedCharacterRecord = {
      id: existingId ?? `char-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName,
      updatedAt: new Date().toISOString(),
      appearance: sanitizeAppearance(appearance),
    };
    await this.db.characters.put(record);
    return record;
  }

  async listCharacters(): Promise<SavedCharacterRecord[]> {
    const rows = await this.db.characters.orderBy('updatedAt').reverse().toArray();
    return rows.map((row) => ({
      ...row,
      appearance: sanitizeAppearance(row.appearance),
    }));
  }

  async loadCharacter(id: string): Promise<SavedCharacterRecord | null> {
    const row = await this.db.characters.get(id);
    if (!row) return null;
    return {
      ...row,
      appearance: sanitizeAppearance(row.appearance),
    };
  }

  async deleteCharacter(id: string): Promise<void> {
    await this.db.characters.delete(id);
  }
}

export const characterService = new CharacterService();
