import * as THREE from 'three';

interface PedestrianAgent {
  axis: 'x' | 'z';
  sidewalkCoord: number;
  direction: 1 | -1;
  posAlong: number;
  speed: number;
  phase: number;
}

const SIDEWALK_LINES = [-130.5, -109.5, -10.5, 10.5, 109.5, 130.5] as const;
const OUTFIT_COLORS = [
  '#38bdf8',
  '#fb7185',
  '#34d399',
  '#f59e0b',
  '#a78bfa',
  '#e2e8f0',
  '#1e293b',
  '#f97316',
] as const;
const SKIN_COLORS = ['#f2cfb8', '#d49d76', '#a86e46', '#683c24', '#dfb08c'] as const;
const WALK_LIMIT = 220;

/**
 * 60 sidewalk pedestrians rendered via 3 InstancedMeshes (torso, head, legs) = 3 draw calls total.
 * Animated smoothly at 60 FPS strictly in the engine layer.
 */
export class CityPedestrianSystem {
  public readonly root = new THREE.Group();

  private readonly agents: PedestrianAgent[] = [];
  private readonly torsoInst: THREE.InstancedMesh;
  private readonly headInst: THREE.InstancedMesh;
  private readonly legsInst: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private animTime = 0;

  constructor(count: number = 60) {
    this.root.name = 'CityPedestriansRoot';

    const torsoGeo = new THREE.CapsuleGeometry(0.2, 0.45, 4, 8);
    const headGeo = new THREE.SphereGeometry(0.16, 10, 8);
    const legsGeo = new THREE.CylinderGeometry(0.17, 0.14, 0.72, 8);

    const torsoMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72 });
    const headMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.65 });
    const legsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.8 });

    this.torsoInst = new THREE.InstancedMesh(torsoGeo, torsoMat, count);
    this.headInst = new THREE.InstancedMesh(headGeo, headMat, count);
    this.legsInst = new THREE.InstancedMesh(legsGeo, legsMat, count);
    this.torsoInst.castShadow = true;
    this.headInst.castShadow = true;
    this.torsoInst.frustumCulled = false;
    this.headInst.frustumCulled = false;
    this.legsInst.frustumCulled = false;

    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const direction: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const sidewalkCoord = SIDEWALK_LINES[i % SIDEWALK_LINES.length] ?? 10.5;
      const posAlong = -WALK_LIMIT + ((i * 47) % (WALK_LIMIT * 2));
      const speed = 1.25 + (i % 4) * 0.25;

      this.agents.push({
        axis,
        sidewalkCoord,
        direction,
        posAlong,
        speed,
        phase: i * 0.9,
      });

      color.set(OUTFIT_COLORS[i % OUTFIT_COLORS.length] ?? '#38bdf8');
      this.torsoInst.setColorAt(i, color);
      color.set(SKIN_COLORS[i % SKIN_COLORS.length] ?? '#d49d76');
      this.headInst.setColorAt(i, color);
    }

    if (this.torsoInst.instanceColor) this.torsoInst.instanceColor.needsUpdate = true;
    if (this.headInst.instanceColor) this.headInst.instanceColor.needsUpdate = true;

    this.root.add(this.torsoInst, this.headInst, this.legsInst);
  }

  update(dt: number): void {
    this.animTime += dt;

    for (let i = 0; i < this.agents.length; i++) {
      const p = this.agents[i]!;
      p.posAlong += p.speed * p.direction * dt;
      if (p.posAlong > WALK_LIMIT) p.posAlong = -WALK_LIMIT;
      if (p.posAlong < -WALK_LIMIT) p.posAlong = WALK_LIMIT;

      const wx = p.axis === 'x' ? p.posAlong : p.sidewalkCoord;
      const wz = p.axis === 'z' ? p.posAlong : p.sidewalkCoord;
      const bob = Math.abs(Math.sin(this.animTime * 5.2 + p.phase)) * 0.055;
      const yaw =
        p.axis === 'x'
          ? p.direction > 0
            ? Math.PI / 2
            : -Math.PI / 2
          : p.direction > 0
            ? 0
            : Math.PI;

      // Legs
      this.dummy.position.set(wx, 0.36 + bob * 0.3, wz);
      this.dummy.rotation.set(0, yaw, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.legsInst.setMatrixAt(i, this.dummy.matrix);

      // Torso
      this.dummy.position.set(wx, 1.02 + bob, wz);
      this.dummy.updateMatrix();
      this.torsoInst.setMatrixAt(i, this.dummy.matrix);

      // Head
      this.dummy.position.set(wx, 1.54 + bob, wz);
      this.dummy.updateMatrix();
      this.headInst.setMatrixAt(i, this.dummy.matrix);
    }

    this.legsInst.instanceMatrix.needsUpdate = true;
    this.torsoInst.instanceMatrix.needsUpdate = true;
    this.headInst.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.torsoInst.geometry.dispose();
    (this.torsoInst.material as THREE.Material).dispose();
    this.torsoInst.dispose();

    this.headInst.geometry.dispose();
    (this.headInst.material as THREE.Material).dispose();
    this.headInst.dispose();

    this.legsInst.geometry.dispose();
    (this.legsInst.material as THREE.Material).dispose();
    this.legsInst.dispose();
    this.root.clear();
  }
}
