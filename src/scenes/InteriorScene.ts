import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { LocationId } from '@/data/locations';
import { ALL_NPCS } from '@/data/npcs';
import { getVenueConfig } from '@/data/shops';
import { CharacterRig } from '@/engine/avatar/CharacterRig';
import { CharacterController } from '@/engine/CharacterController';
import type { InputState } from '@/engine/InputManager';
import type { PhysicsWorld } from '@/engine/PhysicsWorld';
import type { SceneContext, SceneController } from '@/engine/SceneController';
import { ThirdPersonCamera } from '@/engine/ThirdPersonCamera';
import { getNPCsAtLocation } from '@/simulation/npcScheduler';
import { useGameStore } from '@/store/useGameStore';
import type { CharacterAppearance } from '@/types/game';
import type { NPCDefinition } from '@/types/npc';

const ROOM_HALF_W = 8;
const ROOM_HALF_D = 7;
const ROOM_HEIGHT = 4.0;

/**
 * Phase 3B Stylized 3D Venue Interior Scene:
 * - Builds themed 3D interior spaces for Cafe, Restaurant, Shopping Mall, Gym, Club, Park & Boardwalk
 * - Reuses Rapier KinematicCharacterController, ThirdPersonCamera (raycast) and customized CharacterRig
 * - Counter beacon opens the Venue Modal (services, jobs, shops); Exit beacon returns to the City street
 */
