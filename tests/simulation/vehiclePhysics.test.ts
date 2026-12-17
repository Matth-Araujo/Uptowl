import { describe, expect, it } from 'vitest';
import {
  computeAntiRollForce,
  computeMaxSteerAngle,
  computeTorqueCurveMultiplier,
  computeWheelGrip,
  distributeAwdForce,
  getVehicleChassisTuning,
  selectNearbyTrafficIndices,
} from '@/simulation/vehiclePhysics';

describe('V2 Etapa 3: vehiclePhysics (torque, AWD split, anti-roll, drift & traffic pool)', () => {
  it('distributes AWD engine force so all 4 wheels strictly sum to totalForce', () => {
    const split = distributeAwdForce(3000, 0.4, 0.6);
    expect(split.frontPerWheel * 2 + split.rearPerWheel * 2).toBeCloseTo(3000, 5);
    expect(split.rearPerWheel).toBeGreaterThan(split.frontPerWheel);

    const zero = distributeAwdForce(3000, 0, 0);
    expect(zero.frontPerWheel).toBe(0);
    expect(zero.rearPerWheel).toBe(0);
  });

  it('produces a punchy low-end torque curve that tapers smoothly to zero at top speed', () => {
    const launch = computeTorqueCurveMultiplier(0);
    const mid = computeTorqueCurveMultiplier(0.5);
    const nearTop = computeTorqueCurveMultiplier(0.9);
    const atTop = computeTorqueCurveMultiplier(1.0);
    const overTop = computeTorqueCurveMultiplier(1.3);

    expect(launch).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(nearTop);
    expect(nearTop).toBeGreaterThan(0);
    expect(atTop).toBe(0);
    expect(overTop).toBe(0);
  });

  it('computes opposing anti-roll force pushing compressed side upward and clamps extremes', () => {
    // Left compressed (0.12) vs right extended (0.32) -> positive force lifts left side
    const rightTurnForce = computeAntiRollForce(0.12, 0.32, 0.34, 7000, 10000);
    expect(rightTurnForce).toBeGreaterThan(0);

    // Symmetric compression -> zero anti-roll force
    expect(computeAntiRollForce(0.22, 0.22, 0.34, 7000, 10000)).toBeCloseTo(0, 5);

    // Airborne right wheel treats right travel as 1.0
    const airborneRight = computeAntiRollForce(0.1, 0.0, 0.34, 7000, 10000, true, false);
    expect(airborneRight).toBeGreaterThan(0);

    // Clamped to maxForce
    expect(computeAntiRollForce(0, 0.4, 0.2, 50000, 8000)).toBe(8000);
  });

  it('drops rear lateral grip strongly during handbrake drift while keeping front steering bite', () => {
    const grip = computeWheelGrip(0);
    const drift = computeWheelGrip(1);

    expect(drift.rearFrictionSlip).toBeLessThan(grip.rearFrictionSlip * 0.4);
    expect(drift.rearSideStiffness).toBeLessThan(grip.rearSideStiffness * 0.4);
    // Front retains at least 85% of its steering grip
    expect(drift.frontFrictionSlip).toBeGreaterThan(grip.frontFrictionSlip * 0.85);

    // Steering angle narrows at high speed and opens slightly when drifting
    expect(computeMaxSteerAngle(120, 0)).toBeLessThan(computeMaxSteerAngle(10, 0));
    expect(computeMaxSteerAngle(80, 1)).toBeGreaterThan(computeMaxSteerAngle(80, 0));
  });

  it('returns distinct calibrated chassis tuning for SUV vs supercar', () => {
    const suv = getVehicleChassisTuning('suv', 1560);
    const supercar = getVehicleChassisTuning('supercar', 1190);
    expect(supercar.cogOffsetY).toBeLessThan(suv.cogOffsetY);
    expect(supercar.restLength).toBeLessThan(suv.restLength);
    expect(supercar.rearDriveRatio).toBeGreaterThan(suv.rearDriveRatio);
    expect(supercar.angularDamping).toBeLessThan(1.5);
  });

  it('selects up to maxCount nearest traffic cars within activation radius sorted by distance', () => {
    const cars = [
      { x: 100, z: 0 }, // outside 55m
      { x: 20, z: 0 },  // 20m
      { x: 5, z: 0 },   // 5m
      { x: -30, z: 0 }, // 30m
      { x: 0, z: 12 },  // 12m
    ];
    expect(selectNearbyTrafficIndices(cars, 0, 0, 55, 3)).toEqual([2, 4, 1]);
    expect(selectNearbyTrafficIndices(cars, 0, 0, 10, 8)).toEqual([2]);
    expect(selectNearbyTrafficIndices(cars, 0, 0, 55, 0)).toEqual([]);
  });
});
