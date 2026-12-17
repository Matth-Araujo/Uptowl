import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { AssetManager } from '@/engine/AssetManager';
import { audioManager } from '@/engine/AudioManager';
import { InputManager, type InputState } from '@/engine/InputManager';
import { PhysicsWorld } from '@/engine/PhysicsWorld';
import type { SceneController } from '@/engine/SceneController';
import { expDamp } from '@/simulation/cameraMath';
import {
  getGraphicsPreset,
  type GraphicsQuality,
} from '@/simulation/graphicsSettings';
import type { MinimapSnapshot } from '@/simulation/minimap';
import { useGameStore } from '@/store/useGameStore';
import type { EngineDebugStats } from '@/types/game';

const FIXED_TIMESTEP = 1 / 60;
const MAX_FRAME_DELTA = 0.1;
const SIM_SYNC_INTERVAL = 0.5; // Update Zustand clock/needs at 2Hz (never 60Hz)
const DEBUG_STATS_INTERVAL = 0.25; // Push debug metrics at 4Hz
const MINIMAP_SYNC_INTERVAL = 0.1; // Push radar canvas snapshot at 10Hz (outside React state)

export type DebugStatsListener = (stats: EngineDebugStats) => void;
export type MinimapListener = (snapshot: MinimapSnapshot | null) => void;

/**
 * Core 60 FPS game engine (Three.js + Rapier + optional stylized Bloom post-processing).
 * Runs completely outside React to satisfy the 60 FPS Golden Rule.
 */
export class GameEngine {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly input = new InputManager();
  private readonly assets = new AssetManager();
  private physics: PhysicsWorld | null = null;
  private activeScene: SceneController | null = null;

  // Stylized post-processing pipeline & cached PMREM environment (toggled by graphicsQuality)
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private graphicsQuality: GraphicsQuality = 'medium';

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private physicsAccumulator = 0;
  private simSyncAccumulator = 0;
  private debugAccumulator = 0;
  private minimapAccumulator = 0;
  private framesSinceDebug = 0;
  private disposed = false;

  private debugListener: DebugStatsListener | null = null;
  private minimapListener: MinimapListener | null = null;