export class InteriorScene implements SceneController {
  public readonly id = 'interior' as const;
  public readonly scene = new THREE.Scene();
  public readonly camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.1, 120);

  private readonly locationId: LocationId;
  private physics: PhysicsWorld | null = null;
  private playerRig: CharacterRig | null = null;
  private charController: CharacterController | null = null;
  private thirdPersonCam: ThirdPersonCamera | null = null;

  private readonly staticBodies: RAPIER.RigidBody[] = [];
  private readonly animatedLights: THREE.PointLight[] = [];
  private readonly indoorNpcs: Array<{ def: NPCDefinition; rig: CharacterRig; pos: THREE.Vector3 }> = [];
  private counterRing: THREE.Mesh | null = null;
  private exitRing: THREE.Mesh | null = null;
  private clubFloorMat: THREE.MeshStandardMaterial | null = null;

  private readonly counterPos = new THREE.Vector3(0, 0, -3.6);
  private readonly exitPos = new THREE.Vector3(0, 0, 5.4);
  private animTime = 0;
  private promptAccumulator = 0;

  constructor(locationId: LocationId) {
    this.locationId = locationId;
  }

  async init(ctx: SceneContext): Promise<void> {
    this.physics = ctx.physics;
    const config = getVenueConfig(this.locationId);
    const isOutdoorVenue =
      this.locationId === 'central_park' || this.locationId === 'coastal_boardwalk';

    this.scene.background = new THREE.Color(
      isOutdoorVenue ? '#38bdf8' : this.locationId === 'neon_club' ? '#090714' : '#111827',
    );
    this.scene.fog = new THREE.Fog(
      this.scene.background.getHex(),
      14,
      isOutdoorVenue ? 85 : 35,
    );

    this.setupLighting(config?.accentLightHex ?? '#fde68a', isOutdoorVenue);
    this.buildRoomShell(ctx.physics, config?.floorColor ?? '#cbd5e1', config?.wallColor ?? '#f8fafc', isOutdoorVenue);
    this.buildThemedProps(ctx.physics, config?.themeColor ?? '#38bdf8');
    this.buildInteractionBeacons(config?.themeColor ?? '#38bdf8');

    this.charController = new CharacterController(ctx.physics, { x: 0, y: 0.05, z: 3.6 });
    this.thirdPersonCam = new ThirdPersonCamera(this.camera, ctx.physics, {
      minDistance: 1.4,
      maxDistance: 5.5,
      defaultDistance: 3.9,
      pivotHeight: 1.48,
    });
    this.thirdPersonCam.setAngles(0, 0.25);

    const store = useGameStore.getState();
    this.playerRig = new CharacterRig(store.appearance);
    this.playerRig.root.position.copy(this.charController.getFeetPosition());
    this.scene.add(this.playerRig.root);
    await this.playerRig.tryAttachGlb(ctx.assets, store.appearance.gender);

    if (config) {
      store.setCurrentDistrictLabel(`Interior · ${config.title}`);
    }

    // Spawn scheduled NPCs currently hanging out inside this venue (spaced cleanly in a semi-circle)
    const presentNpcs = getNPCsAtLocation(ALL_NPCS, this.locationId, store.clock.minuteOfDay).slice(
      0,
      6,
    );
    presentNpcs.forEach((npcDef, idx) => {
      const rig = new CharacterRig(npcDef.appearance);
      void rig.tryAttachGlb(ctx.assets, npcDef.appearance.gender);
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const pos = new THREE.Vector3(-2.8 + col * 2.8, 0, -1.5 + row * 2.6);
      rig.root.position.copy(pos);
      this.scene.add(rig.root);
      this.indoorNpcs.push({ def: npcDef, rig, pos });
    });
  }

  private setupLighting(accentHex: string, isOutdoor: boolean): void {
    const hemi = new THREE.HemisphereLight(
      isOutdoor ? '#e0f2fe' : '#f8fafc',
      '#1e293b',
      this.locationId === 'neon_club' ? 0.35 : 0.85,
    );
    this.scene.add(hemi);

    const mainLight = new THREE.DirectionalLight('#fff7ed', isOutdoor ? 1.9 : 1.0);
    mainLight.position.set(6, 10, 8);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(mainLight);

    const p1 = new THREE.PointLight(accentHex, this.locationId === 'neon_club' ? 2.4 : 1.5, 18);
    p1.position.set(-4, 3.2, -2);
    const p2 = new THREE.PointLight(
      this.locationId === 'neon_club' ? '#38bdf8' : accentHex,
      this.locationId === 'neon_club' ? 2.4 : 1.3,
      18,
    );
    p2.position.set(4, 3.2, -2);
    this.scene.add(p1, p2);
    this.animatedLights.push(p1, p2);
  }

  private buildRoomShell(
    physics: PhysicsWorld,
    floorColor: string,
    wallColor: string,
    isOutdoor: boolean,
  ): void {
    // Floor
    const floorMat = new THREE.MeshStandardMaterial({
      color: floorColor,
      roughness: this.locationId === 'solaria_mall' ? 0.22 : 0.68,
      metalness: this.locationId === 'neon_club' ? 0.3 : 0.08,
    });
    if (this.locationId === 'neon_club') {
      floorMat.emissive = new THREE.Color('#3b0764');
      floorMat.emissiveIntensity = 0.45;
      this.clubFloorMat = floorMat;
    }

    const floorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(ROOM_HALF_W * 2, 0.6, ROOM_HALF_D * 2),
      floorMat,
    );
    floorMesh.position.y = -0.3;
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);

    this.staticBodies.push(
      physics.createStaticBox({ x: ROOM_HALF_W, y: 0.3, z: ROOM_HALF_D }, { x: 0, y: -0.3, z: 0 })
        .body,
    );

    // Perimeter walls (low decorative railings for outdoor park/boardwalk, full walls for indoor venues)
    const wallH = isOutdoor ? 1.1 : ROOM_HEIGHT;
    const wallMat = isOutdoor
      ? new THREE.MeshStandardMaterial({ color: '#78512f', roughness: 0.8 })
      : new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.72 });

    const walls: Array<{ pos: [number, number, number]; size: [number, number, number] }> = [
      { pos: [0, wallH / 2, -ROOM_HALF_D], size: [ROOM_HALF_W * 2, wallH, 0.3] },
      { pos: [0, wallH / 2, ROOM_HALF_D], size: [ROOM_HALF_W * 2, wallH, 0.3] },
      { pos: [-ROOM_HALF_W, wallH / 2, 0], size: [0.3, wallH, ROOM_HALF_D * 2] },
      { pos: [ROOM_HALF_W, wallH / 2, 0], size: [0.3, wallH, ROOM_HALF_D * 2] },
    ];

    for (const w of walls) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...w.size), wallMat);
      mesh.position.set(...w.pos);
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      this.staticBodies.push(
        physics.createStaticBox(
          { x: w.size[0] / 2, y: w.size[1] / 2, z: w.size[2] / 2 },
          { x: w.pos[0], y: w.pos[1], z: w.pos[2] },
        ).body,
      );
    }

    if (!isOutdoor) {
      const ceiling = new THREE.Mesh(
        new THREE.BoxGeometry(ROOM_HALF_W * 2, 0.25, ROOM_HALF_D * 2),
        new THREE.MeshStandardMaterial({ color: this.locationId === 'neon_club' ? '#09090b' : '#f1f5f9', roughness: 0.8 }),
      );
      ceiling.position.y = ROOM_HEIGHT + 0.12;
      this.scene.add(ceiling);
      this.staticBodies.push(
        physics.createStaticBox(
          { x: ROOM_HALF_W, y: 0.15, z: ROOM_HALF_D },
          { x: 0, y: ROOM_HEIGHT + 0.15, z: 0 },
        ).body,
      );
    }
  }

  private buildThemedProps(physics: PhysicsWorld, themeColor: string): void {
    const addBoxProp = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: string,
      options?: { emissive?: string; emissiveIntensity?: number; solid?: boolean },
    ) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.45,
          metalness: 0.18,
          emissive: options?.emissive ? new THREE.Color(options.emissive) : new THREE.Color('#000000'),
          emissiveIntensity: options?.emissiveIntensity ?? 0,
        }),
      );
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      if (options?.solid) {
        this.staticBodies.push(
          physics.createStaticBox({ x: w / 2, y: h / 2, z: d / 2 }, { x, y, z }).body,
        );
      }
    };

    // Main service counter / DJ booth / kiosk at the back
    addBoxProp(0, 0.55, -5.2, 5.6, 1.1, 1.2, '#1e293b', { solid: true });
    addBoxProp(0, 2.6, -6.7, 4.8, 0.9, 0.18, themeColor, {
      emissive: themeColor,
      emissiveIntensity: 0.85,
    });

    if (this.locationId === 'cafe_solaria' || this.locationId === 'bistro_aurora') {
      // Cafe/Bistro tables along left & right sides
      for (const sx of [-4.6, 4.6]) {
        for (const sz of [-1.8, 1.6]) {
          addBoxProp(sx, 0.42, sz, 1.4, 0.84, 1.4, '#78512f', { solid: true });
          if (this.locationId === 'bistro_aurora') {
            addBoxProp(sx, 0.95, sz, 0.15, 0.25, 0.15, '#fef08a', {
              emissive: '#f59e0b',
              emissiveIntensity: 1.5,
            });
          }
        }
      }
    } else if (this.locationId === 'solaria_mall') {
      // Boutique display pedestals & neon glass showcases
      for (const [px, col] of [
        [-4.8, '#a855f7'],
        [4.8, '#38bdf8'],
      ] as const) {
        addBoxProp(px, 0.4, -1.5, 2.2, 0.8, 2.2, '#f8fafc', { solid: true });
        addBoxProp(px, 1.4, -1.5, 0.7, 1.2, 0.7, col, {
          emissive: col,
          emissiveIntensity: 0.35,
        });
        addBoxProp(px, 0.4, 2.0, 2.2, 0.8, 1.8, '#e2e8f0', { solid: true });
      }
    } else if (this.locationId === 'pulse_gym') {
      // Treadmills & weight benches
      for (const sx of [-5.2, -3.2, 3.2, 5.2]) {
        addBoxProp(sx, 0.25, -1.2, 1.1, 0.5, 2.1, '#334155', { solid: true });
        addBoxProp(sx, 1.0, -2.0, 1.0, 1.0, 0.18, '#f97316', {
          emissive: '#f97316',
          emissiveIntensity: 0.4,
        });
      }
    } else if (this.locationId === 'neon_club') {
      // Illuminated VIP booths + speaker towers
      addBoxProp(-5.8, 1.5, -5.2, 1.2, 3.0, 1.2, '#0f172a', { solid: true });
      addBoxProp(5.8, 1.5, -5.2, 1.2, 3.0, 1.2, '#0f172a', { solid: true });
      addBoxProp(-5.6, 0.45, 0.8, 1.8, 0.9, 4.2, '#3b0764', { solid: true });
      addBoxProp(5.6, 0.45, 0.8, 1.8, 0.9, 4.2, '#3b0764', { solid: true });
    } else {
      // Park / Boardwalk trees & benches
      for (const sx of [-5.4, 5.4]) {
        addBoxProp(sx, 0.35, 0, 1.8, 0.7, 0.8, '#92633e', { solid: true });
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.26, 2.4, 8),
          new THREE.MeshStandardMaterial({ color: '#78512f' }),
        );
        trunk.position.set(sx, 1.2, -3.5);
        const canopy = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.4, 1),
          new THREE.MeshStandardMaterial({ color: '#15803d' }),
        );
        canopy.position.set(sx, 3.0, -3.5);
        this.scene.add(trunk, canopy);
      }
    }
  }

  private buildInteractionBeacons(themeColor: string): void {
    const counterMat = new THREE.MeshStandardMaterial({
      color: themeColor,
      emissive: themeColor,
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.78,
    });
    const counterRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 28), counterMat);
    counterRing.rotation.x = Math.PI / 2;
    counterRing.position.set(this.counterPos.x, 0.12, this.counterPos.z);
    this.scene.add(counterRing);
    this.counterRing = counterRing;

    const exitMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 1.0,
      transparent: true,
      opacity: 0.75,
    });
    const exitRing = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.06, 8, 28), exitMat);
    exitRing.rotation.x = Math.PI / 2;
    exitRing.position.set(this.exitPos.x, 0.12, this.exitPos.z);
    this.scene.add(exitRing);
    this.exitRing = exitRing;
  }

  handleAction(action: string, payload?: unknown): void {
    if (action === 'set_appearance' && payload && this.playerRig) {
      this.playerRig.applyAppearance(payload as CharacterAppearance);
    }
  }

  fixedUpdate(fixedDt: number, input: Readonly<InputState>): void {
    const store = useGameStore.getState();
    if (store.venueModalOpen || store.activeDialogueNpcId) return;

    if (this.charController && this.thirdPersonCam) {
      this.charController.fixedUpdate(fixedDt, input, this.thirdPersonCam.getYaw());
    }
  }

  update(dt: number, input: Readonly<InputState>, _minuteOfDay: number): void {
    this.animTime += dt;
    const store = useGameStore.getState();

    // Club pulsating lights & floor glow
    if (this.locationId === 'neon_club') {
      const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 4.5);
      if (this.clubFloorMat) {
        this.clubFloorMat.emissiveIntensity = 0.25 + pulse * 0.65;
      }
      if (this.animatedLights[0]) this.animatedLights[0].intensity = 1.6 + pulse * 1.8;
      if (this.animatedLights[1]) this.animatedLights[1].intensity = 1.6 + (1 - pulse) * 1.8;
    }

    if (this.counterRing) {
      this.counterRing.position.y = 0.15 + Math.sin(this.animTime * 3) * 0.06;
    }
    if (this.exitRing) {
      this.exitRing.position.y = 0.15 + Math.cos(this.animTime * 3) * 0.06;
    }

    if (this.charController && this.playerRig && this.thirdPersonCam) {
      const feet = this.charController.getFeetPosition();
      this.playerRig.root.position.copy(feet);
      this.playerRig.root.rotation.y = this.charController.getYaw();
      this.playerRig.updateAnimation(
        dt,
        store.venueModalOpen ? 0 : this.charController.getSpeedNormalized(),
        this.charController.isGrounded(),
      );
      this.thirdPersonCam.update(dt, input, feet, this.charController.getCollider());

      for (const npc of this.indoorNpcs) {
        const yaw = Math.atan2(feet.x - npc.pos.x, feet.z - npc.pos.z);
        npc.rig.root.rotation.y = yaw;
        npc.rig.updateAnimation(dt, 0);
      }

      if (!store.venueModalOpen && !store.activeDialogueNpcId) {
        this.promptAccumulator += dt;
        if (this.promptAccumulator >= 0.18) {
          this.promptAccumulator = 0;
          const distCounter = Math.hypot(feet.x - this.counterPos.x, feet.z - this.counterPos.z);
          const distExit = Math.hypot(feet.x - this.exitPos.x, feet.z - this.exitPos.z);
          const cfg = getVenueConfig(this.locationId);

          const nearNpc = this.indoorNpcs.find(
            (n) => Math.hypot(feet.x - n.pos.x, feet.z - n.pos.z) < 2.6,
          );

          if (nearNpc) {
            store.setNearbyInteraction({
              instanceId: `npc:${nearNpc.def.id}`,
              itemName: nearNpc.def.profession,
              label: `Conversar com ${nearNpc.def.name}`,
            });
          } else if (distCounter < 2.4) {
            store.setNearbyInteraction({
              instanceId: 'venue_counter',
              itemName: cfg?.title ?? 'Local',
              label: 'Abrir Serviços / Lojas',
            });
          } else if (distExit < 2.1) {
            store.setNearbyInteraction({
              instanceId: 'venue_exit',
              itemName: 'Solaria Bay',
              label: 'Sair para a Cidade',
            });
          } else if (store.nearbyInteraction) {
            store.setNearbyInteraction(null);
          }
        }

        if (input.interactPressed) {
          const prompt = useGameStore.getState().nearbyInteraction;
          if (prompt?.instanceId.startsWith('npc:')) {
            store.openNpcDialogue(prompt.instanceId.slice(4));
          } else if (prompt?.instanceId === 'venue_counter') {
            store.setVenueModalOpen(true);
          } else if (prompt?.instanceId === 'venue_exit') {
            store.exitInteriorToCity();
          }
        }
      }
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
    for (const npc of this.indoorNpcs) {
      npc.rig.dispose();
    }
    this.indoorNpcs.length = 0;
    this.charController?.dispose();
    this.charController = null;

    if (this.physics) {
      for (const body of this.staticBodies) {
        this.physics.removeBody(body);
      }
    }
    this.staticBodies.length = 0;
    this.animatedLights.length = 0;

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
