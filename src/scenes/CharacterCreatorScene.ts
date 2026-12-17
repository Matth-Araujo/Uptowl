import * as THREE from 'three';
import type { AssetManager } from '@/engine/AssetManager';
import { CharacterRig } from '@/engine/avatar/CharacterRig';
import type { InputState } from '@/engine/InputManager';
import type { SceneContext, SceneController } from '@/engine/SceneController';
import type { AvatarLocomotionState } from '@/simulation/avatarAnimation';
import { useGameStore } from '@/store/useGameStore';
import type { CharacterAppearance } from '@/types/game';

export type CreatorCameraFocus = 'full' | 'face' | 'upper' | 'shoes';

interface CameraPreset {
  targetY: number;
  distance: number;
  pitch: number;
  offsetX: number;
}

const CAMERA_PRESETS: Record<CreatorCameraFocus, CameraPreset> = {
  full: { targetY: 0.98, distance: 3.15, pitch: 0.08, offsetX: 0.35 },
  face: { targetY: 1.66, distance: 0.88, pitch: 0.03, offsetX: 0.1 },
  upper: { targetY: 1.32, distance: 1.75, pitch: 0.06, offsetX: 0.2 },
  shoes: { targetY: 0.35, distance: 1.55, pitch: 0.16, offsetX: 0.15 },
};

/**
 * Phase 1 3D Character Creator Studio Scene:
 * - Stylized studio turntable with 3-point lighting (warm key + cool rim + soft fill)
 * - Real-time rotating 3D preview (drag mouse to orbit 360°, wheel to zoom, camera presets)
 * - All 60 FPS transforms/animations stay purely inside the Three.js loop
 */
