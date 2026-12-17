import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { PhysicsWorld } from '@/engine/PhysicsWorld';
import { selectNearbyTrafficIndices } from '@/simulation/vehiclePhysics';

interface TrafficAgent {
  axis: 'x' | 'z';
  laneCoord: number;
  direction: 1 | -1;
  posAlong: number;
  worldX: number;
  worldZ: number;
  yaw: number;
  cruiseSpeed: number;
  currentSpeed: number;
  /** Temporary hazard-stop timer triggered on near-contact so rails never push the player forever */
  stopTimer: number;
  /** Assigned index into the fixed kinematic Rapier collider pool, or -1 if distant */
  colliderSlot: number;
  lod: THREE.LOD;
}

const LANE_OFFSETS = [-120, 0, 120] as const;
const CAR_COLORS = [
  '#ef4444',
  '#38bdf8',
  '#f59e0b',
  '#f8fafc',
  '#10b981',
  '#8b5cf6',
  '#fb7185',
  '#334155',
] as const;
const ROAD_LIMIT = 280;
const MAX_NEARBY_COLLIDERS = 8;
const COLLIDER_ACTIVATION_RADIUS = 55;
const COLLIDER_CENTER_Y = 0.65;

/**
 * Lightweight waypoint/lane traffic system with:
 * - Safe following distance & player/vehicle braking awareness
 * - 2-tier Three.js LOD per car & night headlights
 * - Fixed pool of Rapier kinematicPositionBased colliders (only for the 8 nearest cars within 55m)
 *   so collisions are solid without paying physics cost for distant traffic
 * - Anti-crush hazard-stop latch when in contact/near-contact with the player
 *
 * Runs completely at 60 FPS inside the engine (zero React/Zustand overhead).
 */
export class CityTrafficSystem {
  public readonly root = new THREE.Group();
  private readonly agents: TrafficAgent[] = [];
  private readonly agentPositionsScratch: Array<{ x: number; z: number }> = [];
  private readonly quatScratch = new THREE.Quaternion();
  private readonly upAxis = new THREE.Vector3(0, 1, 0);

  private readonly physics: PhysicsWorld | null;
  private readonly colliderPool: RAPIER.RigidBody[] = [];
  private readonly slotOwner: number[] = [];

