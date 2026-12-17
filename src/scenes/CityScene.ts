import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { CITY_LOCATIONS, findNearestLocation, type LocationId } from '@/data/locations';
import { audioManager } from '@/engine/AudioManager';
import { CharacterRig } from '@/engine/avatar/CharacterRig';
import { CharacterController } from '@/engine/CharacterController';
import type { InputState } from '@/engine/InputManager';
import type { PhysicsWorld } from '@/engine/PhysicsWorld';
import type { SceneContext, SceneController } from '@/engine/SceneController';
import { ThirdPersonCamera } from '@/engine/ThirdPersonCamera';
import { VehicleController } from '@/engine/VehicleController';
import { VehicleRig } from '@/engine/vehicle/VehicleRig';
import { CityChunkManager } from '@/engine/world/CityChunkManager';
import { CityNPCManager } from '@/engine/world/CityNPCManager';
import { CityPedestrianSystem } from '@/engine/world/CityPedestrianSystem';
import { CityTrafficSystem } from '@/engine/world/CityTrafficSystem';
import { RainEffect } from '@/engine/world/RainEffect';
import { getAtmosphereState } from '@/simulation/weather';
import { useGameStore } from '@/store/useGameStore';
import type { CharacterAppearance, OwnedVehicle } from '@/types/game';

const CITY_WORLD_BOUND = 290;

/**
 * Open City Scene (Phase 3A + 3B + Phase 4 Arcade Driving):
 * - Streamed 120m x 120m chunks (3x3 active) with InstancedMesh & 3-tier LOD
 * - Dynamic day/night + weather + rain + waypoint traffic + 60 instanced pedestrians
 * - Full third-person walking (KinematicCharacterController) AND arcade driving
 *   (DynamicRayCastVehicleController) with seamless enter/exit [F] and raycast chase camera
 */
