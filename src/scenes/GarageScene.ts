import * as THREE from 'three';
import type { InputState } from '@/engine/InputManager';
import type { SceneContext, SceneController } from '@/engine/SceneController';
import { VehicleRig } from '@/engine/vehicle/VehicleRig';
import { useGameStore } from '@/store/useGameStore';
import type { OwnedVehicle } from '@/types/game';

export type GarageCameraFocus = 'overview' | 'front' | 'rear' | 'wheels';

interface GarageCamPreset {
  yaw: number;
  pitch: number;
  distance: number;
  targetY: number;
}

const GARAGE_CAM_PRESETS: Record<GarageCameraFocus, GarageCamPreset> = {
  overview: { yaw: 0.72, pitch: 0.28, distance: 6.2, targetY: 0.85 },
  front: { yaw: 0.12, pitch: 0.2, distance: 5.0, targetY: 0.8 },
  rear: { yaw: Math.PI - 0.14, pitch: 0.18, distance: 4.4, targetY: 0.75 },
  wheels: { yaw: Math.PI * 0.5, pitch: 0.14, distance: 4.5, targetY: 0.55 },
};

/**
 * Phase 4 Luxury Underground Penthouse Garage & Customization Studio:
 * - Reflective epoxy showroom floor, overhead LED light bars and rotating turntable
 * - Live 3D preview of paint, finish, wheels, window tint, underglow neon, spoilers, plate & interior
 */
export class GarageScene implements SceneController {
  public readonly id = 'garage' as const;
  public readonly scene = new THREE.Scene();
  public readonly camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 80);

  private vehicleRig: VehicleRig | null = null;
  private turntableRing: THREE.Mesh | null = null;

  private camYaw = GARAGE_CAM_PRESETS.overview.yaw;
  private camPitch = GARAGE_CAM_PRESETS.overview.pitch;
  private camDistance = GARAGE_CAM_PRESETS.overview.distance;
  private camTargetY = GARAGE_CAM_PRESETS.overview.targetY;

  private targetYaw = this.camYaw;
  private targetPitch = this.camPitch;
  private targetDistance = this.camDistance;
  private targetY = this.camTargetY;

  private autoRotate = true;
  private carSpinYaw = 0.2;

  async init(_ctx: SceneContext): Promise<void> {
    this.scene.background = new THREE.Color('#090d16');
    this.scene.fog = new THREE.Fog('#090d16', 14, 34);

    this.setupLighting();
    this.buildShowroomBay();

    const activeCar = useGameStore.getState().ensureStarterVehicle();
    this.vehicleRig = new VehicleRig(activeCar);
    this.vehicleRig.root.position.set(0, 0.06, 0);
    this.scene.add(this.vehicleRig.root);
    useGameStore.getState().setCurrentDistrictLabel('Garagem Privativa · Torre Solaria');
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#0f172a', 0.75);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#ffffff', 2.0);
    key.position.set(4, 8, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -6;
    key.shadow.camera.right = 6;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -6;
    this.scene.add(key);

    const rimCyan = new THREE.DirectionalLight('#38bdf8', 1.25);
    rimCyan.position.set(-5, 4, -5);
    this.scene.add(rimCyan);

    const warmFill = new THREE.PointLight('#fda4af', 0.7, 16);
    warmFill.position.set(4.5, 2.6, -4);
    this.scene.add(warmFill);
  }

  private buildShowroomBay(): void {
    // Sleek dark epoxy garage floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 48),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.28, metalness: 0.35 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Circular vehicle turntable pad
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(3.3, 3.5, 0.08, 48),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.22, metalness: 0.55 }),
    );
    pad.position.y = 0.02;
    pad.receiveShadow = true;
    this.scene.add(pad);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.35, 0.035, 10, 64),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 1.4,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.065;
    this.scene.add(ring);
    this.turntableRing = ring;

    // Overhead showroom LED strips
    const ledMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#e0f2fe',
      emissiveIntensity: 1.8,
    });
    for (const z of [-2.4, 0, 2.4]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.08, 0.18), ledMat);
      bar.position.set(0, 4.4, z);
      this.scene.add(bar);
    }

    // Garage perimeter architectural columns
    const colMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 });
    for (const [cx, cz] of [
      [-7.5, -6.5],
      [7.5, -6.5],
      [-7.5, 6.5],
      [7.5, 6.5],
    ] as const) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 0.9), colMat);
      col.position.set(cx, 2.6, cz);
      this.scene.add(col);
    }
  }

  handleAction(action: string, payload?: unknown): void {
    if (action === 'set_vehicle' && payload && this.vehicleRig) {
      this.vehicleRig.applyConfig(payload as OwnedVehicle);
    } else if (action === 'set_garage_focus' && typeof payload === 'string') {
      const preset = GARAGE_CAM_PRESETS[payload as GarageCameraFocus];
      if (preset) {
        this.targetYaw = preset.yaw;
        this.targetPitch = preset.pitch;
        this.targetDistance = preset.distance;
        this.targetY = preset.targetY;
        if (payload === 'rear') {
          // Stop spin briefly so user can inspect custom license plate & spoiler clearly
          this.carSpinYaw = 0;
          this.autoRotate = false;
        }
      }
    } else if (action === 'set_auto_rotate' && typeof payload === 'boolean') {
      this.autoRotate = payload;
    }
  }

  fixedUpdate(_fixedDt: number, _input: Readonly<InputState>): void {
    // Static showroom preview
  }

  update(dt: number, input: Readonly<InputState>, _minuteOfDay: number): void {
    if (Math.abs(input.lookX) > 0.01 || Math.abs(input.lookY) > 0.01) {
      this.targetYaw -= input.lookX * 0.008;
      this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + input.lookY * 0.006, 0.08, 1.05);
    }
    if (Math.abs(input.zoomDelta) > 0.01) {
      this.targetDistance = THREE.MathUtils.clamp(
        this.targetDistance + input.zoomDelta * 0.45,
        3.2,
        10.5,
      );
    }

    if (this.autoRotate && dt > 0) {
      this.carSpinYaw += dt * 0.34;
    }

    if (this.vehicleRig) {
      this.vehicleRig.root.rotation.y = this.carSpinYaw;
      this.vehicleRig.updateVisuals(0, 0, false, 0.85);
    }
    if (this.turntableRing) {
      this.turntableRing.rotation.z += dt * 0.2;
    }

    const alpha = dt > 0 ? Math.min(1, dt * 8) : 1;
    this.camYaw = THREE.MathUtils.lerp(this.camYaw, this.targetYaw, alpha);
    this.camPitch = THREE.MathUtils.lerp(this.camPitch, this.targetPitch, alpha);
    this.camDistance = THREE.MathUtils.lerp(this.camDistance, this.targetDistance, alpha);
    this.camTargetY = THREE.MathUtils.lerp(this.camTargetY, this.targetY, alpha);

    // Slight horizontal offset so car sits cleanly beside the customization drawer
    const offsetX = 0.85;
    const horiz = Math.cos(this.camPitch) * this.camDistance;
    this.camera.position.set(
      offsetX + Math.sin(this.camYaw) * horiz,
      this.camTargetY + Math.sin(this.camPitch) * this.camDistance,
      Math.cos(this.camYaw) * horiz,
    );
    this.camera.lookAt(offsetX * 0.4, this.camTargetY, 0);
  }

  onResize(width: number, height: number): void {
    if (height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.vehicleRig?.dispose();
    this.vehicleRig = null;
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
