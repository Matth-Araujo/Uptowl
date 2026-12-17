import * as THREE from 'three';
import { ALL_NPCS } from '@/data/npcs';
import type { AssetManager } from '@/engine/AssetManager';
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
  animAccum: number;
}

export interface MinimapNpcDot {
  x: number;
  z: number;
  color: string;
}

const NPC_WALK_SPEED = 2.6;
/** < 38m: full 60 FPS AnimationMixer */
const NPC_LOD_FULL_DIST = 38;
/** 38..85m: full mesh, AnimationMixer throttled to ~8 Hz */
const NPC_LOD_THROTTLED_DIST = 85;
/** 85..165m: single InstancedMesh capsule proxy (1 draw call total) */
const NPC_LOD_HIDE_DIST = 165;
const THROTTLED_ANIM_INTERVAL = 0.125;

/**
 * Manages all 20 romanceable NPCs in the open city at 60 FPS:
 * - Loads shared cached .glb rigged avatars (female & male) with unique tints/morphs
 * - 3-tier Animation LOD: full 60 FPS near, 8 Hz throttled mid-range, InstancedMesh proxy far
 * - Follows data-driven daily schedules using simple sidewalk pathfinding
 * - Faces the player when nearby and exposes zero-allocation minimap dot positions
 */
export class CityNPCManager {
  public readonly root = new THREE.Group();
  private readonly agents: ActiveNPCAgent[] = [];
  private readonly ringGeo = new THREE.TorusGeometry(0.55, 0.04, 8, 24);
  private readonly ringMaterials: THREE.Material[] = [];

  // Single-draw-call InstancedMesh proxy for distant NPCs (85..165m)
  private readonly proxyGeo = new THREE.CapsuleGeometry(0.28, 1.05, 4, 8);
  private readonly proxyMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.72,
    metalness: 0.05,
  });
  private readonly proxyInstanced: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly minimapDots: MinimapNpcDot[] = [];
  private disposed = false;

  constructor(
    initialMinuteOfDay: number,
    npcs: readonly NPCDefinition[] = ALL_NPCS,
    assets?: AssetManager,
  ) {
    this.root.name = 'CityNPCManagerRoot';
    this.proxyInstanced = new THREE.InstancedMesh(this.proxyGeo, this.proxyMat, Math.max(1, npcs.length));
    this.proxyInstanced.name = 'DistantNPCProxies';
    this.proxyInstanced.frustumCulled = false;

    const proxyColor = new THREE.Color();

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

      // Hide proxy initially by scaling to zero
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.proxyInstanced.setMatrixAt(index, this.dummy.matrix);
      proxyColor.set(def.accentColor);
      this.proxyInstanced.setColorAt(index, proxyColor);

      this.agents.push({
        def,
        index,
        rig,
        markerRing,
        pos,
        yaw: 0,
        animAccum: (index % 8) * 0.015, // Stagger throttled updates across frames
      });

      this.minimapDots.push({ x: start.x, z: start.z, color: def.accentColor });
    });

    this.proxyInstanced.instanceMatrix.needsUpdate = true;
    if (this.proxyInstanced.instanceColor) {
      this.proxyInstanced.instanceColor.needsUpdate = true;
    }
    this.root.add(this.proxyInstanced);

    if (assets) {
      void this.attachGlbModels(assets);
    }
  }

  private async attachGlbModels(assets: AssetManager): Promise<void> {
    await Promise.all(
      this.agents.map(async (agent) => {
        if (this.disposed) return;
        await agent.rig.tryAttachGlb(assets, agent.def.appearance.gender);
        if (this.disposed) {
          agent.rig.dispose();
        }
      }),
    );
  }

  update(
    dt: number,
    minuteOfDay: number,
    playerX: number,
    playerZ: number,
    excludedNpcId: string | null = null,
  ): void {
    let proxyDirty = false;

    for (let i = 0; i < this.agents.length; i++) {
      const agent = this.agents[i]!;
      const dot = this.minimapDots[i]!;

      if (excludedNpcId && agent.def.id === excludedNpcId) {
        agent.rig.root.visible = false;
        agent.markerRing.visible = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.proxyInstanced.setMatrixAt(i, this.dummy.matrix);
        dot.x = 99999;
        dot.z = 99999;
        proxyDirty = true;
        continue;
      }

      const target = getNPCTargetWorldPosition(agent.def, minuteOfDay, agent.index);
      const distToPlayer = Math.hypot(agent.pos.x - playerX, agent.pos.z - playerZ);

      const useFullRig = distToPlayer < NPC_LOD_THROTTLED_DIST;
      const useProxy = !useFullRig && distToPlayer < NPC_LOD_HIDE_DIST;
      const isNear = distToPlayer < NPC_LOD_FULL_DIST;

      agent.rig.root.visible = useFullRig;
      agent.markerRing.visible = useFullRig;

      let speedNorm = 0;

      // If player is close, pause walking and face player warmly
      if (distToPlayer < 4.2) {
        const faceYaw = Math.atan2(playerX - agent.pos.x, playerZ - agent.pos.z);
        agent.yaw = this.lerpAngle(agent.yaw, faceYaw, Math.min(1, dt * 8));
        speedNorm = 0;
      } else {
        const distToTarget = Math.hypot(target.x - agent.pos.x, target.z - agent.pos.z);
        if (distToTarget > 140 && !useFullRig) {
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
            speedNorm = 0.52;
          }
        }
      }

      dot.x = agent.pos.x;
      dot.z = agent.pos.z;

      if (useFullRig) {
        agent.rig.root.position.copy(agent.pos);
        agent.rig.root.rotation.y = agent.yaw;
        agent.markerRing.position.set(agent.pos.x, 0.06, agent.pos.z);

        if (isNear) {
          agent.rig.updateAnimation(dt, speedNorm, true);
        } else {
          // Throttled 8 Hz animation update for mid-range NPCs
          agent.animAccum += dt;
          if (agent.animAccum >= THROTTLED_ANIM_INTERVAL) {
            agent.rig.updateAnimation(agent.animAccum, speedNorm, true);
            agent.animAccum = 0;
          }
        }

        // Hide proxy slot
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.proxyInstanced.setMatrixAt(i, this.dummy.matrix);
        proxyDirty = true;
      } else if (useProxy) {
        this.dummy.position.set(agent.pos.x, 0.84, agent.pos.z);
        this.dummy.rotation.set(0, agent.yaw, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.proxyInstanced.setMatrixAt(i, this.dummy.matrix);
        proxyDirty = true;
      } else {
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.proxyInstanced.setMatrixAt(i, this.dummy.matrix);
        proxyDirty = true;
      }
    }

    if (proxyDirty) {
      this.proxyInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  getMinimapDots(): readonly MinimapNpcDot[] {
    return this.minimapDots;
  }

  findNearestNPC(
    playerX: number,
    playerZ: number,
    maxDistance: number = 3.8,
  ): { npc: NPCDefinition; distance: number } | null {
    let best: NPCDefinition | null = null;
    let bestDist = maxDistance;

    for (const agent of this.agents) {
      if (!agent.rig.root.visible) continue;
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
    this.disposed = true;
    for (const agent of this.agents) {
      agent.rig.dispose();
    }
    this.agents.length = 0;
    this.ringGeo.dispose();
    for (const mat of this.ringMaterials) {
      mat.dispose();
    }
    this.ringMaterials.length = 0;
    this.proxyGeo.dispose();
    this.proxyMat.dispose();
    this.proxyInstanced.dispose();
    this.root.clear();
  }
}