export class CityScene implements SceneController {
  public readonly id = 'city' as const;
  public readonly scene = new THREE.Scene();
  public readonly camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.15, 650);

  private physics: PhysicsWorld | null = null;
  private chunkManager: CityChunkManager | null = null;
  private npcManager: CityNPCManager | null = null;
  private traffic: CityTrafficSystem | null = null;
  private pedestrians: CityPedestrianSystem | null = null;
  private rain: RainEffect | null = null;

  private playerRig: CharacterRig | null = null;
  private charController: CharacterController | null = null;
  private thirdPersonCam: ThirdPersonCamera | null = null;

  // Player's active customizable car (Phase 4)
  private vehicleRig: VehicleRig | null = null;
  private vehicleController: VehicleController | null = null;
  private isDriving = false;
  private chaseCamYaw = 0;
  private chaseCamPitch = 0.25;
  private chaseCamDistance = 7.4;
  private readonly chaseCamLookTarget = new THREE.Vector3();

  private sunLight: THREE.DirectionalLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;
  private readonly landmarkBeacons: THREE.Mesh[] = [];
  private readonly staticBodies: RAPIER.RigidBody[] = [];

  private readonly skyColor = new THREE.Color('#60a5fa');
  private readonly fogColor = new THREE.Color('#60a5fa');
  private readonly sunColor = new THREE.Color('#fff7ed');
  private chunkUpdateAccumulator = 0;
  private locationHudAccumulator = 0;
  private speedHudAccumulator = 0;
  private animTime = 0;

  async init(ctx: SceneContext): Promise<void> {
    this.physics = ctx.physics;
    this.scene.background = this.skyColor;
    this.scene.fog = new THREE.FogExp2('#60a5fa', 0.0024);

    this.setupLighting();
    this.buildBaseWorldAndLandmarks(ctx.physics);

    this.chunkManager = new CityChunkManager(ctx.physics);
    this.scene.add(this.chunkManager.root);

    this.traffic = new CityTrafficSystem(24);
    this.scene.add(this.traffic.root);

    this.pedestrians = new CityPedestrianSystem(60);
    this.scene.add(this.pedestrians.root);

    this.npcManager = new CityNPCManager(useGameStore.getState().clock.minuteOfDay);
    this.scene.add(this.npcManager.root);

    this.rain = new RainEffect();
    this.scene.add(this.rain.object);

    const store = useGameStore.getState();
    const returnLoc = store.lastCityReturnLocationId
      ? CITY_LOCATIONS.find((l) => l.id === store.lastCityReturnLocationId)
      : undefined;
    const spawnX = returnLoc ? returnLoc.worldX + 2.4 : -13.5;
    const spawnZ = returnLoc ? returnLoc.worldZ + 2.4 : -13.5;

    this.charController = new CharacterController(ctx.physics, { x: spawnX, y: 0.05, z: spawnZ });
    this.thirdPersonCam = new ThirdPersonCamera(this.camera, ctx.physics, {
      minDistance: 1.8,
      maxDistance: 8.5,
      defaultDistance: 5.2,
      pivotHeight: 1.5,
    });
    this.thirdPersonCam.setAngles(Math.PI * 0.25, 0.28);

    this.playerRig = new CharacterRig(store.appearance);
    this.playerRig.root.position.copy(this.charController.getFeetPosition());
    this.scene.add(this.playerRig.root);
    await this.playerRig.tryAttachGlb(ctx.assets, store.appearance.gender);

    // Spawn player's active customized car on the avenue near the spawn point
    const activeCar = store.ensureStarterVehicle();
    const carSpawnX = returnLoc ? Math.round(returnLoc.worldX / 120) * 120 + 3.8 : -3.8;
    const carSpawnZ = returnLoc ? returnLoc.worldZ : -14;
    this.vehicleRig = new VehicleRig(activeCar);
    this.scene.add(this.vehicleRig.root);
    this.vehicleController = new VehicleController(ctx.physics, this.vehicleRig, activeCar, {
      x: carSpawnX,
      y: 0.1,
      z: carSpawnZ,
      yaw: 0,
    });

    if (store.autoDriveOnCityEnter) {
      store.setAutoDriveOnCityEnter(false);
      this.enterVehicle();
    } else {
      store.setDrivingState(false, 0);
    }

    const focusPos = this.getActiveFocusPosition();
    this.chunkManager.update(focusPos.x, focusPos.z, 0);
    this.updateLocationHud(focusPos.x, focusPos.z);
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#334155', 0.9);
    this.scene.add(hemi);
    this.hemiLight = hemi;

    const sun = new THREE.DirectionalLight('#fff7ed', 2.2);
    sun.position.set(45, 70, 35);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 220;
    const shadowSpan = 65;
    sun.shadow.camera.left = -shadowSpan;
    sun.shadow.camera.right = shadowSpan;
    sun.shadow.camera.top = shadowSpan;
    sun.shadow.camera.bottom = -shadowSpan;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sunLight = sun;
  }

  private buildBaseWorldAndLandmarks(physics: PhysicsWorld): void {
    const groundCol = physics.createStaticBox(
      { x: 330, y: 0.5, z: 330 },
      { x: 0, y: -0.5, z: 0 },
    );
    this.staticBodies.push(groundCol.body);

    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(1600, 1600),
      new THREE.MeshStandardMaterial({
        color: '#0369a1',
        roughness: 0.22,
        metalness: 0.32,
      }),
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -0.35;
    this.scene.add(ocean);

    const beaconGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.12, 24);
    const ringGeo = new THREE.TorusGeometry(1.1, 0.06, 8, 28);

    for (const loc of CITY_LOCATIONS) {
      const mat = new THREE.MeshStandardMaterial({
        color: loc.accentColor,
        emissive: loc.accentColor,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.72,
      });
      const pad = new THREE.Mesh(beaconGeo, mat);
      pad.position.set(loc.worldX, 0.08, loc.worldZ);
      this.scene.add(pad);

      const ring = new THREE.Mesh(ringGeo, mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(loc.worldX, 0.55, loc.worldZ);
      this.scene.add(ring);
      this.landmarkBeacons.push(ring);
    }
  }

  private enterVehicle(): void {
    if (!this.vehicleController || !this.playerRig) return;
    this.isDriving = true;
    this.playerRig.root.visible = false;
    this.chaseCamYaw = this.vehicleController.getYaw() + Math.PI;
    this.chaseCamPitch = 0.24;
    this.chaseCamLookTarget.copy(this.vehicleController.getPosition());
    audioManager.playSfx('car_start');
    useGameStore.getState().setDrivingState(true, this.vehicleController.getSpeedKmh());
    useGameStore.getState().setNearbyInteraction(null);
    useGameStore.getState().setToast('Dirigindo! WASD acelerar · Espaço freio de mão · F sair');
  }

  private exitVehicle(): void {
    if (!this.vehicleController || !this.charController || !this.playerRig) return;
    this.isDriving = false;
    const carPos = this.vehicleController.getPosition();
    const carYaw = this.vehicleController.getYaw();
    // Step out on the driver's left side of the vehicle
    const leftX = Math.cos(carYaw) * 2.25;
    const leftZ = -Math.sin(carYaw) * 2.25;
    this.charController.teleport(carPos.x + leftX, 0.1, carPos.z + leftZ);
    this.playerRig.root.position.copy(this.charController.getFeetPosition());
    this.playerRig.root.visible = true;
    useGameStore.getState().setDrivingState(false, 0);
  }

  private toggleVehicle(forceSummon: boolean = false): void {
    if (!this.vehicleController || !this.charController) return;
    if (this.isDriving) {
      this.exitVehicle();
      return;
    }

    const playerPos = this.charController.getFeetPosition();
    const carPos = this.vehicleController.getPosition();
    const dist = Math.hypot(playerPos.x - carPos.x, playerPos.z - carPos.z);

    if (dist <= 6.5) {
      this.enterVehicle();
    } else if (forceSummon) {
      // Summon car onto nearest road lane next to player and enter
      const roadX = Math.round(playerPos.x / 120) * 120 + 3.8;
      this.vehicleController.teleport(roadX, 0.1, playerPos.z, 0);
      this.enterVehicle();
    } else {
      useGameStore
        .getState()
        .setToast('Chegue perto do seu carro ou use o botão "Entrar no Carro" na HUD.');
    }
  }

  private getActiveFocusPosition(): THREE.Vector3 {
    if (this.isDriving && this.vehicleController) {
      return this.vehicleController.getPosition();
    }
    return this.charController?.getFeetPosition() ?? new THREE.Vector3();
  }

  handleAction(action: string, payload?: unknown): void {
    if (action === 'set_appearance' && payload && this.playerRig) {
      this.playerRig.applyAppearance(payload as CharacterAppearance);
    } else if (action === 'set_vehicle' && payload && this.vehicleController) {
      this.vehicleController.updateConfig(payload as OwnedVehicle);
    } else if (action === 'toggle_vehicle') {
      this.toggleVehicle(true);
    } else if (action === 'teleport_location' && typeof payload === 'string') {
      const loc = CITY_LOCATIONS.find((l) => l.id === (payload as LocationId));
      if (!loc) return;
      if (this.isDriving && this.vehicleController) {
        const roadX = Math.round(loc.worldX / 120) * 120 + 3.8;
        this.vehicleController.teleport(roadX, 0.1, loc.worldZ, 0);
      } else if (this.charController) {
        this.charController.teleport(loc.worldX + 2.2, 0.1, loc.worldZ + 2.2);
      }
      const focus = this.getActiveFocusPosition();
      this.chunkManager?.update(focus.x, focus.z, 0);
      this.updateLocationHud(focus.x, focus.z);
      useGameStore.getState().setToast(`Chegou em: ${loc.name}`);
    }
  }

  getActiveChunkCount(): number {
    return this.chunkManager?.getActiveChunkCount() ?? 0;
  }

  fixedUpdate(fixedDt: number, input: Readonly<InputState>): void {
    const store = useGameStore.getState();
    if (store.activeDialogueNpcId || store.contactsModalOpen || store.inventoryModalOpen) {
      return;
    }

    if (input.vehicleTogglePressed) {
      this.toggleVehicle(false);
    }

    if (this.vehicleController) {
      this.vehicleController.fixedUpdate(fixedDt, input, this.isDriving);
      const vp = this.vehicleController.getPosition();
      if (Math.abs(vp.x) > CITY_WORLD_BOUND || Math.abs(vp.z) > CITY_WORLD_BOUND || vp.y < -4) {
        this.vehicleController.teleport(
          THREE.MathUtils.clamp(vp.x, -CITY_WORLD_BOUND + 5, CITY_WORLD_BOUND - 5),
          0.2,
          THREE.MathUtils.clamp(vp.z, -CITY_WORLD_BOUND + 5, CITY_WORLD_BOUND - 5),
          this.vehicleController.getYaw(),
        );
      }
    }

    if (!this.isDriving && this.charController && this.thirdPersonCam) {
      this.charController.fixedUpdate(fixedDt, input, this.thirdPersonCam.getYaw());
      const feet = this.charController.getFeetPosition();
      if (
        Math.abs(feet.x) > CITY_WORLD_BOUND ||
        Math.abs(feet.z) > CITY_WORLD_BOUND ||
        feet.y < -3
      ) {
        this.charController.teleport(
          THREE.MathUtils.clamp(feet.x, -CITY_WORLD_BOUND + 1, CITY_WORLD_BOUND - 1),
          0.1,
          THREE.MathUtils.clamp(feet.z, -CITY_WORLD_BOUND + 1, CITY_WORLD_BOUND - 1),
        );
      }
    }
  }

  update(dt: number, input: Readonly<InputState>, minuteOfDay: number): void {
    this.animTime += dt;
    const store = useGameStore.getState();
    const atmo = getAtmosphereState(minuteOfDay, store.weather);

    this.skyColor.set(atmo.skyHex);
    this.fogColor.set(atmo.fogHex);
    this.scene.background = this.skyColor;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.fogColor);
      this.scene.fog.density = atmo.fogDensity;
    }

    if (this.hemiLight) {
      this.hemiLight.intensity = atmo.hemiIntensity;
    }

    // Sync vehicle visuals from Rapier DynamicRayCastVehicleController
    this.vehicleController?.syncRigFromBody(dt, atmo.nightLightsFactor);

    const focusPos = this.getActiveFocusPosition();

    if (this.sunLight) {
      const sunAngle = (minuteOfDay / (24 * 60)) * Math.PI * 2 - Math.PI / 2;
      this.sunLight.position.set(
        focusPos.x + Math.cos(sunAngle) * 85,
        Math.max(12, Math.sin(sunAngle) * 95),
        focusPos.z + 38,
      );
      this.sunLight.target.position.set(focusPos.x, 0, focusPos.z);
      this.sunLight.target.updateMatrixWorld();
      this.sunLight.intensity = atmo.sunIntensity;
      this.sunColor.set(atmo.sunColorHex);
      this.sunLight.color.copy(this.sunColor);
    }

    // Camera & Player Rig update
    if (this.isDriving && this.vehicleController) {
      this.updateDrivingCamera(dt, input);

      // Push speedometer at 8Hz max (never 60Hz to React)
      this.speedHudAccumulator += dt;
      if (this.speedHudAccumulator >= 0.12) {
        this.speedHudAccumulator = 0;
        store.setDrivingState(true, this.vehicleController.getSpeedKmh());
      }
    } else if (this.charController && this.playerRig && this.thirdPersonCam) {
      const feet = this.charController.getFeetPosition();
      this.playerRig.root.position.copy(feet);
      this.playerRig.root.rotation.y = this.charController.getYaw();
      this.playerRig.updateAnimation(dt, this.charController.getSpeedNormalized());
      this.thirdPersonCam.update(dt, input, feet, this.charController.getCollider());
    }

    for (let i = 0; i < this.landmarkBeacons.length; i++) {
      const ring = this.landmarkBeacons[i]!;
      ring.position.y = 0.55 + Math.sin(this.animTime * 2.5 + i) * 0.14;
    }

    this.chunkUpdateAccumulator += dt;
    if (this.chunkUpdateAccumulator >= 0.25) {
      this.chunkUpdateAccumulator = 0;
      this.chunkManager?.update(focusPos.x, focusPos.z, atmo.nightLightsFactor);
    }

    this.traffic?.update(dt, focusPos.x, focusPos.z, atmo.nightLightsFactor);
    this.pedestrians?.update(dt);
    this.npcManager?.update(dt, minuteOfDay, focusPos.x, focusPos.z);
    this.rain?.update(dt, focusPos.x, focusPos.z, atmo.rainIntensity);

    // Continuous engine & rain audio loops (safe no-op if muted)
    audioManager.updateRainSound(atmo.rainIntensity);
    audioManager.updateEngineSound(
      this.isDriving,
      this.vehicleController?.getSpeedKmh() ?? 0,
    );

    this.locationHudAccumulator += dt;
    if (this.locationHudAccumulator >= 0.4) {
      this.locationHudAccumulator = 0;
      this.updateLocationHud(focusPos.x, focusPos.z);
    }

    if (
      !this.isDriving &&
      !store.activeDialogueNpcId &&
      input.interactPressed
    ) {
      const nearNpc = this.npcManager?.findNearestNPC(focusPos.x, focusPos.z, 3.8);
      if (nearNpc) {
        useGameStore.getState().openNpcDialogue(nearNpc.npc.id);
        return;
      }
      const { location, distance } = findNearestLocation(focusPos.x, focusPos.z);
      if (distance < 5.2) {
        useGameStore.getState().enterCityVenue(location.id);
      }
    }
  }

  private updateDrivingCamera(dt: number, input: Readonly<InputState>): void {
    if (!this.vehicleController || !this.physics) return;
    const carPos = this.vehicleController.getPosition();
    const carYaw = this.vehicleController.getYaw();
    const speedKmh = this.vehicleController.getSpeedKmh();

    if (Math.abs(input.lookX) > 0.01 || Math.abs(input.lookY) > 0.01) {
      this.chaseCamYaw -= input.lookX * 0.0065;
      this.chaseCamPitch = THREE.MathUtils.clamp(
        this.chaseCamPitch + input.lookY * 0.005,
        0.1,
        0.85,
      );
    } else if (speedKmh > 4) {
      // Gently auto-align camera behind the car while driving
      const desiredBehindYaw = carYaw + Math.PI;
      let diff = desiredBehindYaw - this.chaseCamYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.chaseCamYaw += diff * Math.min(1, dt * 3.8);
    }

    this.chaseCamDistance = THREE.MathUtils.clamp(
      this.chaseCamDistance + input.zoomDelta * 0.5,
      5.0,
      11.5,
    );

    const pivot = new THREE.Vector3(carPos.x, carPos.y + 1.35, carPos.z);
    this.chaseCamLookTarget.lerp(pivot, dt > 0 ? Math.min(1, dt * 14) : 1);

    const cosP = Math.cos(this.chaseCamPitch);
    const dirX = Math.sin(this.chaseCamYaw) * cosP;
    const dirY = Math.sin(this.chaseCamPitch);
    const dirZ = Math.cos(this.chaseCamYaw) * cosP;

    let dist = this.chaseCamDistance + Math.min(1.4, speedKmh * 0.008);
    const ray = new this.physics.rapier.Ray(
      { x: this.chaseCamLookTarget.x, y: this.chaseCamLookTarget.y, z: this.chaseCamLookTarget.z },
      { x: dirX, y: dirY, z: dirZ },
    );
    const hit = this.physics.world.castRay(
      ray,
      dist + 0.4,
      true,
      undefined,
      undefined,
      this.vehicleController.getChassisCollider(),
    );
    if (hit !== null) {
      dist = Math.max(2.2, hit.timeOfImpact - 0.35);
    }

    this.camera.position.set(
      this.chaseCamLookTarget.x + dirX * dist,
      Math.max(0.8, this.chaseCamLookTarget.y + dirY * dist),
      this.chaseCamLookTarget.z + dirZ * dist,
    );
    this.camera.lookAt(this.chaseCamLookTarget);
  }

  private updateLocationHud(playerX: number, playerZ: number): void {
    const { location, distance } = findNearestLocation(playerX, playerZ);
    const store = useGameStore.getState();
    const label = `${location.district} · ${location.name}`;
    if (store.currentDistrictLabel !== label) {
      store.setCurrentDistrictLabel(label);
    }

    if (this.isDriving) {
      if (store.nearbyInteraction) store.setNearbyInteraction(null);
      return;
    }

    const nearNpc = this.npcManager?.findNearestNPC(playerX, playerZ, 3.8);
    if (nearNpc) {
      store.setNearbyInteraction({
        instanceId: `npc:${nearNpc.npc.id}`,
        itemName: nearNpc.npc.profession,
        label: `Conversar com ${nearNpc.npc.name}`,
      });
      return;
    }

    if (distance < 5.2) {
      store.setNearbyInteraction({
        instanceId: location.id,
        itemName: location.name,
        label:
          location.id === 'penthouse_tower'
            ? 'Subir para a Cobertura'
            : `Entrar em ${location.name}`,
      });
    } else if (store.nearbyInteraction) {
      store.setNearbyInteraction(null);
    }
  }

  onResize(width: number, height: number): void {
    if (height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    useGameStore.getState().setDrivingState(false, 0);
    this.playerRig?.dispose();
    this.playerRig = null;
    this.charController?.dispose();
    this.charController = null;
    this.vehicleController?.dispose();
    this.vehicleController = null;
    this.vehicleRig?.dispose();
    this.vehicleRig = null;
    this.chunkManager?.dispose();
    this.chunkManager = null;
    this.npcManager?.dispose();
    this.npcManager = null;
    this.traffic?.dispose();
    this.traffic = null;
    this.pedestrians?.dispose();
    this.pedestrians = null;
    this.rain?.dispose();
    this.rain = null;

    if (this.physics) {
      for (const body of this.staticBodies) {
        this.physics.removeBody(body);
      }
    }
    this.staticBodies.length = 0;
    this.landmarkBeacons.length = 0;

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
