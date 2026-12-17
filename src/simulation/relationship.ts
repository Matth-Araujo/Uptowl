import type { CatalogItem } from '@/data/items';
import type { LocationId } from '@/data/locations';
import type { NPCRelationshipState, RelationshipStage } from '@/types/game';
import type { NPCDefinition } from '@/types/npc';

export const MAX_AFFINITY = 100;
export const MIN_AFFINITY = 0;
export const MAX_GIFTS_PER_DAY = 2;

export const RELATIONSHIP_STAGE_LABELS: Record<RelationshipStage, string> = {
  acquaintance: 'Conhecido(a)',
  friend: 'Amigo(a)',
  crush: 'Paquera',
  dating: 'Namorando',
};

export const STAGE_ORDER: readonly RelationshipStage[] = [
  'acquaintance',
  'friend',
  'crush',
  'dating',
] as const;

export function createInitialRelationship(npcId: string): NPCRelationshipState {
  return {
    npcId,
    affinity: 10,
    stage: 'acquaintance',
    giftsGivenToday: 0,
    completedEvents: [],
    questStep: 0,
  };
}

export function clampAffinity(value: number): number {
  if (!Number.isFinite(value)) return MIN_AFFINITY;
  return Math.max(MIN_AFFINITY, Math.min(MAX_AFFINITY, Math.round(value)));
}

export function isStageAtLeast(
  current: RelationshipStage,
  required: RelationshipStage,
): boolean {
  return STAGE_ORDER.indexOf(current) >= STAGE_ORDER.indexOf(required);
}

/**
 * Computes relationship stage progression.
 * Note: 'dating' is achieved either via explicit confession at >= 75 affinity or automatically at >= 85.
 * Any player can romance and date any NPC regardless of gender.
 */
export function computeStageForAffinity(
  affinity: number,
  alreadyDating: boolean = false,
): RelationshipStage {
  if (alreadyDating && affinity >= 55) return 'dating';
  if (affinity >= 85) return 'dating';
  if (affinity >= 55) return 'crush';
  if (affinity >= 25) return 'friend';
  return 'acquaintance';
}

export function applyAffinityDelta(
  rel: NPCRelationshipState,
  delta: number,
): NPCRelationshipState {
  const nextAffinity = clampAffinity(rel.affinity + delta);
  const nextStage = computeStageForAffinity(nextAffinity, rel.stage === 'dating');
  return {
    ...rel,
    affinity: nextAffinity,
    stage: nextStage,
  };
}

export type GiftReactionTier = 'loved' | 'liked' | 'neutral' | 'disliked';

export interface GiftEvaluation {
  tier: GiftReactionTier;
  affinityDelta: number;
  reactionText: string;
}

export function evaluateGiftForNPC(npc: NPCDefinition, item: CatalogItem): GiftEvaluation {
  if (npc.dislikedItemIds.includes(item.id)) {
    return {
      tier: 'disliked',
      affinityDelta: -8,
      reactionText: `"Ah... obrigado(a), mas realmente não faz muito o meu estilo."`,
    };
  }

  const hasDislikedTag = item.tags.some((t) => npc.dislikedTags.includes(t));
  const favoriteTagHits = item.tags.filter((t) => npc.favoriteTags.includes(t)).length;

  if (npc.favoriteItemIds.includes(item.id) || favoriteTagHits >= 2) {
    return {
      tier: 'loved',
      affinityDelta: 18,
      reactionText: `"Você acertou em cheio! ${item.name} é uma das minhas coisas favoritas!"`,
    };
  }

  if (favoriteTagHits === 1) {
    return {
      tier: 'liked',
      affinityDelta: 10,
      reactionText: `"Que gesto incrível! Eu adorei receber ${item.name}."`,
    };
  }

  if (hasDislikedTag) {
    return {
      tier: 'disliked',
      affinityDelta: -6,
      reactionText: `"Hmm, não costumo curtir muito isso, mas valeu pela intenção."`,
    };
  }

  return {
    tier: 'neutral',
    affinityDelta: 4,
    reactionText: `"Obrigado(a) pelo presente! Foi muito gentil da sua parte."`,
  };
}

export interface DateOutcome {
  accepted: boolean;
  isFavoriteSpot: boolean;
  affinityDelta: number;
  moodDelta: number;
  durationMinutes: number;
  narrative: string;
}

export function evaluateDateInvitation(
  npc: NPCDefinition,
  rel: NPCRelationshipState,
  locationId: LocationId,
): DateOutcome {
  if (rel.affinity < 20) {
    return {
      accepted: false,
      isFavoriteSpot: false,
      affinityDelta: 0,
      moodDelta: -4,
      durationMinutes: 0,
      narrative: `${npc.name} sorriu educadamente: "Ainda mal nos conhecemos! Vamos conversar mais primeiro." (Precisa de afinidade ≥ 20)`,
    };
  }

  const isFavoriteSpot = npc.favoriteDateLocationId === locationId;
  const affinityDelta = isFavoriteSpot ? 16 : 10;
  const moodDelta = isFavoriteSpot ? 28 : 18;

  return {
    accepted: true,
    isFavoriteSpot,
    affinityDelta,
    moodDelta,
    durationMinutes: 90,
    narrative: isFavoriteSpot
      ? `Vocês passaram um encontro inesquecível! ${npc.name} amou o local escolhido e a conversa fluiu sem perceber o tempo passar.`
      : `Foi um encontro super agradável com ${npc.name}! Entre risadas e boas histórias, a conexão entre vocês cresceu.`,
  };
}

export function canAskToDateOfficially(rel: NPCRelationshipState): boolean {
  return rel.stage !== 'dating' && rel.affinity >= 65;
}

export interface PenthouseInviteOutcome {
  accepted: boolean;
  affinityDelta: number;
  socialDelta: number;
  funDelta: number;
  narrative: string;
}

export const PENTHOUSE_INVITE_MIN_AFFINITY = 35;

/**
 * Evaluates whether an NPC accepts an invitation to visit the player's penthouse.
 * Unlocked once affinity reaches >= 35 (close friend) or crush/dating stage.
 */
export function evaluatePenthouseInvite(
  npc: NPCDefinition,
  rel: NPCRelationshipState,
): PenthouseInviteOutcome {
  if (rel.affinity < PENTHOUSE_INVITE_MIN_AFFINITY && !isStageAtLeast(rel.stage, 'crush')) {
    return {
      accepted: false,
      affinityDelta: 0,
      socialDelta: 0,
      funDelta: 0,
      narrative: `${npc.name} sorriu: "Adoraria conhecer sua cobertura um dia, mas vamos nos aproximar um pouco mais primeiro!" (Precisa de afinidade ≥ ${PENTHOUSE_INVITE_MIN_AFFINITY})`,
    };
  }

  const isRomantic = isStageAtLeast(rel.stage, 'crush');
  return {
    accepted: true,
    affinityDelta: isRomantic ? 12 : 8,
    socialDelta: 22,
    funDelta: 18,
    narrative: isRomantic
      ? `"Com certeza! A vista da sua cobertura é incrível — te encontro lá em cima agora mesmo." ❤️`
      : `"Topo sim! Vai ser ótimo relaxar um pouco na sua cobertura."`,
  };
}

export function canTriggerSpecialEvent(
  npc: NPCDefinition,
  rel: NPCRelationshipState,
): boolean {
  if (rel.completedEvents.includes(npc.specialEvent.id)) return false;
  return isStageAtLeast(rel.stage, npc.specialEvent.requiredStage);
}
