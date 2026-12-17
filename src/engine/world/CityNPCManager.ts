import * as THREE from 'three';
import { ALL_NPCS } from '@/data/npcs';
import { CharacterRig } from '@/engine/avatar/CharacterRig';
import {
  getNPCTargetWorldPosition,
  stepNPCPathfinding,
} from '@/simulation/npcScheduler';
import type { NPCDefinition } from '@/types/npc';

interface ActiveNPCAgent {
  def: NPCDefinition;
  index: number;
  rig: CharacterRig;
  markerRing: THREE.Mesh;
  pos: THREE.Vector3;
  yaw: number;
}

const NPC_WALK_SPEED = 2.6;
const NPC_LOD_HIDE_DIST = 155;

/**
 * Manages all romanceable NPCs in the open city at 60 FPS:
 * - Renders each NPC with their unique CharacterRig (morph-ready) + subtle accent ring
 * - Follows data-driven daily schedules using simple sidewalk pathfinding
 * - Faces the player when nearby and applies distance culling LOD for 20-NPC scalability
 */
export class CityNPCManager {
  public readonly root = new THREE.Group();
  private readonly agents: ActiveNPCAgent[] = [];
  private readonly ringGeo = new THREE.TorusGeometry(0.55, 0.04, 8, 24);
  private readonly ringMaterials: THREE.Material[] = [];

  constructor(initialMinuteOfDay: number, npcs: readonly NPCDefinition[] = ALL_NPCS) {
    this.root.name = 'CityNPCManagerRoot';

    npcs.forEach((def, index) => {
      const rig = new CharacterRig(def.appearance);
      const start = getNPCTargetWorldPosition(def, initialMinuteOfDay, index);
      const pos = new THREE.Vector3(start.x, 0, start.z);
      rig.root.position.copy(pos);

      const ringMat = new THREE.MeshStandardMaterial({
        color: def.accentColor,
        emissive: def.accentColor,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.72,
      });
      this.ringMaterials.push(ringMat);
      const markerRing = new THREE.Mesh(this.ringGeo, ringMat);
      markerRing.rotation.x = Math.PI / 2;
      markerRing.position.set(start.x, 0.06, start.z);

      this.root.add(rig.root, markerRing);

      this.agents.push({
        def,
        index,
        rig,
        markerRing,
        pos,
        yaw: 0,
      });
    });
  }

  update(dt: number, minuteOfDay: number, playerX: number, playerZ: number): void {
    for (const agent of this.agents) {
      const target = getNPCTargetWorldPosition(agent.def, minuteOfDay, agent.index);
      const distToPlayer = Math.hypot(agent.pos.x - playerX, agent.pos.z - playerZ);

      // Distance culling LOD so scaling to 20 NPCs in Phase 5B stays 60 FPS
      const visible = distToPlayer < NPC_LOD_HIDE_DIST;
      agent.rig.root.visible = visible;
      agent.markerRing.visible = visible;

      // If player is close, pause walking and face player warmly
      if (distToPlayer < 4.2) {
        const faceYaw = Math.atan2(playerX - agent.pos.x, playerZ - agent.pos.z);
        agent.yaw = this.lerpAngle(agent.yaw, faceYaw, Math.min(1, dt * 8));
        if (visible) {
          agent.rig.root.rotation.y = agent.yaw;
          agent.rig.updateAnimation(dt, 0);
        }
        continue;
      }

      // If target jumped very far (e.g. player accelerated clock 60x), fast-forward closer smoothly
      const distToTarget = Math.hypot(target.x - agent.pos.x, target.z - agent.pos.z);
      if (distToTarget > 140 && !visible) {
        agent.pos.set(target.x, 0, target.z);
      } else {
        const step = stepNPCPathfinding(
          { x: agent.pos.x, z: agent.pos.z },
          { x: target.x, z: target.z },
          NPC_WALK_SPEED,
          dt,
        );
        agent.pos.x = step.x;
        agent.pos.z = step.z;
        if (step.moving) {
          agent.yaw = this.lerpAngle(agent.yaw, step.yaw, Math.min(1, dt * 10));
        }

        if (visible) {
          agent.rig.root.position.copy(agent.pos);
          agent.rig.root.rotation.y = agent.yaw;
          agent.markerRing.position.set(agent.pos.x, 0.06, agent.pos.z);
          agent.rig.updateAnimation(dt, step.moving ? 0.58 : 0);
        }
      }
    }
  }

  findNearestNPC(
    playerX: number,
    playerZ: number,
    maxDistance: number = 3.8,
  ): { npc: NPCDefinition; distance: number } | null {
    let best: NPCDefinition | null = null;
    let bestDist = maxDistance;

    for (const agent of this.agents) {
      const d = Math.hypot(agent.pos.x - playerX, agent.pos.z - playerZ);
      if (d < bestDist) {
        bestDist = d;
        best = agent.def;
      }
    }
    return best ? { npc: best, distance: bestDist } : null;
  }

  getNPCPosition(npcId: string): THREE.Vector3 | null {
    const found = this.agents.find((a) => a.def.id === npcId);
    return found ? found.pos.clone() : null;
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  dispose(): void {
    for (const agent of this.agents) {
      agent.rig.dispose();
    }
    this.agents.length = 0;
    this.ringGeo.dispose();
    for (const mat of this.ringMaterials) {
      mat.dispose();
    }
    this.ringMaterials.length = 0;
    this.root.clear();
  }
}
