export type SceneId =
  | 'sandbox'
  | 'creator'
  | 'penthouse'
  | 'city'
  | 'interior'
  | 'garage';

export type WeatherType = 'sunny' | 'cloudy' | 'rain' | 'sunset';

export type Gender = 'female' | 'male';

export interface GameClock {
  day: number;
  /** 0 to 1439 (minutes since midnight) */
  minuteOfDay: number;
  /** In-game minutes per real second (default 1 => 24 real min = 1 game day) */
  timeScale: number;
  paused: boolean;
}

export interface PlayerNeeds {
  /** 0..100 */
  energy: number;
  /** 0..100 */
  hunger: number;
  /** 0..100 */
  social: number;
  /** 0..100 */
  fun: number;
  /** 0..100 (overall mood retained for backwards compatibility with legacy venues/saves) */
  mood: number;
}

export interface CharacterOutfit {
  topId: string;
  topColor: string;
  bottomId: string;
  bottomColor: string;
  shoesId: string;
  shoesColor: string;
  accessoryId: string | null;
  accessoryColor: string;
}

export interface CharacterAppearance {
  gender: Gender;
  skinTone: string;
  /** Normalized morph target weights (-1..1 or 0..1) shared between procedural rig and GLB blend shapes */
  morphTargets: Record<string, number>;
  eyeShape: string;
  eyeColor: string;
  hairStyle: string;
  hairLength: number;
  hairColor: string;
  facialMarks: {
    freckles: number;
    beautyMark: boolean;
    scarId: string | null;
  };
  makeup: {
    lipstickColor: string | null;
    lipstickOpacity: number;
    blushOpacity: number;
    eyelinerOpacity: number;
  };
  outfit: CharacterOutfit;
}

export interface PlacedFurniture {
  instanceId: string;
  catalogId: string;
  gridX: number;
  gridZ: number;
  rotationQuarterTurns: 0 | 1 | 2 | 3;
  primaryColor?: string;
  materialVariant?: string;
}

export interface OwnedVehicle {
  instanceId: string;
  modelId: string;
  primaryColor: string;
  finish: 'gloss' | 'matte' | 'metallic';
  wheelId: string;
  windowTint: number;
  neonColor: string | null;
  spoilerId: string | null;
  plate: string;
  interiorColor: string;
  tuning: {
    engine: number;
    brakes: number;
    suspension: number;
  };
}

export type RelationshipStage = 'acquaintance' | 'friend' | 'crush' | 'dating';

export interface NPCRelationshipState {
  npcId: string;
  affinity: number;
  stage: RelationshipStage;
  giftsGivenToday: number;
  completedEvents: string[];
  questStep: number;
}

export interface InventoryItem {
  itemId: string;
  quantity: number;
}

export interface SaveDataV1 {
  schemaVersion: 1;
  slotId: string;
  slotName: string;
  savedAt: string;
  playtimeSeconds: number;
  activeScene: SceneId;
  player: {
    name: string;
    money: number;
    appearance: CharacterAppearance;
    needs: PlayerNeeds;
    inventory: InventoryItem[];
    ownedClothingIds: string[];
  };
  clock: GameClock;
  weather: WeatherType;
  penthouse: {
    furniture: PlacedFurniture[];
  };
  vehicles: {
    owned: OwnedVehicle[];
    activeVehicleInstanceId: string | null;
  };
  relationships: Record<string, NPCRelationshipState>;
}

export interface SaveDataV2 extends Omit<SaveDataV1, 'schemaVersion'> {
  schemaVersion: 2;
}

export type SaveData = SaveDataV2;

export interface SaveSlotSummary {
  slotId: string;
  slotName: string;
  savedAt: string;
  playtimeSeconds: number;
  day: number;
  money: number;
  playerName: string;
  schemaVersion: number;
}

export interface EngineDebugStats {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  physicsBodies: number;
  activeChunks: number;
  gamepadConnected: boolean;
  sceneId: SceneId;
}
