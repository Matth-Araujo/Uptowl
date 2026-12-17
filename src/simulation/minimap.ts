export interface MinimapNpcDot {
  x: number;
  z: number;
  color: string;
}

export interface MinimapSnapshot {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  isDriving: boolean;
  carX: number | null;
  carZ: number | null;
  npcs: readonly MinimapNpcDot[];
}

export interface RadarProjectedPoint {
  /** Pixel offset relative to radar center (+x = East, +y = South) */
  x: number;
  y: number;
  /** True if the target lies outside `rangeMeters` and was clamped to the edge */
  clamped: boolean;
}

/**
 * Projects a world XZ coordinate onto a north-up circular radar canvas.
 * World +X maps to screen right (+x), world +Z maps to screen down (+y).
 */
export function worldToRadarOffset(
  targetX: number,
  targetZ: number,
  centerX: number,
  centerZ: number,
  rangeMeters: number,
  radiusPx: number,
): RadarProjectedPoint {
  const safeRange = Math.max(1, rangeMeters);
  const dx = targetX - centerX;
  const dz = targetZ - centerZ;
  const dist = Math.hypot(dx, dz);

  if (dist <= safeRange) {
    const scale = radiusPx / safeRange;
    return { x: dx * scale, y: dz * scale, clamped: false };
  }

  const inv = 1 / dist;
  return {
    x: dx * inv * radiusPx,
    y: dz * inv * radiusPx,
    clamped: true,
  };
}
