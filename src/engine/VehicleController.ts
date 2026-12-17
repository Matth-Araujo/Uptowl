import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { InputState } from '@/engine/InputManager';
import type { PhysicsWorld } from '@/engine/PhysicsWorld';
import type { VehicleRig } from '@/engine/vehicle/VehicleRig';
import { computeVehiclePerformance } from '@/simulation/vehicleTuning';
import type { OwnedVehicle } from '@/types/game';

/**
 * Smooth arcade driving controller powered by Rapier's DynamicRayCastVehicleController.
 * Runs strictly in the 60 FPS engine/physics loop (never writes transforms to React/Zustand).
 */
export class VehicleController {
  private readonly physics: PhysicsWorld;
  private readonly chassisBody: RAPIER.RigidBody;
  private readonly chassisCollider: RAPIER.Collider;
  private readonly vehicle: RAPIER.DynamicRayCastVehicleController;
  private readonly rig: VehicleRig;

  private config: OwnedVehicle;
  private perf: ReturnType<typeof computeVehiclePerformance>;

  private readonly worldPos = new THREE.Vector3();
  private readonly worldQuat = new THREE.Quaternion();
  private readonly forwardVec = new THREE.Vector3();
  private currentSteer = 0;
  private wheelSpinAngle = 0;
  private speedKmh = 0;
  private braking = false;

