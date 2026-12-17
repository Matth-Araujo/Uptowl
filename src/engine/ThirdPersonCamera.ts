import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { InputState } from '@/engine/InputManager';
import type { PhysicsWorld } from '@/engine/PhysicsWorld';
import { expDamp } from '@/simulation/cameraMath';

export interface ThirdPersonCameraOptions {
  minDistance?: number;
  maxDistance?: number;
  defaultDistance?: number;
  pivotHeight?: number;
  collisionPadding?: number;
}

/**
 * Reusable third-person spring-arm camera with Rapier raycast obstacle avoidance.
 * Prevents the camera from ever clipping through walls, glass panels or furniture.
 */
export class ThirdPersonCamera {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly physics: PhysicsWorld;
  private readonly minDistance: number;
  private readonly maxDistance: number;
  private readonly pivotHeight: number;
  private readonly collisionPadding: number;

  private yaw = 0;
  private pitch = 0.28;
  private targetYaw = 0;
  private targetPitch = 0.28;
  private desiredDistance: number;
  private currentDistance: number;
  private readonly smoothPivot = new THREE.Vector3();
  private initialized = false;

  constructor(
    camera: THREE.PerspectiveCamera,
    physics: PhysicsWorld,
    options?: ThirdPersonCameraOptions,
  ) {
    this.camera = camera;
    this.physics = physics;
    this.minDistance = options?.minDistance ?? 1.1;
    this.maxDistance = options?.maxDistance ?? 7.5;
    this.desiredDistance = options?.defaultDistance ?? 4.6;
    this.currentDistance = this.desiredDistance;
    this.pivotHeight = options?.pivotHeight ?? 1.48;
    this.collisionPadding = options?.collisionPadding ?? 0.28;
  }

  getYaw(): number {
    return this.yaw;
  }

  setAngles(yaw: number, pitch: number): void {
    const clampedPitch = THREE.MathUtils.clamp(pitch, -0.15, 1.15);
    this.yaw = yaw;
    this.pitch = clampedPitch;
    this.targetYaw = yaw;
    this.targetPitch = clampedPitch;
  }

  update(
    dt: number,
    input: Readonly<InputState>,
    targetFeetPosition: THREE.Vector3,
    excludeCollider?: RAPIER.Collider,
  ): void {
    const yawSens = input.isPointerLocked ? 0.0028 : 0.0062;
    const pitchSens = input.isPointerLocked ? 0.0023 : 0.005;

    this.targetYaw -= input.lookX * yawSens;
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + input.lookY * pitchSens, -0.12, 1.12);

    if (dt > 0) {
      this.yaw = expDamp(this.yaw, this.targetYaw, 18, dt);
      this.pitch = expDamp(this.pitch, this.targetPitch, 18, dt);
    }

    this.desiredDistance = THREE.MathUtils.clamp(
      this.desiredDistance + input.zoomDelta * 0.45,
      this.minDistance,
      this.maxDistance,
    );

    const targetPivotX = targetFeetPosition.x;
    const targetPivotY = targetFeetPosition.y + this.pivotHeight;
    const targetPivotZ = targetFeetPosition.z;

    if (!this.initialized) {
      this.smoothPivot.set(targetPivotX, targetPivotY, targetPivotZ);
      this.initialized = true;
    } else if (dt > 0) {
      this.smoothPivot.x = expDamp(this.smoothPivot.x, targetPivotX, 14, dt);
      this.smoothPivot.y = expDamp(this.smoothPivot.y, targetPivotY, 14, dt);
      this.smoothPivot.z = expDamp(this.smoothPivot.z, targetPivotZ, 14, dt);
    }

    // Compute unit ray direction from character pivot toward ideal camera location
    const cosPitch = Math.cos(this.pitch);
    const dirX = Math.sin(this.yaw) * cosPitch;
    const dirY = Math.sin(this.pitch);
    const dirZ = Math.cos(this.yaw) * cosPitch;

    let allowedDistance = this.desiredDistance;

    // Rapier raycast check against walls, ceiling & furniture (excluding player's own collider)
    const ray = new this.physics.rapier.Ray(
      { x: this.smoothPivot.x, y: this.smoothPivot.y, z: this.smoothPivot.z },
      { x: dirX, y: dirY, z: dirZ },
    );

    const hit = this.physics.world.castRay(
      ray,
      this.desiredDistance + this.collisionPadding,
      true,
      undefined,
      undefined,
      excludeCollider,
    );

    if (hit !== null) {
      const hitDist = hit.timeOfImpact;
      allowedDistance = Math.max(0.55, hitDist - this.collisionPadding);
    }

    // Retract rapidly when hitting a wall, extend smoothly when space opens up
    if (dt > 0) {
      const distLambda = allowedDistance < this.currentDistance ? 26 : 8;
      this.currentDistance = expDamp(this.currentDistance, allowedDistance, distLambda, dt);
    } else {
      this.currentDistance = allowedDistance;
    }

    this.camera.position.set(
      this.smoothPivot.x + dirX * this.currentDistance,
      Math.max(0.25, this.smoothPivot.y + dirY * this.currentDistance),
      this.smoothPivot.z + dirZ * this.currentDistance,
    );
    this.camera.lookAt(this.smoothPivot);
  }
}
