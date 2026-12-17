import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { InputState } from '@/engine/InputManager';
import type { PhysicsWorld } from '@/engine/PhysicsWorld';
import { expDamp, expDampAngle } from '@/simulation/cameraMath';

const CAPSULE_RADIUS = 0.28;
const CAPSULE_HALF_HEIGHT = 0.56;
/** Offset from feet (y = 0) to capsule center */
const CENTER_Y_OFFSET = CAPSULE_RADIUS + CAPSULE_HALF_HEIGHT;
const GRAVITY = -18.5;
const WALK_SPEED = 3.9;
const SPRINT_SPEED = 6.8;
const JUMP_SPEED = 6.2;
const COYOTE_TIME = 0.12;
const JUMP_BUFFER_TIME = 0.1;

/**
 * Reusable third-person character controller backed by Rapier's KinematicCharacterController.
 * Shared across the Penthouse (Phase 2), Open City (Phase 3A+) and Interiors (Phase 3B+).
 * Runs strictly at 60 FPS inside the physics step — never writes to React or Zustand.
 */
export class CharacterController {
  private readonly physics: PhysicsWorld;
  private readonly body: RAPIER.RigidBody;
  private readonly collider: RAPIER.Collider;
  private readonly controller: RAPIER.KinematicCharacterController;

  private readonly feetPosition = new THREE.Vector3();
  private velX = 0;
  private velZ = 0;
  private verticalVelocity = 0;
  private grounded = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private facingYaw = Math.PI;
  private speedNormalized = 0;

  constructor(physics: PhysicsWorld, startPosition: { x: number; y: number; z: number }) {
    this.physics = physics;

    const bodyDesc = physics.rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(
      startPosition.x,
      startPosition.y + CENTER_Y_OFFSET,
      startPosition.z,
    );
    this.body = physics.world.createRigidBody(bodyDesc);

    const colliderDesc = physics.rapier.ColliderDesc.capsule(CAPSULE_HALF_HEIGHT, CAPSULE_RADIUS);
    this.collider = physics.world.createCollider(colliderDesc, this.body);

    this.controller = physics.world.createCharacterController(0.03);
    this.controller.setUp({ x: 0, y: 1, z: 0 });
    this.controller.setSlideEnabled(true);
    this.controller.enableAutostep(0.35, 0.22, true);
    this.controller.enableSnapToGround(0.35);
    this.controller.setMaxSlopeClimbAngle((45 * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((50 * Math.PI) / 180);

    this.feetPosition.set(startPosition.x, startPosition.y, startPosition.z);
  }

  fixedUpdate(fixedDt: number, input: Readonly<InputState>, cameraYaw: number): void {
    const moveMag = Math.hypot(input.moveX, input.moveZ);
    let targetVelX = 0;
    let targetVelZ = 0;

    if (moveMag > 0.01) {
      const speed = input.sprint ? SPRINT_SPEED : WALK_SPEED;
      const forwardX = -Math.sin(cameraYaw);
      const forwardZ = -Math.cos(cameraYaw);
      const rightX = Math.cos(cameraYaw);
      const rightZ = -Math.sin(cameraYaw);

      const dirX = rightX * input.moveX + forwardX * -input.moveZ;
      const dirZ = rightZ * input.moveX + forwardZ * -input.moveZ;
      const dirLen = Math.hypot(dirX, dirZ);

      if (dirLen > 0.001) {
        const nx = dirX / dirLen;
        const nz = dirZ / dirLen;
        const clampedMag = Math.min(1, moveMag);
        targetVelX = nx * speed * clampedMag;
        targetVelZ = nz * speed * clampedMag;

        // Smoothly rotate facing direction with exponential damping
        const targetYaw = Math.atan2(nx, nz);
        this.facingYaw = expDampAngle(this.facingYaw, targetYaw, 14, fixedDt);
      }
    }

    // Smooth horizontal acceleration & deceleration (weightier feel)
    const hasInput = moveMag > 0.01;
    const accelLambda = this.grounded ? (hasInput ? 13 : 16) : hasInput ? 5 : 2.5;
    this.velX = expDamp(this.velX, targetVelX, accelLambda, fixedDt);
    this.velZ = expDamp(this.velZ, targetVelZ, accelLambda, fixedDt);

    const horizSpeed = Math.hypot(this.velX, this.velZ);
    this.speedNormalized = horizSpeed > 0.06 ? Math.min(1, horizSpeed / SPRINT_SPEED) : 0;

    // Coyote time + jump buffering for crisp, responsive jumps
    if (this.grounded) {
      this.coyoteTimer = COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - fixedDt);
    }

    if (input.jumpPressed) {
      this.jumpBufferTimer = JUMP_BUFFER_TIME;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - fixedDt);
    }

    if (this.coyoteTimer > 0 && this.jumpBufferTimer > 0) {
      this.verticalVelocity = JUMP_SPEED;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
    } else {
      this.verticalVelocity = Math.max(-25, this.verticalVelocity + GRAVITY * fixedDt);
    }

    const desiredTranslation = {
      x: this.velX * fixedDt,
      y: this.verticalVelocity * fixedDt,
      z: this.velZ * fixedDt,
    };

    this.controller.computeColliderMovement(this.collider, desiredTranslation);
    const corrected = this.controller.computedMovement();
    this.grounded = this.controller.computedGrounded();

    if (this.grounded && this.verticalVelocity < 0) {
      this.verticalVelocity = -0.5;
    }

    const current = this.body.translation();
    const nextX = current.x + corrected.x;
    const nextY = current.y + corrected.y;
    const nextZ = current.z + corrected.z;

    this.body.setNextKinematicTranslation({ x: nextX, y: nextY, z: nextZ });
    this.feetPosition.set(nextX, nextY - CENTER_Y_OFFSET, nextZ);
  }

  teleport(x: number, y: number, z: number): void {
    this.velX = 0;
    this.velZ = 0;
    this.verticalVelocity = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.speedNormalized = 0;
    this.body.setTranslation({ x, y: y + CENTER_Y_OFFSET, z }, true);
    this.body.setNextKinematicTranslation({ x, y: y + CENTER_Y_OFFSET, z });
    this.feetPosition.set(x, y, z);
  }

  getFeetPosition(): THREE.Vector3 {
    return this.feetPosition;
  }

  getYaw(): number {
    return this.facingYaw;
  }

  getSpeedNormalized(): number {
    return this.speedNormalized;
  }

  getCollider(): RAPIER.Collider {
    return this.collider;
  }

  isGrounded(): boolean {
    return this.grounded;
  }

  dispose(): void {
    this.physics.world.removeCharacterController(this.controller);
    this.physics.removeBody(this.body);
  }
}
