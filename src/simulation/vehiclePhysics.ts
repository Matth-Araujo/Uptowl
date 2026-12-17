import type { VehicleBodyStyle } from '@/data/vehicles';

export interface WheelGripParams {
  frontFrictionSlip: number;
  frontSideStiffness: number;
  rearFrictionSlip: number;
  rearSideStiffness: number;
}

export interface AxleTorqueSplit {
  frontPerWheel: number;
  rearPerWheel: number;
}

export interface VehicleChassisTuning {
  angularDamping: number;
  linearDamping: number;
  cogOffsetY: number;
  antiRollStiffness: number;
  frontDriveRatio: number;
  rearDriveRatio: number;
  suspensionCompression: number;
  suspensionRelaxation: number;
  restLength: number;
  maxTravel: number;
  maxSuspensionForce: number;
}

/**
 * Overall multiplier converting abstract catalog `engineForce` (1550..2850) into
 * snappy GTA-style Newtons once the old 2x-all-wheels bug is fixed to sum to 1.0.
 */
export const DRIVETRAIN_FORCE_SCALE = 2.05;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

/**
 * Returns calibrated Rapier chassis & suspension tuning per body style.
 * Lower angularDamping lets cars visibly lean into corners and dive under braking,
 * while anti-roll bars keep them stable and flip-resistant.
 */
export function getVehicleChassisTuning(
  bodyStyle: VehicleBodyStyle,
  massKg: number,
): VehicleChassisTuning {
  const massScale = clamp(massKg / 1200, 0.75, 1.5);
  switch (bodyStyle) {
    case 'supercar':
      return {
        angularDamping: 0.95,
        linearDamping: 0.14,
        cogOffsetY: 0.34,
        antiRollStiffness: 9200 * massScale,
        frontDriveRatio: 0.32,
        rearDriveRatio: 0.68,
        suspensionCompression: 4.8,
        suspensionRelaxation: 5.8,
        restLength: 0.28,
        maxTravel: 0.22,
        maxSuspensionForce: 28000 * massScale,
      };
    case 'coupe':
    case 'convertible':
      return {
        angularDamping: 1.0,
        linearDamping: 0.16,
        cogOffsetY: 0.38,
        antiRollStiffness: 7800 * massScale,
        frontDriveRatio: 0.35,
        rearDriveRatio: 0.65,
        suspensionCompression: 4.5,
        suspensionRelaxation: 5.4,
        restLength: 0.32,
        maxTravel: 0.25,
        maxSuspensionForce: 25000 * massScale,
      };
    case 'suv':
      return {
        angularDamping: 1.15,
        linearDamping: 0.2,
        cogOffsetY: 0.5,
        antiRollStiffness: 8400 * massScale,
        frontDriveRatio: 0.48,
        rearDriveRatio: 0.52,
        suspensionCompression: 4.2,
        suspensionRelaxation: 5.0,
        restLength: 0.4,
        maxTravel: 0.32,
        maxSuspensionForce: 32000 * massScale,
      };
    case 'hatch':
      return {
        angularDamping: 1.02,
        linearDamping: 0.18,
        cogOffsetY: 0.4,
        antiRollStiffness: 6800 * massScale,
        frontDriveRatio: 0.45,
        rearDriveRatio: 0.55,
        suspensionCompression: 4.4,
        suspensionRelaxation: 5.2,
        restLength: 0.32,
        maxTravel: 0.26,
        maxSuspensionForce: 24000 * massScale,
      };
    default: // sedan
      return {
        angularDamping: 1.08,
        linearDamping: 0.18,
        cogOffsetY: 0.42,
        antiRollStiffness: 7200 * massScale,
        frontDriveRatio: 0.4,
        rearDriveRatio: 0.6,
        suspensionCompression: 4.3,
        suspensionRelaxation: 5.2,
        restLength: 0.34,
        maxTravel: 0.28,
        maxSuspensionForce: 26000 * massScale,
      };
  }
}

/**
 * Arcade-realistic torque curve multiplier given normalized speed (0 = stopped, 1 = top speed).
 * Strong low-end punch (~1.28x), flat mid-range (~1.05x), smoothly tapering to 0 at top speed.
 */