  private readonly bodyGeo = new THREE.BoxGeometry(1.9, 0.72, 4.1);
  private readonly cabinGeo = new THREE.BoxGeometry(1.65, 0.56, 2.05);
  private readonly wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10);
  private readonly headlightGeo = new THREE.BoxGeometry(0.36, 0.16, 0.08);
  private readonly proxyGeo = new THREE.BoxGeometry(1.9, 1.15, 4.0);

  private readonly cabinMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2, metalness: 0.5 });
  private readonly wheelMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.85 });
  private readonly headlightMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#fde047',
    emissiveIntensity: 0.2,
  });
  private readonly taillightMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#dc2626',
    emissiveIntensity: 0.65,
  });

  private readonly ownedMaterials: THREE.Material[] = [];
  private activeColliderCount = 0;

  constructor(carCount: number = 24, physics?: PhysicsWorld) {
    this.root.name = 'CityTrafficRoot';
    this.physics = physics ?? null;

    if (this.physics) {
      for (let s = 0; s < MAX_NEARBY_COLLIDERS; s++) {
        const parkY = -120 - s * 5;
        const bodyDesc = this.physics.rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(
          0,
          parkY,
          0,
        );
        const body = this.physics.world.createRigidBody(bodyDesc);
        const colDesc = this.physics.rapier.ColliderDesc.cuboid(0.96, 0.62, 2.08)
          .setFriction(0.45)
          .setRestitution(0.12);
        this.physics.world.createCollider(colDesc, body);
        this.colliderPool.push(body);
        this.slotOwner.push(-1);
      }
    }

    for (let i = 0; i < carCount; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const direction: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const roadCenter = LANE_OFFSETS[Math.floor(i / 4) % LANE_OFFSETS.length] ?? 0;
      // Right-hand lane offset (~3.8m from road center)
      const laneShift = axis === 'x' ? direction * 3.8 : -direction * 3.8;
      const laneCoord = roadCenter + laneShift;
      const posAlong = -ROAD_LIMIT + ((i * 73) % (ROAD_LIMIT * 2));
      const cruiseSpeed = 8.5 + (i % 5) * 1.4;
      const color = CAR_COLORS[i % CAR_COLORS.length] ?? '#38bdf8';

      const worldX = axis === 'x' ? posAlong : laneCoord;
      const worldZ = axis === 'z' ? posAlong : laneCoord;
      const yaw =
        axis === 'x' ? (direction > 0 ? Math.PI / 2 : -Math.PI / 2) : direction > 0 ? 0 : Math.PI;

      const lod = this.createCarLod(color);
      lod.position.set(worldX, 0.03, worldZ);
      lod.rotation.y = yaw;
      this.root.add(lod);

      this.agents.push({
        axis,
        laneCoord,
        direction,
        posAlong,
        worldX,
        worldZ,
        yaw,
        cruiseSpeed,
        currentSpeed: cruiseSpeed,
        stopTimer: 0,
        colliderSlot: -1,
        lod,
      });
      this.agentPositionsScratch.push({ x: worldX, z: worldZ });
    }
  }

  private createCarLod(colorHex: string): THREE.LOD {
    const paintMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.28,
      metalness: 0.45,
    });
    this.ownedMaterials.push(paintMat);

    // LOD 0: Detailed car with cabin, 4 wheels, headlights and taillights
    const detail = new THREE.Group();
    const chassis = new THREE.Mesh(this.bodyGeo, paintMat);
    chassis.position.y = 0.62;
    chassis.castShadow = true;
    detail.add(chassis);

    const cabin = new THREE.Mesh(this.cabinGeo, this.cabinMat);
    cabin.position.set(0, 1.2, -0.15);
    cabin.castShadow = true;
    detail.add(cabin);

    for (const [wx, wz] of [
      [-0.92, 1.25],
      [0.92, 1.25],
      [-0.92, -1.25],
      [0.92, -1.25],
    ] as const) {
      const wheel = new THREE.Mesh(this.wheelGeo, this.wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.34, wz);
      detail.add(wheel);
    }

    for (const sx of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(this.headlightGeo, this.headlightMat);
      hl.position.set(sx, 0.68, 2.06);
      detail.add(hl);

      const tl = new THREE.Mesh(this.headlightGeo, this.taillightMat);
      tl.position.set(sx, 0.68, -2.06);
      detail.add(tl);
    }

    // LOD 1: Distant low-poly proxy (1 box draw call)
    const proxy = new THREE.Mesh(this.proxyGeo, paintMat);
    proxy.position.y = 0.72;

    const lod = new THREE.LOD();
    lod.addLevel(detail, 0);
    lod.addLevel(proxy, 75);
    return lod;
  }

  /**
   * Advances traffic cars at fixed 60 Hz and syncs the kinematic collider pool for nearby cars.
   */
  fixedUpdate(
    fixedDt: number,
    focusX: number,
    focusZ: number,
    playerCarX?: number,
    playerCarZ?: number,
  ): void {
    const hasPlayerCar = playerCarX !== undefined && playerCarZ !== undefined;

    for (let i = 0; i < this.agents.length; i++) {
      const agent = this.agents[i]!;
      let targetSpeed = agent.cruiseSpeed;
      let hardStop = false;

      if (agent.stopTimer > 0) {
        agent.stopTimer = Math.max(0, agent.stopTimer - fixedDt);
        targetSpeed = 0;
      }

      // Check obstacle clearance against active focus (player on foot or driving)
      const checkObstacle = (ox: number, oz: number, brakeRange: number, latRange: number, contactFwd: number, contactLat: number) => {
        const dx = ox - agent.worldX;
        const dz = oz - agent.worldZ;
        const fwd = agent.axis === 'x' ? dx * agent.direction : dz * agent.direction;
        const lat = agent.axis === 'x' ? Math.abs(dz) : Math.abs(dx);

        if (fwd > -2.4 && fwd < contactFwd && lat < contactLat) {
          // Near-contact or active collision: halt immediately so rails never crush the player
          hardStop = true;
          agent.stopTimer = Math.max(agent.stopTimer, 2.0);
        } else if (fwd > 0 && fwd < brakeRange && lat < latRange) {
          targetSpeed = 0;
        }
      };

      checkObstacle(focusX, focusZ, 12.5, 2.7, 3.8, 2.35);
      if (hasPlayerCar) {
        checkObstacle(playerCarX, playerCarZ, 13.5, 3.0, 4.4, 2.55);
      }

      // Maintain safe following distance behind other cars in the same lane
      for (let j = 0; j < this.agents.length; j++) {
        if (i === j) continue;
        const other = this.agents[j]!;
        if (other.axis !== agent.axis || other.direction !== agent.direction) continue;
        if (Math.abs(other.laneCoord - agent.laneCoord) > 1.2) continue;

        const gap = (other.posAlong - agent.posAlong) * agent.direction;
        if (gap > 0 && gap < 12.5) {
          targetSpeed = Math.min(targetSpeed, gap < 6.8 ? 0 : other.currentSpeed * 0.8);
        }
      }

      if (hardStop) {
        agent.currentSpeed = 0;
      } else {
        const accelRate = targetSpeed < agent.currentSpeed ? 7.5 : 4.0;
        agent.currentSpeed = THREE.MathUtils.lerp(
          agent.currentSpeed,
          targetSpeed,
          Math.min(1, fixedDt * accelRate),
        );
      }

      const prevAlong = agent.posAlong;
      agent.posAlong += agent.currentSpeed * agent.direction * fixedDt;
      let wrapped = false;
      if (agent.posAlong > ROAD_LIMIT) {
        agent.posAlong = -ROAD_LIMIT;
        wrapped = true;
      } else if (agent.posAlong < -ROAD_LIMIT) {
        agent.posAlong = ROAD_LIMIT;
        wrapped = true;
      }
      if (wrapped && Math.abs(agent.posAlong - prevAlong) > ROAD_LIMIT && agent.colliderSlot !== -1) {
        // Detach before teleport-wrap across the map so it doesn't sweep through the city
        this.releaseColliderSlot(agent);
      }

      agent.worldX = agent.axis === 'x' ? agent.posAlong : agent.laneCoord;
      agent.worldZ = agent.axis === 'z' ? agent.posAlong : agent.laneCoord;
      const scratch = this.agentPositionsScratch[i]!;
      scratch.x = agent.worldX;
      scratch.z = agent.worldZ;
    }

    if (this.colliderPool.length > 0) {
      this.syncNearbyColliders(focusX, focusZ);
    }
  }

  private releaseColliderSlot(agent: TrafficAgent): void {
    const slot = agent.colliderSlot;
    if (slot < 0) return;
    const body = this.colliderPool[slot];
    if (body) {
      const parkY = -120 - slot * 5;
      body.setTranslation({ x: 0, y: parkY, z: 0 }, true);
      body.setNextKinematicTranslation({ x: 0, y: parkY, z: 0 });
    }
    this.slotOwner[slot] = -1;
    agent.colliderSlot = -1;
  }

  private syncNearbyColliders(focusX: number, focusZ: number): void {
    const nearbyIndices = selectNearbyTrafficIndices(
      this.agentPositionsScratch,
      focusX,
      focusZ,
      COLLIDER_ACTIVATION_RADIUS,
      MAX_NEARBY_COLLIDERS,
    );
    const nearbySet = new Set(nearbyIndices);

    // Release slots whose owners moved outside the nearby set
    for (let s = 0; s < this.slotOwner.length; s++) {
      const ownerIdx = this.slotOwner[s]!;
      if (ownerIdx !== -1 && !nearbySet.has(ownerIdx)) {
        const owner = this.agents[ownerIdx];
        if (owner) this.releaseColliderSlot(owner);
      }
    }

    // Assign free slots to newly nearby agents & update kinematic transforms
    let active = 0;
    for (const idx of nearbyIndices) {
      const agent = this.agents[idx]!;
      let freshlyAssigned = false;

      if (agent.colliderSlot === -1) {
        const freeSlot = this.slotOwner.indexOf(-1);
        if (freeSlot === -1) continue;
        agent.colliderSlot = freeSlot;
        this.slotOwner[freeSlot] = idx;
        freshlyAssigned = true;
      }

      const body = this.colliderPool[agent.colliderSlot]!;
      this.quatScratch.setFromAxisAngle(this.upAxis, agent.yaw);
      const pos = { x: agent.worldX, y: COLLIDER_CENTER_Y, z: agent.worldZ };
      const rot = {
        x: this.quatScratch.x,
        y: this.quatScratch.y,
        z: this.quatScratch.z,
        w: this.quatScratch.w,
      };

      if (freshlyAssigned) {
        // Teleport immediately into place without generating a sweep impulse from y = -120
        body.setTranslation(pos, true);
        body.setRotation(rot, true);
        body.setNextKinematicTranslation(pos);
        body.setNextKinematicRotation(rot);
      } else {
        body.setNextKinematicTranslation(pos);
        body.setNextKinematicRotation(rot);
      }
      active += 1;
    }

    this.activeColliderCount = active;
  }

  /**
   * Syncs 3D LOD meshes and night headlight intensity from the latest physics-stepped traffic state.
   */
  update(_dt: number, nightLightsFactor: number): void {
    this.headlightMat.emissiveIntensity = 0.15 + nightLightsFactor * 2.4;

    for (let i = 0; i < this.agents.length; i++) {
      const agent = this.agents[i]!;
      agent.lod.position.set(agent.worldX, 0.03, agent.worldZ);
      agent.lod.rotation.y = agent.yaw;
    }
  }

  getVehicleCount(): number {
    return this.agents.length;
  }

  getActiveColliderCount(): number {
    return this.activeColliderCount;
  }

  dispose(): void {
    if (this.physics) {
      for (const body of this.colliderPool) {
        this.physics.removeBody(body);
      }
    }
    this.colliderPool.length = 0;
    this.slotOwner.length = 0;
    this.activeColliderCount = 0;

    this.bodyGeo.dispose();
    this.cabinGeo.dispose();
    this.wheelGeo.dispose();
    this.headlightGeo.dispose();
    this.proxyGeo.dispose();
    this.cabinMat.dispose();
    this.wheelMat.dispose();
    this.headlightMat.dispose();
    this.taillightMat.dispose();
    for (const m of this.ownedMaterials) {
      m.dispose();
    }
    this.ownedMaterials.length = 0;
    this.root.clear();
  }
}
