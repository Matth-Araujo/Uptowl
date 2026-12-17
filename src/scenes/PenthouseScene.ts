import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { getFurnitureItem } from '@/data/furniture';
import { getNPCById } from '@/data/npcs';
import type { AssetManager } from '@/engine/AssetManager';
import { CharacterRig } from '@/engine/avatar/CharacterRig';
import { CharacterController } from '@/engine/CharacterController';
import type { InputState } from '@/engine/InputManager';
import type { PhysicsWorld } from '@/engine/PhysicsWorld';
import {
  applyFurnitureStyle,
  registerFurnitureProcedurals,
} from '@/engine/procedural/furnitureAssets';
import type { SceneContext, SceneController } from '@/engine/SceneController';
import { ThirdPersonCamera } from '@/engine/ThirdPersonCamera';
import { Skydome } from '@/engine/world/Skydome';
import {
  PENTHOUSE_CELL_SIZE,
  PENTHOUSE_GRID_DEPTH,
  PENTHOUSE_GRID_WIDTH,
  PENTHOUSE_INTERNAL_WALLS,
  findFurnitureAtGridCell,
  getRotatedFootprint,
  gridToWorldCenter,
  validateFurniturePlacement,
  worldToGridOrigin,
} from '@/simulation/buildingGrid';
import { getSunElevation } from '@/simulation/clock';
import { getGraphicsPreset, type GraphicsQuality } from '@/simulation/graphicsSettings';
import { useGameStore } from '@/store/useGameStore';
import type { CharacterAppearance, PlacedFurniture } from '@/types/game';

interface SpawnedFurnitureRecord {
  data: PlacedFurniture;
  object: THREE.Object3D;
  body: RAPIER.RigidBody | null;
}

const WALL_HEIGHT = 3.5;
const WALL_THICKNESS = 0.22;
const HALF_W = (PENTHOUSE_GRID_WIDTH * PENTHOUSE_CELL_SIZE) / 2; // 10
const HALF_D = (PENTHOUSE_GRID_DEPTH * PENTHOUSE_CELL_SIZE) / 2; // 8

/**
 * Phase 2 Luxury Penthouse Scene:
 * - Floor-to-ceiling panoramic glass windows overlooking an instanced city skyline & coastal bay
 * - Live day/night lighting visible through the glass + warm interior accent lights at night
 * - Live Mode: Rapier KinematicCharacterController + ThirdPersonCamera with raycast anti-clipping
 * - Build / Decoration Mode (The Sims style): grid snap, ghost valid/invalid preview (green/red),
 *   collision checks, place, move, rotate, recolor/rematerial and sell with full IndexedDB persistence
 */
