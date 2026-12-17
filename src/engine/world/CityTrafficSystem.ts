import * as THREE from 'three';

interface TrafficAgent {
  axis: 'x' | 'z';
  laneCoord: number;
  direction: 1 | -1;
  posAlong: number;
  cruiseSpeed: number;
  currentSpeed: number;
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

/**
 * Lightweight waypoint/lane traffic system with safe following distance,
 * player braking awareness, night headlights and 2-tier Three.js LOD per car.
 * Runs completely at 60 FPS inside the engine (zero React/Zustand overhead).
 */
export class CityTrafficSystem {
  public readonly root = new THREE.Group();
  private readonly agents: TrafficAgent[] = [];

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

  constructor(carCount: number = 24) {
    this.root.name = 'CityTrafficRoot';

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

      const lod = this.createCarLod(color);
      this.root.add(lod);

      this.agents.push({
        axis,
        laneCoord,
        direction,
        posAlong,
        cruiseSpeed,
        currentSpeed: cruiseSpeed,
        lod,
      });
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

  update(
    dt: number,
    playerX: number,
    playerZ: number,
    nightLightsFactor: number,
  ): void {
    this.headlightMat.emissiveIntensity = 0.15 + nightLightsFactor * 2.4;

    for (let i = 0; i < this.agents.length; i++) {
      const agent = this.agents[i]!;
      let targetSpeed = agent.cruiseSpeed;

      const worldX = agent.axis === 'x' ? agent.posAlong : agent.laneCoord;
      const worldZ = agent.axis === 'z' ? agent.posAlong : agent.laneCoord;

      // Brake smoothly if player steps into the car's path
      const dxP = playerX - worldX;
      const dzP = playerZ - worldZ;
      const forwardPlayerDist = agent.axis === 'x' ? dxP * agent.direction : dzP * agent.direction;
      const lateralPlayerDist = agent.axis === 'x' ? Math.abs(dzP) : Math.abs(dxP);
      if (forwardPlayerDist > 0 && forwardPlayerDist < 11 && lateralPlayerDist < 2.6) {
        targetSpeed = 0;
      }

      // Maintain safe following distance behind other cars in the same lane
      for (let j = 0; j < this.agents.length; j++) {
        if (i === j) continue;
        const other = this.agents[j]!;
        if (other.axis !== agent.axis || other.direction !== agent.direction) continue;
        if (Math.abs(other.laneCoord - agent.laneCoord) > 1.2) continue;

        const gap = (other.posAlong - agent.posAlong) * agent.direction;
        if (gap > 0 && gap < 12) {
          targetSpeed = Math.min(targetSpeed, gap < 6.5 ? 0 : other.currentSpeed * 0.8);
        }
      }

      agent.currentSpeed = THREE.MathUtils.lerp(
        agent.currentSpeed,
        targetSpeed,
        Math.min(1, dt * 5),
      );

      agent.posAlong += agent.currentSpeed * agent.direction * dt;
      if (agent.posAlong > ROAD_LIMIT) agent.posAlong = -ROAD_LIMIT;
      if (agent.posAlong < -ROAD_LIMIT) agent.posAlong = ROAD_LIMIT;

      const nx = agent.axis === 'x' ? agent.posAlong : agent.laneCoord;
      const nz = agent.axis === 'z' ? agent.posAlong : agent.laneCoord;
      agent.lod.position.set(nx, 0.03, nz);
      agent.lod.rotation.y =
        agent.axis === 'x'
          ? agent.direction > 0
            ? Math.PI / 2
            : -Math.PI / 2
          : agent.direction > 0
            ? 0
            : Math.PI;
    }
  }

  getVehicleCount(): number {
    return this.agents.length;
  }

  dispose(): void {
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