  // Photo Mode free-camera state (60 FPS engine-only; works across City, Penthouse & Interiors)
  private wasPhotoMode = false;
  private readonly savedCamPos = new THREE.Vector3();
  private readonly savedCamQuat = new THREE.Quaternion();
  private savedCamFov = 58;
  private readonly photoPivot = new THREE.Vector3();
  private photoYaw = 0;
  private photoPitch = 0.2;
  private photoDistance = 4.5;
  private photoFov = 48;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Manage info.reset manually so EffectComposer passes report total scene draw calls & triangles
    this.renderer.info.autoReset = false;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.applyGraphicsQuality(useGameStore.getState().graphicsQuality);
    this.assets.configureRenderer(this.renderer);
    this.input.attach(this.renderer.domElement);
    window.addEventListener('resize', this.handleResize);
  }

  applyGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    const preset = getGraphicsPreset(quality);

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.maxPixelRatio));
    const shadowsChanged = this.renderer.shadowMap.enabled !== preset.shadowsEnabled;
    this.renderer.shadowMap.enabled = preset.shadowsEnabled;
    if (shadowsChanged) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.toneMappingExposure = preset.toneMappingExposure;

    if (this.bloomPass) {
      this.bloomPass.strength = preset.bloomStrength;
      this.bloomPass.threshold = preset.bloomThreshold;
      this.bloomPass.radius = preset.bloomRadius;
    }

    if (this.activeScene) {
      this.applySceneEnvironment();
      this.rebuildPostProcessing();
    }
  }

  private getOrCreateEnvironmentTexture(): THREE.Texture {
    if (!this.envRenderTarget) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      pmrem.compileEquirectangularShader();
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
      roomEnv.dispose();
      pmrem.dispose();
    }
    return this.envRenderTarget.texture;
  }

  private applySceneEnvironment(): void {
    if (!this.activeScene) return;
    const preset = getGraphicsPreset(this.graphicsQuality);
    if (preset.environmentEnabled) {
      this.activeScene.scene.environment = this.getOrCreateEnvironmentTexture();
      this.activeScene.scene.environmentIntensity = preset.environmentIntensity;
    } else {
      this.activeScene.scene.environment = null;
      this.activeScene.scene.environmentIntensity = 0;
    }
    this.activeScene.onGraphicsQualityChanged?.(this.graphicsQuality);
  }

  private rebuildPostProcessing(): void {
    this.composer?.dispose();
    this.composer = null;
    this.renderPass = null;
    this.bloomPass = null;

    if (!this.activeScene) return;
    const preset = getGraphicsPreset(this.graphicsQuality);
    if (!preset.bloomEnabled) return;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    const composer = new EffectComposer(this.renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio, preset.maxPixelRatio));
    composer.setSize(width, height);

    const renderPass = new RenderPass(this.activeScene.scene, this.activeScene.camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      preset.bloomStrength,
      preset.bloomRadius,
      preset.bloomThreshold,
    );
    const outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    this.composer = composer;
    this.renderPass = renderPass;
    this.bloomPass = bloomPass;
  }

  async init(initialScene: SceneController): Promise<void> {
    this.physics = await PhysicsWorld.create();
    if (this.disposed) return;

    await this.setScene(initialScene);
    this.startLoop();
  }

  async setScene(nextScene: SceneController): Promise<void> {
    if (!this.physics) {
      throw new Error('PhysicsWorld not initialized before setScene.');
    }

    audioManager.stopContinuousLoops();
    this.wasPhotoMode = false;
    useGameStore.getState().setPhotoModeActive(false);

    if (this.activeScene) {
      this.activeScene.dispose();
      this.activeScene = null;
    }

    await nextScene.init({
      physics: this.physics,
      assets: this.assets,
    });
    if (this.disposed) {
      nextScene.dispose();
      return;
    }

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    nextScene.onResize(width, height);
    this.activeScene = nextScene;
    this.applySceneEnvironment();
    this.rebuildPostProcessing();
    useGameStore.getState().setActiveScene(nextScene.id);
    this.syncPointerLockPolicy();
  }

  setDebugListener(listener: DebugStatsListener | null): void {
    this.debugListener = listener;
  }

  setMinimapListener(listener: MinimapListener | null): void {
    this.minimapListener = listener;
  }

  setPhotoModeFov(fov: number): void {
    this.photoFov = THREE.MathUtils.clamp(fov, 26, 92);
    if (this.wasPhotoMode && this.activeScene) {
      this.activeScene.camera.fov = this.photoFov;
      this.activeScene.camera.updateProjectionMatrix();
    }
  }

  /**
   * Renders one crisp frame synchronously and exports it as a PNG data URL
   * without needing `preserveDrawingBuffer: true` (keeps 60+ FPS overhead at zero).
   */
  captureScreenshot(): string | null {
    if (!this.activeScene) return null;
    if (this.composer && this.renderPass) {
      this.composer.render();
    } else {
      this.renderer.render(this.activeScene.scene, this.activeScene.camera);
    }
    try {
      return this.renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  dispatchSceneAction(action: string, payload?: unknown): void {
    this.activeScene?.handleAction?.(action, payload);
  }

  getActiveSceneId(): SceneController['id'] | null {
    return this.activeScene?.id ?? null;
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private syncPointerLockPolicy(): void {
    const store = useGameStore.getState();
    const sceneId = this.activeScene?.id ?? null;
    const isGameplayScene =
      sceneId === 'city' ||
      sceneId === 'penthouse' ||
      sceneId === 'interior' ||
      sceneId === 'sandbox';

    const allowed =
      isGameplayScene &&
      !store.isPaused &&
      !store.photoModeActive &&
      !store.buildModeActive &&
      !store.venueModalOpen &&
      !store.inventoryModalOpen &&
      !store.contactsModalOpen &&
      store.activeDialogueNpcId === null;

    this.input.setPointerLockAllowed(allowed);
  }

  private readonly tick = (timestamp: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), MAX_FRAME_DELTA);

    this.syncPointerLockPolicy();
    const inputState = this.input.poll();
    const store = useGameStore.getState();

    if (inputState.pausePressed) {
      if (store.photoModeActive) {
        store.setPhotoModeActive(false);
      } else {
        store.togglePaused();
      }
      this.syncPointerLockPolicy();
    }
    if (inputState.photoModePressed) {
      const noModalOpen =
        !store.venueModalOpen &&
        !store.inventoryModalOpen &&
        !store.contactsModalOpen &&
        store.activeDialogueNpcId === null;
      if (noModalOpen) {
        store.togglePhotoMode();
        this.syncPointerLockPolicy();
      }
    }
    if (inputState.debugPressed) {
      store.toggleDebugOverlay();
    }

    const latestStore = useGameStore.getState();
    const isPaused = latestStore.isPaused;
    const isPhotoMode = latestStore.photoModeActive;
    const frozen = isPaused || isPhotoMode;
    if (frozen) {
      audioManager.stopContinuousLoops();
    }

    if (!frozen && this.activeScene && this.physics) {
      // Fixed-timestep physics loop (1/60s)
      this.physicsAccumulator += dt;
      while (this.physicsAccumulator >= FIXED_TIMESTEP) {
        this.activeScene.fixedUpdate(FIXED_TIMESTEP, inputState);
        this.physics.step(FIXED_TIMESTEP);
        this.physicsAccumulator -= FIXED_TIMESTEP;
      }

      // Low-frequency simulation bridge to Zustand (2Hz)
      this.simSyncAccumulator += dt;
      if (this.simSyncAccumulator >= SIM_SYNC_INTERVAL) {
        useGameStore.getState().advanceSimulation(this.simSyncAccumulator);
        this.simSyncAccumulator = 0;
      }
    }

    if (this.activeScene) {
      this.handlePhotoModeTransition(isPhotoMode);
      const minuteOfDay = useGameStore.getState().clock.minuteOfDay;
      if (isPhotoMode) {
        this.updatePhotoCamera(dt, inputState);
      } else {
        this.activeScene.update(isPaused ? 0 : dt, inputState, minuteOfDay);
      }

      this.renderer.info.reset();
      if (this.composer && this.renderPass) {
        this.composer.render();
      } else {
        this.renderer.render(this.activeScene.scene, this.activeScene.camera);
      }

      // Low-frequency imperative radar snapshot (10Hz, bypasses React/Zustand)
      if (this.minimapListener) {
        this.minimapAccumulator += dt;
        if (this.minimapAccumulator >= MINIMAP_SYNC_INTERVAL) {
          this.minimapAccumulator = 0;
          this.minimapListener(this.activeScene.getMinimapSnapshot?.() ?? null);
        }
      }
    }

    // Low-frequency debug telemetry (4Hz)
    this.framesSinceDebug += 1;
    this.debugAccumulator += rawDt > 0 ? rawDt : FIXED_TIMESTEP;
    if (this.debugAccumulator >= DEBUG_STATS_INTERVAL) {
      if (this.debugListener && this.activeScene) {
        const fps = Math.round(this.framesSinceDebug / this.debugAccumulator);
        const frameTimeMs = Number(
          ((this.debugAccumulator / this.framesSinceDebug) * 1000).toFixed(1),
        );
        const info = this.renderer.info;

        this.debugListener({
          fps,
          frameTimeMs,
          drawCalls: info.render.calls,
          triangles: info.render.triangles,
          geometries: info.memory.geometries,
          textures: info.memory.textures,
          physicsBodies: this.physics?.getBodyCount() ?? 0,
          activeChunks: this.activeScene.getActiveChunkCount?.() ?? 0,
          gamepadConnected: inputState.gamepadConnected,
          sceneId: this.activeScene.id,
        });
      }
      this.framesSinceDebug = 0;
      this.debugAccumulator = 0;
    }
  };

  private handlePhotoModeTransition(active: boolean): void {
    if (!this.activeScene || active === this.wasPhotoMode) return;
    const cam = this.activeScene.camera;

    if (active) {
      this.savedCamPos.copy(cam.position);
      this.savedCamQuat.copy(cam.quaternion);
      this.savedCamFov = cam.fov;

      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
      this.photoDistance = 4.6;
      this.photoPivot.copy(cam.position).addScaledVector(forward, this.photoDistance);
      const offset = cam.position.clone().sub(this.photoPivot);
      this.photoYaw = Math.atan2(offset.x, offset.z);
      this.photoPitch = Math.asin(THREE.MathUtils.clamp(offset.y / this.photoDistance, -0.95, 0.95));
      this.photoFov = cam.fov;
    } else {
      cam.position.copy(this.savedCamPos);
      cam.quaternion.copy(this.savedCamQuat);
      if (Math.abs(cam.fov - this.savedCamFov) > 0.01) {
        cam.fov = this.savedCamFov;
        cam.updateProjectionMatrix();
      }
    }
    this.wasPhotoMode = active;
  }

  private updatePhotoCamera(dt: number, input: Readonly<InputState>): void {
    if (!this.activeScene) return;
    const cam = this.activeScene.camera;

    this.photoYaw -= input.lookX * 0.0065;
    this.photoPitch = THREE.MathUtils.clamp(this.photoPitch + input.lookY * 0.0055, -1.25, 1.35);
    this.photoDistance = THREE.MathUtils.clamp(this.photoDistance + input.zoomDelta * 0.45, 0.8, 22);

    const moveSpeed = (input.sprint ? 12 : 5.5) * Math.max(dt, 1 / 120);
    if (
      Math.abs(input.moveX) > 0.01 ||
      Math.abs(input.moveZ) > 0.01 ||
      Math.abs(input.verticalMove) > 0.01
    ) {
      const fwdX = -Math.sin(this.photoYaw);
      const fwdZ = -Math.cos(this.photoYaw);
      const rightX = Math.cos(this.photoYaw);
      const rightZ = -Math.sin(this.photoYaw);
      this.photoPivot.x += (rightX * input.moveX + fwdX * -input.moveZ) * moveSpeed;
      this.photoPivot.z += (rightZ * input.moveX + fwdZ * -input.moveZ) * moveSpeed;
      this.photoPivot.y = Math.max(0.2, this.photoPivot.y + input.verticalMove * moveSpeed * 0.75);
    }

    const cosP = Math.cos(this.photoPitch);
    const tx = this.photoPivot.x + Math.sin(this.photoYaw) * cosP * this.photoDistance;
    const ty = Math.max(0.18, this.photoPivot.y + Math.sin(this.photoPitch) * this.photoDistance);
    const tz = this.photoPivot.z + Math.cos(this.photoYaw) * cosP * this.photoDistance;

    cam.position.x = expDamp(cam.position.x, tx, 18, dt || FIXED_TIMESTEP);
    cam.position.y = expDamp(cam.position.y, ty, 18, dt || FIXED_TIMESTEP);
    cam.position.z = expDamp(cam.position.z, tz, 18, dt || FIXED_TIMESTEP);
    cam.lookAt(this.photoPivot);
  }

  private readonly handleResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.composer?.setSize(width, height);
    this.activeScene?.onResize(width, height);
  };

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    audioManager.stopContinuousLoops();
    window.removeEventListener('resize', this.handleResize);
    this.input.detach();
    this.composer?.dispose();
    this.composer = null;
    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;
    this.activeScene?.dispose();
    this.activeScene = null;
    this.physics?.dispose();
    this.physics = null;
    this.assets.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
