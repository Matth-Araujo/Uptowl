import { gameDB, type SolariaGameDB } from '@/persistence/db';
import { migrateSaveData } from '@/persistence/migrations';
import { AUTOSAVE_SLOT_ID, toSaveSlotSummary } from '@/persistence/saveSchema';
import type { SaveData, SaveSlotSummary } from '@/types/game';

export class SaveService {
  private readonly db: SolariaGameDB;

  constructor(db: SolariaGameDB = gameDB) {
    this.db = db;
  }

  async saveToSlot(data: SaveData): Promise<SaveData> {
    const normalized = migrateSaveData({
      ...data,
      savedAt: new Date().toISOString(),
    });
    await this.db.saves.put(normalized);
    return normalized;
  }

  async autosave(data: SaveData): Promise<SaveData> {
    return this.saveToSlot({
      ...data,
      slotId: AUTOSAVE_SLOT_ID,
      slotName: 'Salvamento Automático',
    });
  }

  async loadFromSlot(slotId: string): Promise<SaveData | null> {
    const record = await this.db.saves.get(slotId);
    if (!record) return null;
    return migrateSaveData(record);
  }

  async listSlots(): Promise<SaveSlotSummary[]> {
    const all = await this.db.saves.orderBy('savedAt').reverse().toArray();
    return all.map((entry) => toSaveSlotSummary(migrateSaveData(entry)));
  }

  async deleteSlot(slotId: string): Promise<void> {
    await this.db.saves.delete(slotId);
  }

  exportSaveToJson(data: SaveData): string {
    const normalized = migrateSaveData(data);
    return JSON.stringify(normalized, null, 2);
  }

  async importSaveFromJson(jsonText: string, overrideSlotId?: string): Promise<SaveData> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new Error('JSON de save corrompido ou malformado.');
    }

    const migrated = migrateSaveData(parsed);
    const finalSave: SaveData = overrideSlotId
      ? { ...migrated, slotId: overrideSlotId }
      : migrated;
    return this.saveToSlot(finalSave);
  }
}

export const saveService = new SaveService();
