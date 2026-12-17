import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { CharacterRig } from '@/engine/avatar/CharacterRig';
import type { InputState } from '@/engine/InputManager';
import type { PhysicsWorld } from '@/engine/PhysicsWorld';
import { registerPhase0Procedurals } from '@/engine/procedural/phase0Assets';
import type { SceneContext, SceneController } from '@/engine/SceneController';
import { getSunElevation } from '@/simulation/clock';
import { useGameStore } from '@/store/useGameStore';
import type { CharacterAppearance } from '@/types/game';

interface DynamicBoxEntity {
  mesh: THREE.Mesh;
  body: RAPIER.RigidBody;
}

const TERRACE_HALF_SIZE = 14;
const MAX_DYNAMIC_BOXES = 24;
const BOX_COLORS = ['#38bdf8', '#fb7185', '#fbbf24', '#34d399', '#a78bfa', '#f97316'] as const;

/**
 * Interactive Rooftop Sandbox Scene (Phase 0 base + Phase 1 customized CharacterRig):
 * - Stylized rooftop terrace overlooking an instanced city skyline (1 draw call for 90 towers)
 * - Dynamic day/night sky & directional sun shadows synced to game clock
 * - Rapier3D physics crates + customized player CharacterRig walking with procedural animation
 */
export class SandboxScene implements SceneController {
  public readonly id = 'sandbox' as const;
  public readonly scene = new THREE.Scene();
  public readonly camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 450);

  private physics: PhysicsWorld | null = null;
  private sunLight: THREE.DirectionalLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;
  private playerRig: CharacterRig | null = null;
  private monolithCrystal: THREE.Object3D | null = null;

  private readonly actorPos = new THREE.Vector3(0, 0, 5);
  private actorYaw = Math.PI;
  private currentMoveSpeed = 0;

  // Third-person orbit camera state (lives strictly inside engine, never in React/Zustand)
  private camYaw = 0;
  private camPitch = 0.34;
  private camDistance = 7.5;
  private readonly camTarget = new THREE.Vector3(0, 1.45, 5);

  private readonly dynamicBoxes: DynamicBoxEntity[] = [];
  private readonly staticBodies: RAPIER.RigidBody[] = [];
  private readonly sharedBoxGeo = new THREE.BoxGeometry(0.9, 0.9, 0.9);
  private readonly skyColor = new THREE.Color('#60a5fa');
  private readonly nightSky = new THREE.Color('#0b132b');
  private readonly dawnSky = new THREE.Color('#f97316');
  private readonly daySky = new THREE.Color('#60a5fa');
  private elapsedTime = 0;

  async init(ctx: SceneContext): Promise<void> {
    this.physics = ctx.physics;
    registerPhase0Procedurals(ctx.assets);

    this.scene.background = this.skyColor.clone();
    this.scene.fog = new THREE.FogExp2('#60a5fa', 0.0045);

    this.setupLighting();
    this.buildTerrace(ctx.physics);
    this.buildInstancedSkyline();

    const monolith = await ctx.assets.load('prop.sandbox_monolith');
    monolith.object.position.set(0, 0, -2.5);
    this.scene.add(monolith.object);
    this.monolithCrystal = monolith.object.getObjectByName('FloatingCrystal') ?? null;

    // Instantiate the player's customized CharacterRig from Phase 1
    const appearance = useGameStore.getState().appearance;
    this.playerRig = new CharacterRig(appearance);
    this.playerRig.root.position.copy(this.actorPos);
    this.playerRig.root.rotation.y = this.actorYaw;
    this.scene.add(this.playerRig.root);
    await this.playerRig.tryAttachGlb(ctx.assets, appearance.gender);

    // Initial physics demonstration crates
    this.spawnPhysicsBox(3.5, 4.5, -1);
    this.spawnPhysicsBox(3.9, 6.2, -0.8);
    this.spawnPhysicsBox(-3.5, 5.0, -1.5);
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight('#dbeafe', '#334155', 0.85);
    this.scene.add(hemi);
    this.hemiLight = hemi;

    const sun = new THREE.DirectionalLight('#fff7ed', 2.2);
    sun.position.set(22, 32, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 110;
    const extent = 22;
    sun.shadow.camera.left = -extent;
    sun.shadow.camera.right = extent;
    sun.shadow.camera.top = extent;
    sun.shadow.camera.bottom = -extent;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
    this.sunLight = sun;
  }

  private buildTerrace(physics: PhysicsWorld): void {
    const floorGeo = new THREE.BoxGeometry(TERRACE_HALF_SIZE * 2, 1, TERRACE_HALF_SIZE * 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.72,
      metalness: 0.08,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.5;
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);

    const floorBody = physics.createStaticBox(
      { x: TERRACE_HALF_SIZE, y: 0.5, z: TERRACE_HALF_SIZE },
      { x: 0, y: -0.5, z: 0 },
    );
    this.staticBodies.push(floorBody.body);

    const grid = new THREE.GridHelper(
      TERRACE_HALF_SIZE * 2,
      TERRACE_HALF_SIZE * 2,
      '#94a3b8',
      '#94a3b8',
    );
    grid.position.y = 0.01;
    const gridMat = grid.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.25;
    this.scene.add(grid);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      metalness: 0.1,
    });
    const railHeight = 1.15;
    const span = TERRACE_HALF_SIZE * 2;
    const sides: Array<{ pos: [number, number, number]; size: [number, number, number] }> = [
      { pos: [0, railHeight / 2, -TERRACE_HALF_SIZE], size: [span, railHeight, 0.12] },
      { pos: [0, railHeight / 2, TERRACE_HALF_SIZE], size: [span, railHeight, 0.12] },
      { pos: [-TERRACE_HALF_SIZE, railHeight / 2, 0], size: [0.12, railHeight, span] },
      { pos: [TERRACE_HALF_SIZE, railHeight / 2, 0], size: [0.12, railHeight, span] },
    ];

    for (const side of sides) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(...side.size), glassMat);
      rail.position.set(...side.pos);
      this.scene.add(rail);

      const wallBody = physics.createStaticBox(
        { x: side.size[0] / 2, y: railHeight / 2, z: side.size[2] / 2 },
        { x: side.pos[0], y: side.pos[1], z: side.pos[2] },
      );
      this.staticBodies.push(wallBody.body);
    }
  }

  private buildInstancedSkyline(): void {
    const count = 90;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.55,
      metalness: 0.22,
    });

    const instanced = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = ['#475569', '#64748b', '#334155', '#1e293b', '#52637a'];

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 5) * 0.08;
      const radius = 55 + ((i * 29) % 120);
      const width = 8 + ((i * 7) % 14);
      const depth = 8 + ((i * 11) % 14);
      const height = 18 + ((i * 19) % 68);

      dummy.position.set(
        Math.cos(angle) * radius,
        height / 2 - 42,
        Math.sin(angle) * radius,
      );
      dummy.scale.set(width, height, depth);
      dummy.rotation.y = (i % 4) * (Math.PI / 2);
      dummy.updateMatrix();
      instanced.setMatrixAt(i, dummy.matrix);

      color.set(palette[i % palette.length] ?? '#475569');
      instanced.setColorAt(i, color);
    }

    instanced.instanceMatrix.needsUpdate = true;
    if (instanced.instanceColor) {
      instanced.instanceColor.needsUpdate = true;
    }
    this.scene.add(instanced);
  }

  private spawnPhysicsBox(x?: number, y?: number, z?: number): void {
    if (!this.physics) return;

    if (this.dynamicBoxes.length >= MAX_DYNAMIC_BOXES) {
      const oldest = this.dynamicBoxes.shift();
      if (oldest) {
        this.scene.remove(oldest.mesh);
        (oldest.mesh.material as THREE.Material).dispose();
        this.physics.removeBody(oldest.body);
      }
    }

    const px = x ?? this.actorPos.x + (Math.random() - 0.5) * 3;
    const py = y ?? 5.5 + Math.random() * 2;
    const pz = z ?? this.actorPos.z - 2 + (Math.random() - 0.5) * 3;
    const clampedX = Math.max(-TERRACE_HALF_SIZE + 1.5, Math.min(TERRACE_HALF_SIZE - 1.5, px));
    const clampedZ = Math.max(-TERRACE_HALF_SIZE + 1.5, Math.min(TERRACE_HALF_SIZE - 1.5, pz));

    const color = BOX_COLORS[this.dynamicBoxes.length % BOX_COLORS.length] ?? '#38bdf8';
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.15 });
    const mesh = new THREE.Mesh(this.sharedBoxGeo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(clampedX, py, clampedZ);
    this.scene.add(mesh);

    const { body } = this.physics.createDynamicBox(
      { x: 0.45, y: 0.45, z: 0.45 },
      { x: clampedX, y: py, z: clampedZ },
      0.35,
    );

    this.dynamicBoxes.push({ mesh, body });
  }

  handleAction(action: string, payload?: unknown): void {
    if (action === 'spawn_box') {
      this.spawnPhysicsBox();
    } else if (action === 'set_appearance' && payload && this.playerRig) {
      this.playerRig.applyAppearance(payload as CharacterAppearance);
    }
  }

  fixedUpdate(fixedDt: number, input: Readonly<InputState>): void {
    if (input.jumpPressed) {
      this.spawnPhysicsBox();
    }

    const mag = Math.hypot(input.moveX, input.moveZ);
    if (mag > 0.01) {
      const speed = input.sprint ? 7.2 : 4.2;
      const forwardX = -Math.sin(this.camYaw);
      const forwardZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      const moveDirX = rightX * input.moveX + forwardX * -input.moveZ;
      const moveDirZ = rightZ * input.moveX + forwardZ * -input.moveZ;
      const len = Math.hypot(moveDirX, moveDirZ);

      if (len > 0.001) {
        const nx = moveDirX / len;
        const nz = moveDirZ / len;
        this.actorPos.x = Math.max(
          -TERRACE_HALF_SIZE + 1,
          Math.min(TERRACE_HALF_SIZE - 1, this.actorPos.x + nx * speed * fixedDt),
        );
        this.actorPos.z = Math.max(
          -TERRACE_HALF_SIZE + 1,
          Math.min(TERRACE_HALF_SIZE - 1, this.actorPos.z + nz * speed * fixedDt),
        );
        this.actorYaw = Math.atan2(nx, nz);
        this.currentMoveSpeed = input.sprint ? 1.0 : 0.6;
      }
    } else {
      this.currentMoveSpeed = 0;
    }
  }

  update(dt: number, input: Readonly<InputState>, minuteOfDay: number): void {
    this.elapsedTime += dt;

    for (const item of this.dynamicBoxes) {
      const t = item.body.translation();
      const r = item.body.rotation();
      item.mesh.position.set(t.x, t.y, t.z);
      item.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }

    if (this.playerRig) {
      this.playerRig.root.position.lerp(this.actorPos, Math.min(1, dt * 16 + 0.15));
      this.playerRig.root.rotation.y = this.actorYaw;
      this.playerRig.updateAnimation(dt, this.currentMoveSpeed);
    }

    if (this.monolithCrystal) {
      this.monolithCrystal.rotation.y += dt * 0.9;
      this.monolithCrystal.position.y = 1.65 + Math.sin(this.elapsedTime * 2.2) * 0.14;
    }

    this.camYaw -= input.lookX * 0.0065;
    this.camPitch = Math.max(0.12, Math.min(1.25, this.camPitch + input.lookY * 0.0055));
    this.camDistance = Math.max(3.5, Math.min(18, this.camDistance + input.zoomDelta * 0.85));

    const desiredTarget = new THREE.Vector3(this.actorPos.x, 1.45, this.actorPos.z);
    this.camTarget.lerp(desiredTarget, dt > 0 ? Math.min(1, dt * 10) : 1);

    const horizDist = Math.cos(this.camPitch) * this.camDistance;
    this.camera.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * horizDist,
      this.camTarget.y + Math.sin(this.camPitch) * this.camDistance,
      this.camTarget.z + Math.cos(this.camYaw) * horizDist,
    );
    this.camera.lookAt(this.camTarget);

    this.updateDayNightLighting(minuteOfDay);
  }

  private updateDayNightLighting(minuteOfDay: number): void {
    const elevation = getSunElevation(minuteOfDay);
    const dayFactor = THREE.MathUtils.clamp((elevation + 0.15) / 0.85, 0, 1);
    const sunsetFactor = THREE.MathUtils.clamp(1 - Math.abs(elevation - 0.08) * 3.4, 0, 1);

    this.skyColor.copy(this.nightSky).lerp(this.daySky, dayFactor);
    this.skyColor.lerp(this.dawnSky, sunsetFactor * 0.55);

    this.scene.background = this.skyColor;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.skyColor);
    }

    if (this.sunLight) {
      const sunAngle = (minuteOfDay / (24 * 60)) * Math.PI * 2 - Math.PI / 2;
      this.sunLight.position.set(
        Math.cos(sunAngle) * 45,
        Math.max(4, Math.sin(sunAngle) * 45),
        18,
      );
      this.sunLight.intensity = 0.25 + dayFactor * 2.15;
      this.sunLight.color.set('#fff7ed').lerp(new THREE.Color('#fb923c'), sunsetFactor * 0.7);
    }

    if (this.hemiLight) {
      this.hemiLight.intensity = 0.32 + dayFactor * 0.65;
    }
  }

  onResize(width: number, height: number): void {
    if (height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.playerRig?.dispose();
    this.playerRig = null;

    if (this.physics) {
      for (const box of this.dynamicBoxes) {
        this.physics.removeBody(box.body);
      }
      for (const body of this.staticBodies) {
        this.physics.removeBody(body);
      }
    }
    this.dynamicBoxes.length = 0;
    this.staticBodies.length = 0;
    this.sharedBoxGeo.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
    this.scene.clear();
  }
}