export function computeTorqueCurveMultiplier(speedRatio: number): number {
  const r = clamp(speedRatio, 0, 1.2);
  if (r >= 1) return 0;
  if (r < 0.22) {
    // Punchy launch curve
    return lerp(1.28, 1.18, r / 0.22);
  }
  if (r < 0.65) {
    return lerp(1.18, 0.96, (r - 0.22) / 0.43);
  }
  // Smooth taper approaching top speed
  const t = (r - 0.65) / 0.35;
  return lerp(0.96, 0.0, t * t);
}

/**
 * Splits total axle engine force across the 4 wheels so the sum strictly equals `totalForce`
 * (fixes the previous bug that applied 0.5 * totalForce to each of the 4 wheels = 2.0x).
 */
export function distributeAwdForce(
  totalForce: number,
  frontRatio: number,
  rearRatio: number,
): AxleTorqueSplit {
  const sum = frontRatio + rearRatio;
  if (sum <= 0) return { frontPerWheel: 0, rearPerWheel: 0 };
  const f = frontRatio / sum;
  const r = rearRatio / sum;
  return {
    frontPerWheel: (totalForce * f) / 2,
    rearPerWheel: (totalForce * r) / 2,
  };
}

/**
 * Computes the opposing vertical anti-roll bar force (in Newtons) for one axle.
 * Positive result pushes the LEFT side of the chassis UP and pulls the RIGHT side DOWN
 * (i.e. left suspension is more compressed than right during a right-hand turn).
 */
export function computeAntiRollForce(
  leftSuspensionLength: number,
  rightSuspensionLength: number,
  restLength: number,
  stiffness: number,
  maxForce: number,
  leftGrounded: boolean = true,
  rightGrounded: boolean = true,
): number {
  const safeRest = Math.max(0.05, restLength);
  const travelL = leftGrounded ? clamp(leftSuspensionLength / safeRest, 0, 1.2) : 1.0;
  const travelR = rightGrounded ? clamp(rightSuspensionLength / safeRest, 0, 1.2) : 1.0;
  const rawForce = (travelR - travelL) * stiffness;
  return clamp(rawForce, -maxForce, maxForce);
}

/**
 * Computes front/rear tire grip parameters given smoothed handbrake drift blend (0 = grip, 1 = full drift).
 */
export function computeWheelGrip(driftBlend: number): WheelGripParams {
  const d = clamp(driftBlend, 0, 1);
  return {
    frontFrictionSlip: lerp(3.55, 3.25, d),
    frontSideStiffness: lerp(1.45, 1.38, d),
    rearFrictionSlip: lerp(3.25, 0.92, d),
    rearSideStiffness: lerp(1.32, 0.4, d),
  };
}

/**
 * Speed-sensitive maximum steering angle (radians) with gentle boost during active handbrake drift
 * so keyboard drivers can catch and hold slides smoothly.
 */
export function computeMaxSteerAngle(speedKmh: number, driftBlend: number): number {
  const speedT = clamp(speedKmh / 145, 0, 1);
  const base = lerp(0.54, 0.21, speedT * speedT * 0.5 + speedT * 0.5);
  return base + clamp(driftBlend, 0, 1) * 0.1;
}

/**
 * Selects up to `maxCount` indices of the closest items within `maxDistance` of `(focusX, focusZ)`.
 * Used by CityTrafficSystem to bind its fixed pool of kinematic Rapier colliders to nearby cars only.
 */
export function selectNearbyTrafficIndices(
  positions: readonly { x: number; z: number }[],
  focusX: number,
  focusZ: number,
  maxDistance: number,
  maxCount: number,
): number[] {
  if (maxCount <= 0 || maxDistance <= 0 || positions.length === 0) return [];
  const maxDistSq = maxDistance * maxDistance;
  const candidates: Array<{ index: number; distSq: number }> = [];

  for (let i = 0; i < positions.length; i++) {
    const p = positions[i]!;
    const dx = p.x - focusX;
    const dz = p.z - focusZ;
    const distSq = dx * dx + dz * dz;
    if (distSq <= maxDistSq) {
      candidates.push({ index: i, distSq });
    }
  }

  candidates.sort((a, b) => a.distSq - b.distSq);
  return candidates.slice(0, maxCount).map((c) => c.index);
}
