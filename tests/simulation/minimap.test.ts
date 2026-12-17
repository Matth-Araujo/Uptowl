import { describe, expect, it } from 'vitest';
import { ALL_NPCS } from '@/data/npcs';
import { worldToRadarOffset } from '@/simulation/minimap';
import {
  applyAffinityDelta,
  createInitialRelationship,
  evaluatePenthouseInvite,
  PENTHOUSE_INVITE_MIN_AFFINITY,
} from '@/simulation/relationship';

describe('V2 Etapa 4: minimap projection & penthouse romance invitation', () => {
  it('projects in-range world coordinates linearly and clamps out-of-range targets to radar edge', () => {
    const inside = worldToRadarOffset(50, -25, 0, 0, 100, 70);
    expect(inside.clamped).toBe(false);
    expect(inside.x).toBeCloseTo(35, 5);
    expect(inside.y).toBeCloseTo(-17.5, 5);

    const outside = worldToRadarOffset(300, 400, 0, 0, 100, 70);
    expect(outside.clamped).toBe(true);
    expect(Math.hypot(outside.x, outside.y)).toBeCloseTo(70, 5);
  });

  it('evaluates penthouse invite based on affinity threshold and relationship stage', () => {
    const npc = ALL_NPCS[0]!;
    const lowRel = createInitialRelationship(npc.id); // affinity 10
    const rejected = evaluatePenthouseInvite(npc, lowRel);
    expect(rejected.accepted).toBe(false);
    expect(rejected.affinityDelta).toBe(0);

    const friendRel = applyAffinityDelta(lowRel, PENTHOUSE_INVITE_MIN_AFFINITY);
    const friendAccepted = evaluatePenthouseInvite(npc, friendRel);
    expect(friendAccepted.accepted).toBe(true);
    expect(friendAccepted.socialDelta).toBeGreaterThan(0);
    expect(friendAccepted.funDelta).toBeGreaterThan(0);

    const crushRel = applyAffinityDelta(lowRel, 55); // stage: crush
    const crushAccepted = evaluatePenthouseInvite(npc, crushRel);
    expect(crushAccepted.accepted).toBe(true);
    expect(crushAccepted.affinityDelta).toBeGreaterThan(friendAccepted.affinityDelta);
  });
});
