import { describe, expect, it } from 'vitest';
import { getCatalogItem } from '@/data/items';
import { CITY_LOCATIONS } from '@/data/locations';
import { ALL_NPCS, getNPCById } from '@/data/npcs';
import {
  getNPCScheduleBlock,
  getNPCsAtLocation,
  stepNPCPathfinding,
} from '@/simulation/npcScheduler';
import {
  applyAffinityDelta,
  canAskToDateOfficially,
  canTriggerSpecialEvent,
  createInitialRelationship,
  evaluateDateInvitation,
  evaluateGiftForNPC,
} from '@/simulation/relationship';
import { useGameStore } from '@/store/useGameStore';

describe('NPC schedules, pathfinding & romance simulation (Phases 5A + 5B)', () => {
  it('validates integrity of all 20 adult NPCs (10 men + 10 women, full 24h schedules, valid locations/items)', () => {
    expect(ALL_NPCS).toHaveLength(20);
    expect(ALL_NPCS.filter((n) => n.gender === 'male')).toHaveLength(10);
    expect(ALL_NPCS.filter((n) => n.gender === 'female')).toHaveLength(10);

    const ids = new Set<string>();
    const names = new Set<string>();
    const validLocIds = new Set(CITY_LOCATIONS.map((l) => l.id));

    for (const npc of ALL_NPCS) {
      expect(npc.age).toBeGreaterThanOrEqual(18);
      expect(ids.has(npc.id)).toBe(false);
      expect(names.has(npc.name)).toBe(false);
      ids.add(npc.id);
      names.add(npc.name);

      // Every hour 0..23 must resolve to a valid city location
      for (let h = 0; h < 24; h++) {
        const block = getNPCScheduleBlock(npc, h * 60 + 15);
        expect(validLocIds.has(block.locationId)).toBe(true);
      }

      expect(validLocIds.has(npc.favoriteDateLocationId)).toBe(true);
      expect(validLocIds.has(npc.specialEvent.locationId)).toBe(true);
      expect(npc.dialogues.acquaintance.choices.length).toBeGreaterThan(0);
      expect(npc.dialogues.friend.choices.length).toBeGreaterThan(0);
      expect(npc.dialogues.crush.choices.length).toBeGreaterThan(0);
      expect(npc.dialogues.dating.choices.length).toBeGreaterThan(0);
      expect(npc.personalQuest.steps.length).toBeGreaterThanOrEqual(2);

      for (const favId of npc.favoriteItemIds) {
        expect(getCatalogItem(favId)).toBeDefined();
      }
      for (const disId of npc.dislikedItemIds) {
        expect(getCatalogItem(disId)).toBeDefined();
      }
      for (const step of npc.personalQuest.steps) {
        if (step.requiredItemId) {
          expect(getCatalogItem(step.requiredItemId)).toBeDefined();
        }
      }
    }
  });

  it('resolves NPC schedules by time of day and moves smoothly via pathfinding', () => {
    const lucas = getNPCById('npc_lucas_moretti')!;
    expect(getNPCScheduleBlock(lucas, 9 * 60).locationId).toBe('cafe_solaria');
    expect(getNPCScheduleBlock(lucas, 16 * 60).locationId).toBe('central_park');
    expect(getNPCScheduleBlock(lucas, 20 * 60).locationId).toBe('bistro_aurora');

    const atCafe9am = getNPCsAtLocation(ALL_NPCS, 'cafe_solaria', 9 * 60);
    expect(atCafe9am.some((n) => n.id === 'npc_lucas_moretti')).toBe(true);

    const step = stepNPCPathfinding({ x: 0, z: 0 }, { x: 50, z: 10 }, 3, 1);
    expect(step.moving).toBe(true);
    expect(step.x).toBeGreaterThan(0);
    expect(step.x).toBeLessThanOrEqual(3.01);
  });

  it('evaluates loved, liked and disliked gifts accurately per NPC', () => {
    const lucas = getNPCById('npc_lucas_moretti')!;
    const wine = getCatalogItem('item_reserve_wine')!;
    const band = getCatalogItem('item_smartwatch_band')!;

    const loved = evaluateGiftForNPC(lucas, wine);
    expect(loved.tier).toBe('loved');
    expect(loved.affinityDelta).toBe(18);

    const disliked = evaluateGiftForNPC(lucas, band);
    expect(disliked.tier).toBe('disliked');
    expect(disliked.affinityDelta).toBeLessThan(0);
  });

  it('handles date invitations, favorite spot bonus, confession and special events regardless of gender', () => {
    const sofia = getNPCById('npc_sofia_mendes')!;
    let rel = createInitialRelationship(sofia.id);

    // Too low affinity => rejected
    expect(evaluateDateInvitation(sofia, rel, 'coastal_boardwalk').accepted).toBe(false);

    // Reach friend stage
    rel = applyAffinityDelta(rel, 25);
    expect(rel.stage).toBe('friend');
    expect(canTriggerSpecialEvent(sofia, rel)).toBe(true);

    const favDate = evaluateDateInvitation(sofia, rel, sofia.favoriteDateLocationId);
    const normalDate = evaluateDateInvitation(sofia, rel, 'solaria_mall');
    expect(favDate.accepted).toBe(true);
    expect(favDate.isFavoriteSpot).toBe(true);
    expect(favDate.affinityDelta).toBeGreaterThan(normalDate.affinityDelta);

    // Advance to crush and unlock official dating confession
    rel = applyAffinityDelta(rel, 35);
    expect(rel.stage).toBe('crush');
    expect(canAskToDateOfficially(rel)).toBe(true);
  });

  it('executes full dialogue, gift, date, quest & confession flow in useGameStore', () => {
    const store = useGameStore.getState();
    store.resetNewGame();
    store.earnMoney(5000);

    const lucas = getNPCById('npc_lucas_moretti')!;
    store.openNpcDialogue(lucas.id);

    // Give a loved gift (buy wine first)
    expect(useGameStore.getState().buyCatalogItem('item_reserve_wine', 2)).toBe(true);
    const giftRes = useGameStore.getState().giveGiftToNpc(lucas.id, 'item_reserve_wine');
    expect(giftRes?.tier).toBe('loved');

    // Now affinity = 10 + 18 = 28 (friend stage => quest unlocked!)
    expect(useGameStore.getState().relationships[lucas.id]?.stage).toBe('friend');

    // Complete step 1 (consumes second wine) and step 2 of personal quest
    const q1 = useGameStore.getState().advanceNpcQuest(lucas.id);
    expect(q1?.success).toBe(true);
    const q2 = useGameStore.getState().advanceNpcQuest(lucas.id);
    expect(q2?.success).toBe(true);

    // Complete special event
    useGameStore
      .getState()
      .completeSpecialEventChoice(lucas.id, lucas.specialEvent.choices[0]!);
    expect(useGameStore.getState().relationships[lucas.id]?.completedEvents).toContain(
      lucas.specialEvent.id,
    );

    // Confess romance and check persistence in SaveData
    useGameStore.getState().confessRomanceToNpc(lucas.id);
    const save = useGameStore.getState().toSaveData();
    expect(save.relationships[lucas.id]?.stage).toBe('dating');
  });
});