export class PenthouseScene implements SceneController {
  public readonly id = 'penthouse' as const;
  public readonly scene = new THREE.Scene();
  public readonly camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.1, 520);

  private physics: PhysicsWorld | null = null;
  private assets: AssetManager | null = null;
  private playerRig: CharacterRig | null = null;
  private guestRig: CharacterRig | null = null;
  private guestNpcId: string | null = null;
  private readonly guestPos = new THREE.Vector3(1.5, 0, 0.2);
  private charController: CharacterController | null = null;
  private thirdPersonCam: ThirdPersonCamera | null = null;

  private sunLight: THREE.DirectionalLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;
  private skydome: Skydome | null = null;
  private readonly interiorLights: THREE.PointLight[] = [];

  private readonly ceilingGroup = new THREE.Group();
  private readonly buildGridGroup = new THREE.Group();
  private readonly furnitureGroup = new THREE.Group();
  private readonly staticBodies: RAPIER.RigidBody[] = [];
  private readonly spawnedFurniture = new Map<string, SpawnedFurnitureRecord>();

  // Build Mode camera & raycast state (60 FPS engine-only)
  private readonly buildCamTarget = new THREE.Vector3(0, 0, 0);
  private buildCamYaw = 0.55;
  private buildCamPitch = 0.88;
  private buildCamDistance = 17.5;

  private readonly raycaster = new THREE.Raycaster();
  private readonly floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly pointerHitPoint = new THREE.Vector3();

  // Ghost preview & selection highlight (engine-only)
  private ghostGroup: THREE.Group | null = null;
  private ghostCatalogId: string | null = null;
  private ghostGridX = 5;
  private ghostGridZ = 6;
  private ghostValid = false;
  private readonly ghostValidMat = new THREE.MeshBasicMaterial({
    color: '#22c55e',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  private readonly ghostInvalidMat = new THREE.MeshBasicMaterial({
    color: '#ef4444',
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  private readonly selectionOutline: THREE.Mesh;

  // Sky & sun color interpolation scratch objects
  private readonly skyColor = new THREE.Color('#60a5fa');
  private readonly nightSky = new THREE.Color('#091024');
  private readonly dawnSky = new THREE.Color('#fb923c');
  private readonly daySky = new THREE.Color('#60a5fa');
  private readonly sunTintScratch = new THREE.Color('#fb923c');

  private furnitureSyncInFlight = false;
  private pendingFurnitureList: PlacedFurniture[] | null = null;
  private interactionCheckAccumulator = 0;

  constructor() {
    this.selectionOutline = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.selectionOutline.rotation.x = -Math.PI / 2;
    this.selectionOutline.position.y = 0.03;
    this.selectionOutline.visible = false;
  }

  async init(ctx: SceneContext): Promise<void> {
    this.physics = ctx.physics;
    this.assets = ctx.assets;
    registerFurnitureProcedurals(ctx.assets);

    this.scene.background = this.skyColor.clone();
    this.scene.fog = new THREE.FogExp2('#60a5fa', 0.0032);

    // Sun positioned on -Z hemisphere so sunset glows through the panoramic balcony windows
    this.skydome = new Skydome(420, -1);
    this.onGraphicsQualityChanged(useGameStore.getState().graphicsQuality);
    this.scene.add(this.skydome.mesh);

    this.setupLighting();
    this.buildPenthouseStructure(ctx.physics);
    this.buildBuildGridOverlay();
    this.buildPanoramicCitySkyline();

    this.scene.add(this.furnitureGroup);
    this.scene.add(this.selectionOutline);

    // Reusable Rapier KinematicCharacterController + ThirdPersonCamera with raycast
    this.charController = new CharacterController(ctx.physics, { x: -2.0, y: 0.05, z: 1.5 });
    this.thirdPersonCam = new ThirdPersonCamera(this.camera, ctx.physics, {
      minDistance: 1.2,
      maxDistance: 6.2,
      defaultDistance: 4.2,
      pivotHeight: 1.48,
    });
    this.thirdPersonCam.setAngles(0, 0.28);

    const store = useGameStore.getState();
    this.playerRig = new CharacterRig(store.appearance);
    this.playerRig.root.position.copy(this.charController.getFeetPosition());
    this.scene.add(this.playerRig.root);
    await this.playerRig.tryAttachGlb(ctx.assets, store.appearance.gender);

    await this.syncFurniture(store.penthouseFurniture);
    this.syncPenthouseGuest(store.penthouseGuestNpcId);
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#334155', 0.85);
    this.scene.add(hemi);
    this.hemiLight = hemi;

    const sun = new THREE.DirectionalLight('#fff7ed', 2.2);
    sun.position.set(25, 32, -26);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 110;
    const extent = 18;
    sun.shadow.camera.left = -extent;
    sun.shadow.camera.right = extent;
    sun.shadow.camera.top = extent;
    sun.shadow.camera.bottom = -extent;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);
    this.sunLight = sun;

    // Warm interior luxury lighting that glows brighter during sunset & night
    const lightPositions: Array<[number, number, number]> = [
      [-4, 3.1, 0], // Living room
      [-4, 3.1, 5.5], // Kitchen
      [6, 3.1, 0], // Bedroom
      [6, 3.1, 5.5], // Bathroom
      [0, 2.8, -6], // Balcony warm soffit
    ];
    for (const [lx, ly, lz] of lightPositions) {
      const pt = new THREE.PointLight('#fde68a', 0.5, 16, 1.5);
      pt.position.set(lx, ly, lz);
      this.scene.add(pt);
      this.interiorLights.push(pt);
    }
  }

  private buildPenthouseStructure(physics: PhysicsWorld): void {
    // Structural floor slab collider (matches full 20x16m footprint)
    const floorBody = physics.createStaticBox(
      { x: HALF_W, y: 0.5, z: HALF_D },
      { x: 0, y: -0.5, z: 0 },
    );
    this.staticBodies.push(floorBody.body);

    // Distinct stylized floor zones for each room
    const addFloorZone = (
      xStart: number,
      zStart: number,
      w: number,
      d: number,
      color: string,
      roughness: number,
    ) => {
      const center = gridToWorldCenter(xStart, zStart, w, d);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.4, d),
        new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.06 }),
      );
      mesh.position.set(center.x, -0.2, center.z);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };

    // Balcony wood deck (Z: 0..3)
    addFloorZone(0, 0, 20, 4, '#92633e', 0.72);
    // Living Room light porcelain (X: 0..11, Z: 4..11)
    addFloorZone(0, 4, 12, 8, '#e2e8f0', 0.34);
    // Gourmet Kitchen dark stone (X: 0..11, Z: 12..15)
    addFloorZone(0, 12, 12, 4, '#cbd5e1', 0.28);
    // Master Suite warm oak (X: 12..19, Z: 4..11)
    addFloorZone(12, 4, 8, 8, '#b88b5a', 0.52);
    // Spa Bathroom marble (X: 12..19, Z: 12..15)
    addFloorZone(12, 12, 8, 4, '#f1f5f9', 0.22);

    // Materials
    const solidWallMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.78 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.35,
      metalness: 0.65,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.22,
      roughness: 0.06,
      metalness: 0.1,
    });

    const addWallWithCollider = (
      cx: number,
      cy: number,
      cz: number,
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      castShadow: boolean = true,
    ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(cx, cy, cz);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      const { body } = physics.createStaticBox(
        { x: w / 2, y: h / 2, z: d / 2 },
        { x: cx, y: cy, z: cz },
      );
      this.staticBodies.push(body);
    };

    // --- PERIMETER WALLS & FLOOR-TO-CEILING PANORAMIC WINDOWS ---
    // Balcony front & side glass railings (Z = -HALF_D, and sides from Z: -HALF_D to -HALF_D + 4)
    const railH = 1.15;
    addWallWithCollider(0, railH / 2, -HALF_D, PENTHOUSE_GRID_WIDTH, railH, 0.12, glassMat, false);
    addWallWithCollider(-HALF_W, railH / 2, -HALF_D + 2, 0.12, railH, 4, glassMat, false);
    addWallWithCollider(HALF_W, railH / 2, -HALF_D + 2, 0.12, railH, 4, glassMat, false);

    // Floor-to-ceiling panoramic glass on West wall (Living room side: Z = -4 to +4)
    addWallWithCollider(-HALF_W, WALL_HEIGHT / 2, 0, 0.14, WALL_HEIGHT, 8, glassMat, false);
    // Solid wall for Kitchen West corner (Z = +4 to +8)
    addWallWithCollider(-HALF_W, WALL_HEIGHT / 2, 6, WALL_THICKNESS, WALL_HEIGHT, 4, solidWallMat);

    // Floor-to-ceiling panoramic glass on East wall (Bedroom side: Z = -4 to +4)
    addWallWithCollider(HALF_W, WALL_HEIGHT / 2, 0, 0.14, WALL_HEIGHT, 8, glassMat, false);
    // Solid wall for Bathroom East corner (Z = +4 to +8)
    addWallWithCollider(HALF_W, WALL_HEIGHT / 2, 6, WALL_THICKNESS, WALL_HEIGHT, 4, solidWallMat);

    // Back South wall (Kitchen + Bathroom rear, with central accent paneling)
    addWallWithCollider(0, WALL_HEIGHT / 2, HALF_D, PENTHOUSE_GRID_WIDTH, WALL_HEIGHT, WALL_THICKNESS, solidWallMat);

    // Window mullions / architectural frames on floor-to-ceiling glass for semi-realistic detail
    for (let z = -4; z <= 4; z += 2) {
      for (const sideX of [-HALF_W, HALF_W]) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.16, WALL_HEIGHT, 0.08), trimMat);
        mullion.position.set(sideX, WALL_HEIGHT / 2, z);
        this.scene.add(mullion);
      }
    }

    // --- INTERNAL PARTITION WALLS (Synced 1:1 with PENTHOUSE_INTERNAL_WALLS) ---
    for (const seg of PENTHOUSE_INTERNAL_WALLS) {
      const length = seg.end - seg.start;
      const mat = seg.isGlass ? glassMat : solidWallMat;
      const thickness = seg.isGlass ? 0.12 : WALL_THICKNESS;

      if (seg.orientation === 'horizontal') {
        const cx = -HALF_W + (seg.start + length / 2);
        const cz = -HALF_D + seg.line;
        addWallWithCollider(cx, WALL_HEIGHT / 2, cz, length, WALL_HEIGHT, thickness, mat, !seg.isGlass);
        if (seg.isGlass) {
          // Top frame bar for floor-to-ceiling sliding glass wall
          const topBar = new THREE.Mesh(new THREE.BoxGeometry(length, 0.12, 0.16), trimMat);
          topBar.position.set(cx, WALL_HEIGHT - 0.06, cz);
          this.scene.add(topBar);
        }
      } else {
        const cx = -HALF_W + seg.line;
        const cz = -HALF_D + (seg.start + length / 2);
        addWallWithCollider(cx, WALL_HEIGHT / 2, cz, thickness, WALL_HEIGHT, length, mat, !seg.isGlass);
      }
    }

    // Sliding glass header bar over Balcony opening (X: 6..11 at Z = 4)
    const headerBar = new THREE.Mesh(new THREE.BoxGeometry(5, 0.25, 0.18), trimMat);
    headerBar.position.set(-HALF_W + 8.5, WALL_HEIGHT - 0.125, -HALF_D + 4);
    this.scene.add(headerBar);

    // Ceiling slab (hidden automatically during Build Mode so top-down view is crystal clear)
    const ceilingMesh = new THREE.Mesh(
      new THREE.BoxGeometry(PENTHOUSE_GRID_WIDTH + 0.4, 0.24, 12.4),
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.85 }),
    );
    ceilingMesh.position.set(0, WALL_HEIGHT + 0.12, 2);
    this.ceilingGroup.add(ceilingMesh);

    // Ceiling collider so third-person camera raycast respects roof height
    const ceilingBody = physics.createStaticBox(
      { x: HALF_W, y: 0.12, z: 6 },
      { x: 0, y: WALL_HEIGHT + 0.12, z: 2 },
    );
    this.staticBodies.push(ceilingBody.body);
    this.scene.add(this.ceilingGroup);
  }

  private buildBuildGridOverlay(): void {
    const lineMat = new THREE.LineBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.28,
    });
    const points: THREE.Vector3[] = [];
    for (let x = 0; x <= PENTHOUSE_GRID_WIDTH; x++) {
      const wx = -HALF_W + x * PENTHOUSE_CELL_SIZE;
      points.push(new THREE.Vector3(wx, 0.02, -HALF_D));
      points.push(new THREE.Vector3(wx, 0.02, HALF_D));
    }
    for (let z = 0; z <= PENTHOUSE_GRID_DEPTH; z++) {
      const wz = -HALF_D + z * PENTHOUSE_CELL_SIZE;
      points.push(new THREE.Vector3(-HALF_W, 0.02, wz));
      points.push(new THREE.Vector3(HALF_W, 0.02, wz));
    }

    const gridGeo = new THREE.BufferGeometry().setFromPoints(points);
    const gridLines = new THREE.LineSegments(gridGeo, lineMat);
    this.buildGridGroup.add(gridLines);
    this.buildGridGroup.visible = false;
    this.scene.add(this.buildGridGroup);
  }

  /**
   * Stylized panoramic city skyline visible through the floor-to-ceiling windows:
   * 160 skyscrapers rendered in a single InstancedMesh draw call + ocean bay below.
   */
  private buildPanoramicCitySkyline(): void {
    // Coastal bay plane far below the penthouse tower
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(900, 900),
      new THREE.MeshStandardMaterial({
        color: '#0c4a6e',
        roughness: 0.2,
        metalness: 0.35,
      }),
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -48;
    this.scene.add(ocean);

    const count = 160;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.45,
      metalness: 0.28,
    });

    const instanced = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = ['#334155', '#475569', '#64748b', '#1e293b', '#3b526b', '#52657c'];

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 7) * 0.04;
      const radius = 48 + ((i * 37) % 180);
      const width = 9 + ((i * 11) % 16);
      const depth = 9 + ((i * 13) % 16);
      const height = 22 + ((i * 23) % 86);

      dummy.position.set(
        Math.cos(angle) * radius,
        height / 2 - 48,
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

  /**
   * Incrementally synchronizes PlacedFurniture state from Zustand with 3D meshes & Rapier colliders.
   */
  private async syncFurniture(nextList: PlacedFurniture[]): Promise<void> {
    if (!this.assets || !this.physics) return;
    if (this.furnitureSyncInFlight) {
      this.pendingFurnitureList = nextList;
      return;
    }

    this.furnitureSyncInFlight = true;
    try {
      const nextIds = new Set(nextList.map((f) => f.instanceId));

      // Remove deleted items
      for (const [id, rec] of this.spawnedFurniture.entries()) {
        if (!nextIds.has(id)) {
          this.furnitureGroup.remove(rec.object);
          if (rec.body) {
            this.physics.removeBody(rec.body);
          }
          this.spawnedFurniture.delete(id);
        }
      }

      // Add or update items
      for (const itemData of nextList) {
        const catalog = getFurnitureItem(itemData.catalogId);
        if (!catalog) continue;

        const footprint = getRotatedFootprint(
          catalog.widthCells,
          catalog.depthCells,
          itemData.rotationQuarterTurns,
        );
        const center = gridToWorldCenter(
          itemData.gridX,
          itemData.gridZ,
          footprint.width,
          footprint.depth,
        );
        const rotY = -itemData.rotationQuarterTurns * (Math.PI / 2);

        const existing = this.spawnedFurniture.get(itemData.instanceId);
        if (existing) {
          const movedOrRotated =
            existing.data.gridX !== itemData.gridX ||
            existing.data.gridZ !== itemData.gridZ ||
            existing.data.rotationQuarterTurns !== itemData.rotationQuarterTurns;

          existing.object.position.set(center.x, 0, center.z);
          existing.object.rotation.y = rotY;
          applyFurnitureStyle(existing.object, itemData.primaryColor, itemData.materialVariant);

          if (movedOrRotated && !catalog.isRug) {
            if (existing.body) {
              this.physics.removeBody(existing.body);
            }
            const colliderBox = this.physics.createStaticBox(
              {
                x: Math.max(0.2, (footprint.width * PENTHOUSE_CELL_SIZE) / 2 - 0.08),
                y: Math.max(0.2, catalog.heightMeters / 2),
                z: Math.max(0.2, (footprint.depth * PENTHOUSE_CELL_SIZE) / 2 - 0.08),
              },
              {
                x: center.x,
                y: catalog.heightMeters / 2,
                z: center.z,
              },
            );
            existing.body = colliderBox.body;
          }
          existing.data = itemData;
        } else {
          const loaded = await this.assets.load(catalog.assetId);
          loaded.object.position.set(center.x, 0, center.z);
          loaded.object.rotation.y = rotY;
          applyFurnitureStyle(loaded.object, itemData.primaryColor, itemData.materialVariant);
          this.furnitureGroup.add(loaded.object);

          let body: RAPIER.RigidBody | null = null;
          if (!catalog.isRug) {
            body = this.physics.createStaticBox(
              {
                x: Math.max(0.2, (footprint.width * PENTHOUSE_CELL_SIZE) / 2 - 0.08),
                y: Math.max(0.2, catalog.heightMeters / 2),
                z: Math.max(0.2, (footprint.depth * PENTHOUSE_CELL_SIZE) / 2 - 0.08),
              },
              {
                x: center.x,
                y: catalog.heightMeters / 2,
                z: center.z,
              },
            ).body;
          }

          this.spawnedFurniture.set(itemData.instanceId, {
            data: itemData,
            object: loaded.object,
            body,
          });
        }
      }
    } finally {
      this.furnitureSyncInFlight = false;
      if (this.pendingFurnitureList) {
        const queued = this.pendingFurnitureList;
        this.pendingFurnitureList = null;
        void this.syncFurniture(queued);
      }
    }
  }

  private async ensureGhostForCatalog(catalogId: string | null): Promise<void> {
    if (catalogId === this.ghostCatalogId) return;
    this.ghostCatalogId = catalogId;

    if (this.ghostGroup) {
      this.scene.remove(this.ghostGroup);
      this.ghostGroup = null;
    }

    if (!catalogId || !this.assets) return;
    const item = getFurnitureItem(catalogId);
    if (!item) return;

    const loaded = await this.assets.load(item.assetId);
    // Ensure catalogId did not change while awaiting
    if (this.ghostCatalogId !== catalogId) return;

    const wrapper = new THREE.Group();
    loaded.object.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.material = this.ghostValidMat;
      }
    });
    wrapper.add(loaded.object);

    // Base footprint indicator plane
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(item.widthCells - 0.06, item.depthCells - 0.06),
      this.ghostValidMat,
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.04;
    wrapper.add(pad);

    this.ghostGroup = wrapper;
    this.scene.add(wrapper);
  }

  private setGhostVisualValidity(valid: boolean): void {
    if (!this.ghostGroup) return;
    const mat = valid ? this.ghostValidMat : this.ghostInvalidMat;
    this.ghostGroup.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.material = mat;
      }
    });
  }

  onGraphicsQualityChanged(quality: GraphicsQuality): void {
    const preset = getGraphicsPreset(quality);
    this.skydome?.setVisible(preset.skydomeEnabled);
    this.skydome?.setCloudsEnabled(preset.skydomeClouds);
  }

  handleAction(action: string, payload?: unknown): void {
    if (action === 'set_appearance' && payload && this.playerRig) {
      this.playerRig.applyAppearance(payload as CharacterAppearance);
    } else if (action === 'sync_furniture' && Array.isArray(payload)) {
      void this.syncFurniture(payload as PlacedFurniture[]);
    }
  }

  fixedUpdate(fixedDt: number, input: Readonly<InputState>): void {
    const store = useGameStore.getState();

    if (input.buildModePressed) {
      store.toggleBuildMode();
      return;
    }

    if (store.buildModeActive || store.activeDialogueNpcId || store.contactsModalOpen || store.inventoryModalOpen) {
      return;
    }

    // Live Mode: Rapier KinematicCharacterController physics step
    if (this.charController && this.thirdPersonCam) {
      this.charController.fixedUpdate(fixedDt, input, this.thirdPersonCam.getYaw());

      // Keep player safely inside penthouse even if jump/unstuck occurs
      const feet = this.charController.getFeetPosition();
      if (feet.y < -3) {
        this.charController.teleport(-2, 0.2, 1.5);
      }
    }
  }

  update(dt: number, input: Readonly<InputState>, minuteOfDay: number): void {
    const store = useGameStore.getState();
    const isBuildMode = store.buildModeActive;

    this.ceilingGroup.visible = !isBuildMode;
    this.buildGridGroup.visible = isBuildMode;

    if (isBuildMode) {
      this.updateBuildMode(dt, input);
    } else {
      this.updateLiveMode(dt, input);
    }

    this.syncPenthouseGuest(store.penthouseGuestNpcId);
    if (this.guestRig) {
      const feet = this.charController?.getFeetPosition();
      if (feet) {
        const yaw = Math.atan2(feet.x - this.guestPos.x, feet.z - this.guestPos.z);
        this.guestRig.root.rotation.y = yaw;
      }
      this.guestRig.updateAnimation(dt, 0, true);
    }

    this.updateDayNightLighting(minuteOfDay, dt);
  }

  private updateLiveMode(dt: number, input: Readonly<InputState>): void {
    if (this.ghostGroup) {
      this.ghostGroup.visible = false;
    }
    this.selectionOutline.visible = false;

    if (this.charController && this.playerRig && this.thirdPersonCam) {
      const feetPos = this.charController.getFeetPosition();
      this.playerRig.root.position.copy(feetPos);
      this.playerRig.root.rotation.y = this.charController.getYaw();
      this.playerRig.updateAnimation(
        dt,
        this.charController.getSpeedNormalized(),
        this.charController.isGrounded(),
      );
      this.playerRig.updateContactShadow(feetPos.y);

      this.thirdPersonCam.update(dt, input, feetPos, this.charController.getCollider());

      // Check nearby interactive furniture at low frequency (5Hz)
      this.interactionCheckAccumulator += dt;
      if (this.interactionCheckAccumulator >= 0.2) {
        this.interactionCheckAccumulator = 0;
        this.updateNearbyInteraction(feetPos);
      }

      if (input.interactPressed && !useGameStore.getState().activeDialogueNpcId) {
        const prompt = useGameStore.getState().nearbyInteraction;
        if (prompt) {
          if (prompt.instanceId.startsWith('npc:')) {
            useGameStore.getState().openNpcDialogue(prompt.instanceId.slice(4));
          } else {
            useGameStore.getState().interactWithFurniture(prompt.instanceId);
          }
        }
      }
    }
  }

  private updateNearbyInteraction(playerFeet: THREE.Vector3): void {
    // Prioritize visiting guest NPC when standing close
    if (this.guestNpcId && this.guestRig) {
      const guest = getNPCById(this.guestNpcId);
      const guestDist = Math.hypot(this.guestPos.x - playerFeet.x, this.guestPos.z - playerFeet.z);
      if (guest && guestDist < 2.8) {
        useGameStore.getState().setNearbyInteraction({
          instanceId: `npc:${guest.id}`,
          itemName: `${guest.profession} · Visita`,
          label: `Conversar com ${guest.name}`,
        });
        return;
      }
    }

    let closestId: string | null = null;
    let closestDist = 2.15;
    let closestLabel = '';
    let closestName = '';

    for (const [id, rec] of this.spawnedFurniture.entries()) {
      const item = getFurnitureItem(rec.data.catalogId);
      if (!item?.interaction) continue;
      const dx = rec.object.position.x - playerFeet.x;
      const dz = rec.object.position.z - playerFeet.z;
      const dist = Math.hypot(dx, dz);
      if (dist < closestDist) {
        closestDist = dist;
        closestId = id;
        closestLabel = item.interaction.label;
        closestName = item.name;
      }
    }

    useGameStore
      .getState()
      .setNearbyInteraction(
        closestId ? { instanceId: closestId, itemName: closestName, label: closestLabel } : null,
      );
  }

  private updateBuildMode(dt: number, input: Readonly<InputState>): void {
    const store = useGameStore.getState();

    // Keep player avatar idling gently while decorating
    this.playerRig?.updateAnimation(dt, 0);

    // Keyboard shortcuts inside Build Mode
    if (input.rotatePressed) {
      store.rotatePlacement();
    }
    if (input.cancelPressed) {
      store.cancelBuildTool();
    }

    // Strategic isometric-style camera controls (drag to orbit, wheel to zoom, WASD to pan)
    this.buildCamYaw -= input.lookX * 0.006;
    this.buildCamPitch = THREE.MathUtils.clamp(
      this.buildCamPitch + input.lookY * 0.005,
      0.42,
      1.32,
    );
    this.buildCamDistance = THREE.MathUtils.clamp(
      this.buildCamDistance + input.zoomDelta * 1.1,
      7.5,
      28,
    );

    if (Math.abs(input.moveX) > 0.01 || Math.abs(input.moveZ) > 0.01) {
      const panSpeed = 12 * dt;
      const forwardX = -Math.sin(this.buildCamYaw);
      const forwardZ = -Math.cos(this.buildCamYaw);
      const rightX = Math.cos(this.buildCamYaw);
      const rightZ = -Math.sin(this.buildCamYaw);
      this.buildCamTarget.x = THREE.MathUtils.clamp(
        this.buildCamTarget.x + (rightX * input.moveX + forwardX * -input.moveZ) * panSpeed,
        -HALF_W,
        HALF_W,
      );
      this.buildCamTarget.z = THREE.MathUtils.clamp(
        this.buildCamTarget.z + (rightZ * input.moveX + forwardZ * -input.moveZ) * panSpeed,
        -HALF_D,
        HALF_D,
      );
    }

    const horiz = Math.cos(this.buildCamPitch) * this.buildCamDistance;
    this.camera.position.set(
      this.buildCamTarget.x + Math.sin(this.buildCamYaw) * horiz,
      Math.sin(this.buildCamPitch) * this.buildCamDistance,
      this.buildCamTarget.z + Math.cos(this.buildCamYaw) * horiz,
    );
    this.camera.lookAt(this.buildCamTarget);

    // Raycast mouse cursor onto floor plane y = 0
    this.raycaster.setFromCamera(
      new THREE.Vector2(input.pointerNdcX, input.pointerNdcY),
      this.camera,
    );
    const hasHit = this.raycaster.ray.intersectPlane(this.floorPlane, this.pointerHitPoint) !== null;

    // Determine active ghost catalogId (either placing new item OR moving existing selected item)
    let activeGhostCatalogId: string | null = null;
    let ignoreInstanceId: string | undefined;

    if (store.buildTool === 'place' && store.selectedCatalogId) {
      activeGhostCatalogId = store.selectedCatalogId;
    } else if (store.buildTool === 'move' && store.selectedInstanceId) {
      const moving = store.penthouseFurniture.find((f) => f.instanceId === store.selectedInstanceId);
      if (moving) {
        activeGhostCatalogId = moving.catalogId;
        ignoreInstanceId = moving.instanceId;
      }
    }

    if (activeGhostCatalogId) {
      void this.ensureGhostForCatalog(activeGhostCatalogId);
      const item = getFurnitureItem(activeGhostCatalogId);
      if (item && this.ghostGroup && hasHit) {
        const footprint = getRotatedFootprint(
          item.widthCells,
          item.depthCells,
          store.placementRotation,
        );
        const snapped = worldToGridOrigin(
          this.pointerHitPoint.x,
          this.pointerHitPoint.z,
          footprint.width,
          footprint.depth,
        );
        this.ghostGridX = snapped.gridX;
        this.ghostGridZ = snapped.gridZ;

        const check = validateFurniturePlacement(
          {
            catalogId: item.id,
            gridX: snapped.gridX,
            gridZ: snapped.gridZ,
            rotationQuarterTurns: store.placementRotation,
            ignoreInstanceId,
          },
          store.penthouseFurniture,
        );
        this.ghostValid = check.valid;

        const center = gridToWorldCenter(
          snapped.gridX,
          snapped.gridZ,
          footprint.width,
          footprint.depth,
        );
        this.ghostGroup.visible = true;
        this.ghostGroup.position.set(center.x, 0.02, center.z);
        this.ghostGroup.rotation.y = -store.placementRotation * (Math.PI / 2);
        this.setGhostVisualValidity(this.ghostValid);

        if (input.primaryClickPressed) {
          if (store.buildTool === 'place') {
            store.placeNewFurnitureAt(this.ghostGridX, this.ghostGridZ);
          } else if (store.buildTool === 'move' && ignoreInstanceId) {
            store.moveFurnitureTo(
              ignoreInstanceId,
              this.ghostGridX,
              this.ghostGridZ,
              store.placementRotation,
            );
          }
        }
      }
    } else {
      if (this.ghostGroup) {
        this.ghostGroup.visible = false;
      }

      // Selection click on existing placed furniture
      if (input.primaryClickPressed && hasHit) {
        const cellX = Math.floor(this.pointerHitPoint.x + HALF_W);
        const cellZ = Math.floor(this.pointerHitPoint.z + HALF_D);
        const clicked = findFurnitureAtGridCell(cellX, cellZ, store.penthouseFurniture);
        store.selectPlacedFurniture(clicked?.instanceId ?? null);
      }
    }

    // Highlight currently selected furniture on floor
    if (store.selectedInstanceId) {
      const selected = store.penthouseFurniture.find((f) => f.instanceId === store.selectedInstanceId);
      const item = selected ? getFurnitureItem(selected.catalogId) : undefined;
      if (selected && item) {
        const fp = getRotatedFootprint(
          item.widthCells,
          item.depthCells,
          selected.rotationQuarterTurns,
        );
        const center = gridToWorldCenter(selected.gridX, selected.gridZ, fp.width, fp.depth);
        this.selectionOutline.visible = true;
        this.selectionOutline.position.set(center.x, 0.035, center.z);
        this.selectionOutline.scale.set(fp.width, fp.depth, 1);
      } else {
        this.selectionOutline.visible = false;
      }
    } else {
      this.selectionOutline.visible = false;
    }
  }

  private updateDayNightLighting(minuteOfDay: number, dt: number): void {
    const weather = useGameStore.getState().weather;
    const elevation = getSunElevation(minuteOfDay);
    const dayFactor = THREE.MathUtils.clamp((elevation + 0.15) / 0.85, 0, 1);
    const naturalSunset = THREE.MathUtils.clamp(1 - Math.abs(elevation - 0.08) * 3.4, 0, 1);
    const sunsetFactor = weather === 'sunset' ? Math.max(0.75, naturalSunset) : naturalSunset;

    this.skyColor.copy(this.nightSky).lerp(this.daySky, dayFactor);
    this.skyColor.lerp(this.dawnSky, sunsetFactor * 0.6);

    if (this.skydome) {
      const palette = this.skydome.update(minuteOfDay, weather, this.camera.position, dt);
      this.skyColor.set(palette.horizonHex);
    }

    this.scene.background = this.skyColor;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.skyColor);
    }

    if (this.sunLight) {
      const sunAngle = (minuteOfDay / (24 * 60)) * Math.PI * 2 - Math.PI / 2;
      this.sunLight.position.set(
        Math.cos(sunAngle) * 45,
        Math.max(5, Math.sin(sunAngle) * 45),
        -28,
      );
      this.sunLight.intensity = 0.2 + dayFactor * 2.25;
      this.sunLight.color.set('#fff7ed').lerp(this.sunTintScratch, sunsetFactor * 0.75);
    }

    if (this.hemiLight) {
      this.hemiLight.intensity = 0.3 + dayFactor * 0.65;
    }

    // Warm interior lights brighten up automatically at dusk/night
    const interiorIntensity = 0.35 + (1 - dayFactor) * 1.45;
    for (const light of this.interiorLights) {
      light.intensity = interiorIntensity;
    }
  }

  private syncPenthouseGuest(nextGuestId: string | null): void {
    if (nextGuestId === this.guestNpcId) return;
    if (this.guestRig) {
      this.scene.remove(this.guestRig.root);
      this.guestRig.dispose();
      this.guestRig = null;
    }
    this.guestNpcId = nextGuestId;
    if (!nextGuestId) return;

    const npc = getNPCById(nextGuestId);
    if (!npc) return;
    const rig = new CharacterRig(npc.appearance);
    rig.root.position.copy(this.guestPos);
    this.scene.add(rig.root);
    this.guestRig = rig;
    if (this.assets) {
      void rig.tryAttachGlb(this.assets, npc.appearance.gender);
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
    if (this.guestRig) {
      this.scene.remove(this.guestRig.root);
      this.guestRig.dispose();
      this.guestRig = null;
    }
    this.guestNpcId = null;
    this.charController?.dispose();
    this.charController = null;
    this.skydome?.dispose();
    this.skydome = null;

    if (this.physics) {
      for (const rec of this.spawnedFurniture.values()) {
        if (rec.body) this.physics.removeBody(rec.body);
      }
      for (const body of this.staticBodies) {
        this.physics.removeBody(body);
      }
    }
    this.spawnedFurniture.clear();
    this.staticBodies.length = 0;

    this.ghostValidMat.dispose();
    this.ghostInvalidMat.dispose();
    this.selectionOutline.geometry.dispose();
    (this.selectionOutline.material as THREE.Material).dispose();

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
