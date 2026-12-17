import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { InputState } from '@/engine/InputManager';
import type { PhysicsWorld } from '@/engine/PhysicsWorld';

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
    this.yaw = yaw;
    this.pitch = THREE.MathUtils.clamp(pitch, -0.15, 1.15);
  }

  update(
    dt: number,
    input: Readonly<InputState>,
    targetFeetPosition: THREE.Vector3,
    excludeCollider?: RAPIER.Collider,
  ): void {
    this.yaw -= input.lookX * 0.0065;
    this.pitch = THREE.MathUtils.clamp(this.pitch + input.lookY * 0.0052, -0.12, 1.12);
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
    } else {
      const followAlpha = dt > 0 ? Math.min(1, dt * 14) : 1;
      this.smoothPivot.x = THREE.MathUtils.lerp(this.smoothPivot.x, targetPivotX, followAlpha);
      this.smoothPivot.y = THREE.MathUtils.lerp(this.smoothPivot.y, targetPivotY, followAlpha);
      this.smoothPivot.z = THREE.MathUtils.lerp(this.smoothPivot.z, targetPivotZ, followAlpha);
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
    if (allowedDistance < this.currentDistance) {
      this.currentDistance = THREE.MathUtils.lerp(
        this.currentDistance,
        allowedDistance,
        dt > 0 ? Math.min(1, dt * 24) : 1,
      );
    } else {
      this.currentDistance = THREE.MathUtils.lerp(
        this.currentDistance,
        allowedDistance,
        dt > 0 ? Math.min(1, dt * 8) : 1,
      );
    }

    this.camera.position.set(
      this.smoothPivot.x + dirX * this.currentDistance,
      Math.max(0.25, this.smoothPivot.y + dirY * this.currentDistance),
      this.smoothPivot.z + dirZ * this.currentDistance,
    );
    this.camera.lookAt(this.smoothPivot);
  }
}
