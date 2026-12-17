import type { ItemTag } from '@/data/items';
import type { LocationId } from '@/data/locations';
import type { CharacterAppearance, Gender, RelationshipStage } from '@/types/game';

export interface NPCScheduleBlock {
  /** Inclusive start hour (0..23) */
  startHour: number;
  /** Exclusive end hour (1..24) */
  endHour: number;
  locationId: LocationId;
  activityLabel: string;
}

export interface NPCDialogueChoice {
  id: string;
  text: string;
  affinityDelta: number;
  response: string;
  moodDelta?: number;
}

export interface NPCDialogueNode {
  greeting: string;
  choices: readonly NPCDialogueChoice[];
}

export interface NPCSpecialEvent {
  id: string;
  title: string;
  requiredStage: RelationshipStage;
  locationId: LocationId;
  introText: string;
  choices: readonly NPCDialogueChoice[];
}

export interface NPCQuestStep {
  description: string;
  requiredItemId?: string;
  requiredLocationId?: LocationId;
  promptText: string;
  completionResponse: string;
  affinityReward: number;
  moneyReward: number;
}

export interface NPCPersonalQuest {
  id: string;
  title: string;
  minStage: RelationshipStage;
  steps: readonly NPCQuestStep[];
}

export interface NPCDefinition {
  id: string;
  name: string;
  /** Always >= 18 */
  age: number;
  gender: Gender;
  profession: string;
  bio: string;
  personalityTraits: readonly string[];
  accentColor: string;
  appearance: CharacterAppearance;
  favoriteTags: readonly ItemTag[];
  dislikedTags: readonly ItemTag[];
  favoriteItemIds: readonly string[];
  dislikedItemIds: readonly string[];
  favoriteDateLocationId: LocationId;
  schedule: readonly NPCScheduleBlock[];
  dialogues: Record<RelationshipStage, NPCDialogueNode>;
  specialEvent: NPCSpecialEvent;
  personalQuest: NPCPersonalQuest;
}