  constructor(
    physics: PhysicsWorld,
    rig: VehicleRig,
    config: OwnedVehicle,
    spawnPos: { x: number; y: number; z: number; yaw?: number },
  ) {
    this.physics = physics;
    this.rig = rig;
    this.config = config;

    const model = rig.getModelSpec();
    this.perf = computeVehiclePerformance(model, config.tuning);
    const { width, length, wheelRadius, wheelbaseHalf, trackHalf } = model.dimensions;

    const bodyDesc = physics.rapier.RigidBodyDesc.dynamic()
      .setTranslation(spawnPos.x, spawnPos.y + 0.55, spawnPos.z)
      .setLinearDamping(0.32)
      .setAngularDamping(2.8)
      .setCanSleep(false);

    if (spawnPos.yaw) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spawnPos.yaw);
      bodyDesc.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
    }

    this.chassisBody = physics.world.createRigidBody(bodyDesc);

    // Low center-of-gravity cuboid collider for crisp, flip-resistant arcade driving
    const colliderDesc = physics.rapier.ColliderDesc.cuboid(width * 0.46, 0.38, length * 0.47)
      .setTranslation(0, 0.48, 0)
      .setDensity(model.baseStats.mass / (width * length * 0.76))
      .setFriction(0.25)
      .setRestitution(0.05);
    this.chassisCollider = physics.world.createCollider(colliderDesc, this.chassisBody);

    // Rapier DynamicRayCastVehicleController
    this.vehicle = physics.world.createVehicleController(this.chassisBody);
    this.vehicle.indexUpAxis = 1;
    this.vehicle.setIndexForwardAxis = 2;

    const wheelPositions: Array<{ x: number; y: number; z: number }> = [
      { x: -trackHalf, y: 0.44, z: wheelbaseHalf }, // FL
      { x: trackHalf, y: 0.44, z: wheelbaseHalf }, // FR
      { x: -trackHalf, y: 0.44, z: -wheelbaseHalf }, // RL
      { x: trackHalf, y: 0.44, z: -wheelbaseHalf }, // RR
    ];

    const suspensionDir = { x: 0, y: -1, z: 0 };
    const axleDir = { x: -1, y: 0, z: 0 };

    wheelPositions.forEach((wp, idx) => {
      this.vehicle.addWheel(wp, suspensionDir, axleDir, 0.34, wheelRadius);
      this.vehicle.setWheelSuspensionStiffness(idx, this.perf.suspensionStiffness);
      this.vehicle.setWheelMaxSuspensionTravel(idx, 0.28);
      this.vehicle.setWheelSuspensionCompression(idx, 4.4);
      this.vehicle.setWheelSuspensionRelaxation(idx, 5.2);
      this.vehicle.setWheelFrictionSlip(idx, 3.2);
      this.vehicle.setWheelSideFrictionStiffness(idx, 1.35);
      this.vehicle.setWheelMaxSuspensionForce(idx, 22000);
    });

    this.syncRigFromBody(0, 0);
  }

  updateConfig(nextConfig: OwnedVehicle): void {
    this.config = nextConfig;
    this.rig.applyConfig(nextConfig);
    this.perf = computeVehiclePerformance(this.rig.getModelSpec(), nextConfig.tuning);
    for (let i = 0; i < 4; i++) {
      this.vehicle.setWheelSuspensionStiffness(i, this.perf.suspensionStiffness);
    }
  }

  fixedUpdate(fixedDt: number, input: Readonly<InputState>, isPlayerDriving: boolean): void {
    if (isPlayerDriving && input.rotatePressed) {
      this.resetUpright();
    }

    const throttleInput = isPlayerDriving ? -input.moveZ : 0; // W => moveZ = -1 => forward +1
    const steerInput = isPlayerDriving ? -input.moveX : 0; // A => moveX = -1 => steer left (+yaw)
    const handbrake = isPlayerDriving && input.handbrake;

    // Compute signed forward speed
    const linvel = this.chassisBody.linvel();
    const rot = this.chassisBody.rotation();
    this.worldQuat.set(rot.x, rot.y, rot.z, rot.w);
    this.forwardVec.set(0, 0, 1).applyQuaternion(this.worldQuat);

    const forwardSpeedMs =
      linvel.x * this.forwardVec.x +
      linvel.y * this.forwardVec.y +
      linvel.z * this.forwardVec.z;
    const absSpeedMs = Math.hypot(linvel.x, linvel.z);
    this.speedKmh = Math.round(absSpeedMs * 3.6);

    // Smooth speed-sensitive steering
    const maxSteer = THREE.MathUtils.lerp(0.5, 0.22, Math.min(1, this.speedKmh / 140));
    const targetSteer = steerInput * maxSteer;
    this.currentSteer = THREE.MathUtils.lerp(
      this.currentSteer,
      targetSteer,
      Math.min(1, fixedDt * 9),
    );

    const maxSpeedMs = this.perf.topSpeedKmh / 3.6;
    let engineForce = 0;
    let brakeForce = 0;
    this.braking = false;

    if (!isPlayerDriving) {
      // Gentle parking brake when player is on foot
      brakeForce = 35;
    } else if (handbrake) {
      brakeForce = this.perf.brakeForce * 1.45;
      this.braking = true;
    } else if (throttleInput > 0.05) {
      if (forwardSpeedMs < -1.2) {
        brakeForce = this.perf.brakeForce;
        this.braking = true;
      } else if (forwardSpeedMs < maxSpeedMs) {
        engineForce = this.perf.engineForce * throttleInput;
      }
    } else if (throttleInput < -0.05) {
      if (forwardSpeedMs > 1.2) {
        brakeForce = this.perf.brakeForce;
        this.braking = true;
      } else if (forwardSpeedMs > -maxSpeedMs * 0.42) {
        engineForce = this.perf.engineForce * 0.65 * throttleInput;
      }
    } else {
      // Natural coasting drag
      brakeForce = 4;
    }

    // AWD drive distribution for fun, responsive arcade control
    for (let i = 0; i < 4; i++) {
      this.vehicle.setWheelEngineForce(i, engineForce * 0.5);
      this.vehicle.setWheelBrake(i, brakeForce);
    }
    this.vehicle.setWheelSteering(0, this.currentSteer);
    this.vehicle.setWheelSteering(1, this.currentSteer);

    this.vehicle.updateVehicle(fixedDt);

    const wheelRadius = this.rig.getModelSpec().dimensions.wheelRadius;
    this.wheelSpinAngle += (forwardSpeedMs / Math.max(0.2, wheelRadius)) * fixedDt;
  }

  syncRigFromBody(_dt: number, nightLightsFactor: number): void {
    const t = this.chassisBody.translation();
    const r = this.chassisBody.rotation();
    this.worldPos.set(t.x, t.y, t.z);
    this.worldQuat.set(r.x, r.y, r.z, r.w);

    this.rig.root.position.copy(this.worldPos);
    this.rig.root.quaternion.copy(this.worldQuat);
    this.rig.updateVisuals(this.currentSteer, this.wheelSpinAngle, this.braking, nightLightsFactor);
    this.rig.updateContactShadow(this.worldPos.y, 0);
  }

  resetUpright(): void {
    const pos = this.chassisBody.translation();
    const yaw = this.getYaw();
    const upright = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    this.chassisBody.setTranslation({ x: pos.x, y: Math.max(0.7, pos.y + 0.6), z: pos.z }, true);
    this.chassisBody.setRotation(
      { x: upright.x, y: upright.y, z: upright.z, w: upright.w },
      true,
    );
    this.chassisBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.chassisBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  teleport(x: number, y: number, z: number, yaw: number = 0): void {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    this.chassisBody.setTranslation({ x, y: y + 0.6, z }, true);
    this.chassisBody.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    this.chassisBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.chassisBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.syncRigFromBody(0, 0);
  }

  getPosition(): THREE.Vector3 {
    return this.worldPos;
  }

  getYaw(): number {
    const euler = new THREE.Euler().setFromQuaternion(this.worldQuat, 'YXZ');
    return euler.y;
  }

  getSpeedKmh(): number {
    return this.speedKmh;
  }

  getChassisCollider(): RAPIER.Collider {
    return this.chassisCollider;
  }

  getConfig(): OwnedVehicle {
    return this.config;
  }

  dispose(): void {
    this.physics.world.removeVehicleController(this.vehicle);
    this.physics.removeBody(this.chassisBody);
  }
}
