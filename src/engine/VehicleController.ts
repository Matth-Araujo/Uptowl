import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { InputState } from '@/engine/InputManager';
import type { PhysicsWorld } from '@/engine/PhysicsWorld';
import type { VehicleRig } from '@/engine/vehicle/VehicleRig';
import { expDamp } from '@/simulation/cameraMath';
import {
  computeAntiRollForce,
  computeMaxSteerAngle,
  computeTorqueCurveMultiplier,
  computeWheelGrip,
  distributeAwdForce,
  DRIVETRAIN_FORCE_SCALE,
  getVehicleChassisTuning,
  type VehicleChassisTuning,
} from '@/simulation/vehiclePhysics';
import { computeVehiclePerformance } from '@/simulation/vehicleTuning';
import type { OwnedVehicle } from '@/types/game';

/**
 * Calibrated arcade-realistic driving controller powered by Rapier's DynamicRayCastVehicleController.
 * Features:
 * - Exact chassis mass & per-body-style center of gravity / angular damping
 * - Torque curve & properly normalized rear-biased AWD force split (sum = 1.0x)
 * - Front & rear anti-roll bars for natural corner lean without flipping
 * - Rear-only handbrake drift with smooth grip transitions & gentle counter-steer assist
 * - Live visual wheel suspension travel synced from Rapier's raycast lengths
 *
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
  private chassisTuning: VehicleChassisTuning;
  private readonly wheelHardPoints: Array<{ x: number; y: number; z: number }>;
  private readonly wheelLocalYs: [number, number, number, number];
  private readonly massKg: number;

  // Scratch vectors to avoid per-frame GC allocations at 60 FPS
  private readonly worldPos = new THREE.Vector3();
  private readonly worldQuat = new THREE.Quaternion();
  private readonly forwardVec = new THREE.Vector3();
  private readonly rightVec = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3();
  private readonly pointScratchL = new THREE.Vector3();
  private readonly pointScratchR = new THREE.Vector3();
  private readonly eulerScratch = new THREE.Euler(0, 0, 0, 'YXZ');

  private currentSteer = 0;
  private driftBlend = 0;
  private wheelSpinAngle = 0;
  private speedKmh = 0;
  private lateralSpeedMs = 0;
  private braking = false;
  private drifting = false;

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
    this.massKg = model.baseStats.mass;
    this.chassisTuning = getVehicleChassisTuning(model.bodyStyle, this.massKg);
    const { width, length, wheelRadius, wheelbaseHalf, trackHalf } = model.dimensions;

    const bodyDesc = physics.rapier.RigidBodyDesc.dynamic()
      .setTranslation(spawnPos.x, spawnPos.y + 0.55, spawnPos.z)
      .setLinearDamping(this.chassisTuning.linearDamping)
      .setAngularDamping(this.chassisTuning.angularDamping)
      .setCanSleep(false);

    if (spawnPos.yaw) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spawnPos.yaw);
      bodyDesc.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
    }

    this.chassisBody = physics.world.createRigidBody(bodyDesc);

    // Calibrated low center-of-gravity cuboid collider with exact catalog mass
    const colliderDesc = physics.rapier.ColliderDesc.cuboid(width * 0.46, 0.36, length * 0.47)
      .setTranslation(0, this.chassisTuning.cogOffsetY, 0)
      .setMass(this.massKg)
      .setFriction(0.32)
      .setRestitution(0.08);
    this.chassisCollider = physics.world.createCollider(colliderDesc, this.chassisBody);

    // Rapier DynamicRayCastVehicleController
    this.vehicle = physics.world.createVehicleController(this.chassisBody);
    this.vehicle.indexUpAxis = 1;
    this.vehicle.setIndexForwardAxis = 2;

    const hardPointY = wheelRadius + 0.14;
    this.wheelHardPoints = [
      { x: -trackHalf, y: hardPointY, z: wheelbaseHalf }, // 0: FL
      { x: trackHalf, y: hardPointY, z: wheelbaseHalf }, // 1: FR
      { x: -trackHalf, y: hardPointY, z: -wheelbaseHalf }, // 2: RL
      { x: trackHalf, y: hardPointY, z: -wheelbaseHalf }, // 3: RR
    ];
    this.wheelLocalYs = [wheelRadius, wheelRadius, wheelRadius, wheelRadius];

    const suspensionDir = { x: 0, y: -1, z: 0 };
    const axleDir = { x: -1, y: 0, z: 0 };
    const baseGrip = computeWheelGrip(0);

    this.wheelHardPoints.forEach((wp, idx) => {
      const isFront = idx < 2;
      this.vehicle.addWheel(wp, suspensionDir, axleDir, this.chassisTuning.restLength, wheelRadius);
      this.vehicle.setWheelSuspensionStiffness(idx, this.perf.suspensionStiffness);
      this.vehicle.setWheelMaxSuspensionTravel(idx, this.chassisTuning.maxTravel);
      this.vehicle.setWheelSuspensionCompression(idx, this.chassisTuning.suspensionCompression);
      this.vehicle.setWheelSuspensionRelaxation(idx, this.chassisTuning.suspensionRelaxation);
      this.vehicle.setWheelFrictionSlip(
        idx,
        isFront ? baseGrip.frontFrictionSlip : baseGrip.rearFrictionSlip,
      );
      this.vehicle.setWheelSideFrictionStiffness(
        idx,
        isFront ? baseGrip.frontSideStiffness : baseGrip.rearSideStiffness,
      );
      this.vehicle.setWheelMaxSuspensionForce(idx, this.chassisTuning.maxSuspensionForce);
    });

    this.syncRigFromBody(0, 0);
  }

  updateConfig(nextConfig: OwnedVehicle): void {
    this.config = nextConfig;
    this.rig.applyConfig(nextConfig);
    const model = this.rig.getModelSpec();
    this.perf = computeVehiclePerformance(model, nextConfig.tuning);
    this.chassisTuning = getVehicleChassisTuning(model.bodyStyle, model.baseStats.mass);
    this.chassisBody.setAngularDamping(this.chassisTuning.angularDamping);
    this.chassisBody.setLinearDamping(this.chassisTuning.linearDamping);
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

    // Basis vectors & velocity decomposition in chassis frame
    const t = this.chassisBody.translation();
    const rot = this.chassisBody.rotation();
    const linvel = this.chassisBody.linvel();
    this.worldPos.set(t.x, t.y, t.z);
    this.worldQuat.set(rot.x, rot.y, rot.z, rot.w);
    this.forwardVec.set(0, 0, 1).applyQuaternion(this.worldQuat);
    this.rightVec.set(1, 0, 0).applyQuaternion(this.worldQuat);
    this.upVec.set(0, 1, 0).applyQuaternion(this.worldQuat);

    const forwardSpeedMs =
      linvel.x * this.forwardVec.x +
      linvel.y * this.forwardVec.y +
      linvel.z * this.forwardVec.z;
    this.lateralSpeedMs =
      linvel.x * this.rightVec.x +
      linvel.y * this.rightVec.y +
      linvel.z * this.rightVec.z;
    const absSpeedMs = Math.hypot(linvel.x, linvel.z);
    this.speedKmh = Math.round(absSpeedMs * 3.6);

    // Smooth handbrake drift blend (fast engage, progressive recovery so the tail catches cleanly)
    const targetDrift = handbrake && absSpeedMs > 3.5 ? 1 : 0;
    const driftLambda = targetDrift > this.driftBlend ? 12 : 5.2;
    this.driftBlend = expDamp(this.driftBlend, targetDrift, driftLambda, fixedDt);
    this.drifting = (this.driftBlend > 0.25 || Math.abs(this.lateralSpeedMs) > 4.2) && absSpeedMs > 5;

    // Apply dynamic front/rear tire grip
    const grip = computeWheelGrip(this.driftBlend);
    for (let i = 0; i < 4; i++) {
      const isFront = i < 2;
      this.vehicle.setWheelFrictionSlip(
        i,
        isFront ? grip.frontFrictionSlip : grip.rearFrictionSlip,
      );
      this.vehicle.setWheelSideFrictionStiffness(
        i,
        isFront ? grip.frontSideStiffness : grip.rearSideStiffness,
      );
    }

    // Speed-sensitive steering with subtle counter-steer stability assist during slides
    const maxSteer = computeMaxSteerAngle(this.speedKmh, this.driftBlend);
    let targetSteer = steerInput * maxSteer;
    if (this.drifting && forwardSpeedMs > 3 && Math.abs(steerInput) < 0.2) {
      const assist = THREE.MathUtils.clamp(-this.lateralSpeedMs * 0.022, -0.14, 0.14);
      targetSteer = THREE.MathUtils.clamp(targetSteer + assist, -maxSteer, maxSteer);
    }
    const steerLambda = Math.abs(steerInput) > 0.05 ? 10.5 : 13.0;
    this.currentSteer = expDamp(this.currentSteer, targetSteer, steerLambda, fixedDt);

    // Engine torque curve & braking (rear-only for handbrake drift!)
    const maxSpeedMs = this.perf.topSpeedKmh / 3.6;
    const speedRatio = Math.abs(forwardSpeedMs) / Math.max(1, maxSpeedMs);
    const ratedTotalForce = this.perf.engineForce * DRIVETRAIN_FORCE_SCALE;

    let totalEngineForce = 0;
    let frontBrake = 0;
    let rearBrake = 0;
    this.braking = false;

    if (!isPlayerDriving) {
      frontBrake = 38;
      rearBrake = 45;
    } else if (handbrake) {
      // Handbrake locks/slows ONLY the rear axle so front wheels retain crisp steering authority
      frontBrake = 0;
      rearBrake = this.perf.brakeForce * 1.15;
      this.braking = true;
      // Allow slight power-slide throttle when holding W + Space together
      if (throttleInput > 0.05 && forwardSpeedMs < maxSpeedMs * 0.9) {
        totalEngineForce = ratedTotalForce * 0.42 * throttleInput * computeTorqueCurveMultiplier(speedRatio);
      }
    } else if (throttleInput > 0.05) {
      if (forwardSpeedMs < -1.2) {
        frontBrake = this.perf.brakeForce * 1.1;
        rearBrake = this.perf.brakeForce * 0.75;
        this.braking = true;
      } else {
        const torqueMult = computeTorqueCurveMultiplier(speedRatio);
        totalEngineForce = ratedTotalForce * throttleInput * torqueMult;
      }
    } else if (throttleInput < -0.05) {
      if (forwardSpeedMs > 1.2) {
        frontBrake = this.perf.brakeForce * 1.15;
        rearBrake = this.perf.brakeForce * 0.72;
        this.braking = true;
      } else if (forwardSpeedMs > -maxSpeedMs * 0.42) {
        const revRatio = Math.abs(forwardSpeedMs) / Math.max(1, maxSpeedMs * 0.42);
        totalEngineForce = ratedTotalForce * 0.62 * throttleInput * computeTorqueCurveMultiplier(revRatio);
      }
    } else {
      // Gentle engine braking / coasting drag
      frontBrake = 2.5;
      rearBrake = 3.5;
    }

    // Normalized AWD distribution (sum strictly equals totalEngineForce)
    const split = distributeAwdForce(
      totalEngineForce,
      this.chassisTuning.frontDriveRatio,
      this.chassisTuning.rearDriveRatio,
    );

    this.vehicle.setWheelEngineForce(0, split.frontPerWheel);
    this.vehicle.setWheelEngineForce(1, split.frontPerWheel);
    this.vehicle.setWheelEngineForce(2, handbrake ? 0 : split.rearPerWheel);
    this.vehicle.setWheelEngineForce(3, handbrake ? 0 : split.rearPerWheel);

    this.vehicle.setWheelBrake(0, frontBrake);
    this.vehicle.setWheelBrake(1, frontBrake);
    this.vehicle.setWheelBrake(2, rearBrake);
    this.vehicle.setWheelBrake(3, rearBrake);

    this.vehicle.setWheelSteering(0, this.currentSteer);
    this.vehicle.setWheelSteering(1, this.currentSteer);

    this.vehicle.updateVehicle(fixedDt);

    // Apply front & rear anti-roll bar impulses to stabilize body roll without killing lean feel
    this.applyAntiRollAxle(0, 1, fixedDt);
    this.applyAntiRollAxle(2, 3, fixedDt);

    const wheelRadius = this.rig.getModelSpec().dimensions.wheelRadius;
    this.wheelSpinAngle += (forwardSpeedMs / Math.max(0.2, wheelRadius)) * fixedDt;
  }

  private applyAntiRollAxle(leftIdx: number, rightIdx: number, fixedDt: number): void {
    const leftGrounded = this.vehicle.wheelIsInContact(leftIdx);
    const rightGrounded = this.vehicle.wheelIsInContact(rightIdx);
    if (!leftGrounded && !rightGrounded) return;

    const restLen = this.chassisTuning.restLength;
    const lenL = this.vehicle.wheelSuspensionLength(leftIdx) ?? restLen;
    const lenR = this.vehicle.wheelSuspensionLength(rightIdx) ?? restLen;
    const maxForce = this.massKg * 8.5;

    const force = computeAntiRollForce(
      lenL,
      lenR,
      restLen,
      this.chassisTuning.antiRollStiffness,
      maxForce,
      leftGrounded,
      rightGrounded,
    );
    if (Math.abs(force) < 1) return;

    const impulseMag = force * fixedDt;
    const hpL = this.wheelHardPoints[leftIdx]!;
    const hpR = this.wheelHardPoints[rightIdx]!;

    if (leftGrounded) {
      this.pointScratchL.set(hpL.x, hpL.y, hpL.z).applyQuaternion(this.worldQuat).add(this.worldPos);
      this.chassisBody.applyImpulseAtPoint(
        {
          x: this.upVec.x * impulseMag,
          y: this.upVec.y * impulseMag,
          z: this.upVec.z * impulseMag,
        },
        { x: this.pointScratchL.x, y: this.pointScratchL.y, z: this.pointScratchL.z },
        true,
      );
    }

    if (rightGrounded) {
      this.pointScratchR.set(hpR.x, hpR.y, hpR.z).applyQuaternion(this.worldQuat).add(this.worldPos);
      this.chassisBody.applyImpulseAtPoint(
        {
          x: -this.upVec.x * impulseMag,
          y: -this.upVec.y * impulseMag,
          z: -this.upVec.z * impulseMag,
        },
        { x: this.pointScratchR.x, y: this.pointScratchR.y, z: this.pointScratchR.z },
        true,
      );
    }
  }

  syncRigFromBody(_dt: number, nightLightsFactor: number): void {
    const t = this.chassisBody.translation();
    const r = this.chassisBody.rotation();
    this.worldPos.set(t.x, t.y, t.z);
    this.worldQuat.set(r.x, r.y, r.z, r.w);

    // Sync live visual wheel vertical travel from Rapier's suspension raycast lengths
    // Wheel hub sits exactly at (hardPointY - suspensionLength) in local chassis space
    const wheelRadius = this.rig.getModelSpec().dimensions.wheelRadius;
    const minY = wheelRadius - 0.18;
    const maxY = wheelRadius + 0.18;
    for (let i = 0; i < 4; i++) {
      const hpY = this.wheelHardPoints[i]!.y;
      const suspLen = this.vehicle.wheelSuspensionLength(i) ?? this.chassisTuning.restLength;
      this.wheelLocalYs[i] = THREE.MathUtils.clamp(hpY - suspLen, minY, maxY);
    }

    this.rig.root.position.copy(this.worldPos);
    this.rig.root.quaternion.copy(this.worldQuat);
    this.rig.updateVisuals(
      this.currentSteer,
      this.wheelSpinAngle,
      this.braking,
      nightLightsFactor,
      this.wheelLocalYs,
    );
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
    this.driftBlend = 0;
    this.drifting = false;
    this.syncRigFromBody(0, 0);
  }

  getPosition(): THREE.Vector3 {
    return this.worldPos;
  }

  getYaw(): number {
    this.eulerScratch.setFromQuaternion(this.worldQuat, 'YXZ');
    return this.eulerScratch.y;
  }

  getSpeedKmh(): number {
    return this.speedKmh;
  }

  isDrifting(): boolean {
    return this.drifting;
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