export class CharacterCreatorScene implements SceneController {
  public readonly id = 'creator' as const;
  public readonly scene = new THREE.Scene();
  public readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.08, 60);

  private assets: AssetManager | null = null;
  private rig: CharacterRig | null = null;
  private loadedGender: CharacterAppearance['gender'] | null = null;
  private pedestalRing: THREE.Mesh | null = null;

  private avatarYaw = 0.22;
  private autoRotate = true;
  private focus: CreatorCameraFocus = 'full';
  private zoomOffset = 0;

  private currentTargetY = CAMERA_PRESETS.full.targetY;
  private currentDistance = CAMERA_PRESETS.full.distance;
  private currentPitch = CAMERA_PRESETS.full.pitch;
  private currentOffsetX = CAMERA_PRESETS.full.offsetX;

  async init(ctx: SceneContext): Promise<void> {
    this.assets = ctx.assets;
    this.scene.background = new THREE.Color('#0f172a');
    this.scene.fog = new THREE.Fog('#0f172a', 8, 22);

    this.setupStudioLighting();
    this.buildStudioStage();

    const appearance = useGameStore.getState().appearance;
    this.loadedGender = appearance.gender;
    this.rig = new CharacterRig(appearance);
    this.rig.root.rotation.y = this.avatarYaw;
    this.scene.add(this.rig.root);

    // Attempt to attach real rigged GLB if present in AssetManager (gracefully uses procedural otherwise)
    await this.rig.tryAttachGlb(ctx.assets, appearance.gender);
  }

  private setupStudioLighting(): void {
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#1e293b', 0.9);
    this.scene.add(hemi);

    // Warm key light from front-left
    const keyLight = new THREE.DirectionalLight('#fff7ed', 2.1);
    keyLight.position.set(2.8, 4.2, 3.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -2.5;
    keyLight.shadow.camera.right = 2.5;
    keyLight.shadow.camera.top = 2.8;
    keyLight.shadow.camera.bottom = -1;
    keyLight.shadow.bias = -0.0004;
    this.scene.add(keyLight);

    // Cool rim light from back-right for semi-realistic GTA/Sims silhouette pop
    const rimLight = new THREE.DirectionalLight('#38bdf8', 1.35);
    rimLight.position.set(-2.6, 2.8, -3.2);
    this.scene.add(rimLight);

    // Soft warm fill light
    const fillLight = new THREE.PointLight('#fda4af', 0.55, 10);
    fillLight.position.set(-2.2, 1.5, 2.2);
    this.scene.add(fillLight);
  }

  private buildStudioStage(): void {
    // Studio floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(12, 48),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.78, metalness: 0.15 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.08;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Elevated turntable pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 1.05, 0.08, 48),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.4 }),
    );
    pedestal.position.y = -0.04;
    pedestal.receiveShadow = true;
    this.scene.add(pedestal);

    // Glowing accent ring around pedestal
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.94, 0.014, 12, 64),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 1.4,
        roughness: 0.2,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.002;
    this.scene.add(ring);
    this.pedestalRing = ring;

    // Subtle curved architectural backdrop panels
    const backdrop = new THREE.Mesh(
      new THREE.CylinderGeometry(6.5, 6.5, 5.5, 40, 1, true, Math.PI * 0.65, Math.PI * 0.7),
      new THREE.MeshStandardMaterial({
        color: '#1e293b',
        roughness: 0.85,
        side: THREE.BackSide,
      }),
    );
    backdrop.position.y = 2.6;
    this.scene.add(backdrop);
  }

  handleAction(action: string, payload?: unknown): void {
    if (action === 'set_appearance' && payload && this.rig) {
      const nextApp = payload as CharacterAppearance;
      const genderChanged = this.loadedGender !== null && nextApp.gender !== this.loadedGender;
      this.loadedGender = nextApp.gender;
      this.rig.applyAppearance(nextApp);
      if (genderChanged && this.assets) {
        void this.rig.tryAttachGlb(this.assets, nextApp.gender);
      }
    } else if (action === 'set_preview_anim' && this.rig) {
      if (
        payload === 'idle' ||
        payload === 'walk' ||
        payload === 'run' ||
        payload === 'jump' ||
        payload === null
      ) {
        this.rig.setPreviewAnimationState(payload as AvatarLocomotionState | null);
      }
    } else if (action === 'set_camera_focus' && typeof payload === 'string') {
      if (payload === 'full' || payload === 'face' || payload === 'upper' || payload === 'shoes') {
        this.focus = payload;
        this.zoomOffset = 0;
      }
    } else if (action === 'set_auto_rotate' && typeof payload === 'boolean') {
      this.autoRotate = payload;
    } else if (action === 'reset_rotation') {
      this.avatarYaw = 0;
      this.zoomOffset = 0;
    }
  }

  fixedUpdate(_fixedDt: number, _input: Readonly<InputState>): void {
    // No Rapier physics needed in studio scene
  }

  update(dt: number, input: Readonly<InputState>, _minuteOfDay: number): void {
    if (!this.rig) return;

    // Rotate character directly when dragging mouse or moving horizontal stick/keys
    if (Math.abs(input.lookX) > 0.01) {
      this.avatarYaw += input.lookX * 0.01;
    } else if (Math.abs(input.moveX) > 0.05) {
      this.avatarYaw += input.moveX * dt * 2.2;
    } else if (this.autoRotate && dt > 0) {
      this.avatarYaw += dt * 0.42;
    }

    this.rig.root.rotation.y = this.avatarYaw;
    this.rig.updateAnimation(dt, 0);

    if (this.pedestalRing) {
      this.pedestalRing.rotation.z += dt * 0.25;
    }

    // Smoothly interpolate camera toward active focus preset
    if (Math.abs(input.zoomDelta) > 0.01) {
      this.zoomOffset = THREE.MathUtils.clamp(this.zoomOffset + input.zoomDelta * 0.18, -0.5, 1.2);
    }

    const preset = CAMERA_PRESETS[this.focus];
    const lerpFactor = dt > 0 ? Math.min(1, dt * 7.5) : 1;

    this.currentTargetY = THREE.MathUtils.lerp(this.currentTargetY, preset.targetY, lerpFactor);
    this.currentDistance = THREE.MathUtils.lerp(
      this.currentDistance,
      Math.max(0.55, preset.distance + this.zoomOffset),
      lerpFactor,
    );
    this.currentPitch = THREE.MathUtils.lerp(this.currentPitch, preset.pitch, lerpFactor);
    this.currentOffsetX = THREE.MathUtils.lerp(this.currentOffsetX, preset.offsetX, lerpFactor);

    // Offset camera slightly to the right so the avatar sits cleanly left-of-center beside the customization drawer
    this.camera.position.set(
      this.currentOffsetX,
      this.currentTargetY + Math.sin(this.currentPitch) * this.currentDistance,
      Math.cos(this.currentPitch) * this.currentDistance,
    );
    this.camera.lookAt(this.currentOffsetX, this.currentTargetY, 0);
  }

  onResize(width: number, height: number): void {
    if (height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.rig?.dispose();
    this.rig = null;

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
