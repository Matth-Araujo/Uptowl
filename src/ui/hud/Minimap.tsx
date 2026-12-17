import { useImperativeHandle, useRef, type Ref } from 'react';
import { CITY_LOCATIONS } from '@/data/locations';
import { worldToRadarOffset, type MinimapSnapshot } from '@/simulation/minimap';

const RADAR_SIZE = 148;
const RADAR_RADIUS = RADAR_SIZE / 2 - 4;
const RADAR_RANGE_METERS = 150;
const ROAD_COORDS = [-240, -120, 0, 120, 240] as const;

export interface MinimapHandle {
  draw: (snapshot: MinimapSnapshot | null) => void;
}

interface MinimapProps {
  ref: Ref<MinimapHandle>;
}

/**
 * GTA-style circular north-up radar drawn imperatively to a <canvas> via ref at 10 Hz.
 * Zero React re-renders during movement/driving (respects the 60 FPS Golden Rule).
 */
export function Minimap({ ref }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useImperativeHandle(ref, () => ({
    draw(snapshot: MinimapSnapshot | null) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cx = RADAR_SIZE / 2;
      const cy = RADAR_SIZE / 2;
      const scale = RADAR_RADIUS / RADAR_RANGE_METERS;

      ctx.clearRect(0, 0, RADAR_SIZE, RADAR_SIZE);
      if (!snapshot) return;

      ctx.save();
      // Circular clip
      ctx.beginPath();
      ctx.arc(cx, cy, RADAR_RADIUS, 0, Math.PI * 2);
      ctx.clip();

      // Background dark map slab
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(0, 0, RADAR_SIZE, RADAR_SIZE);

      // Subtle range rings
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      for (const frac of [0.35, 0.7]) {
        ctx.beginPath();
        ctx.arc(cx, cy, RADAR_RADIUS * frac, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Road grid (avenues along x/z = -240, -120, 0, 120, 240)
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.85)';
      ctx.lineWidth = Math.max(4, 15 * scale);
      for (const rc of ROAD_COORDS) {
        const sx = cx + (rc - snapshot.playerX) * scale;
        const sy = cy + (rc - snapshot.playerZ) * scale;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, RADAR_SIZE);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(RADAR_SIZE, sy);
        ctx.stroke();
      }

      // Center lane dashes
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
      ctx.lineWidth = 1;
      for (const rc of ROAD_COORDS) {
        const sx = cx + (rc - snapshot.playerX) * scale;
        const sy = cy + (rc - snapshot.playerZ) * scale;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, RADAR_SIZE);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(RADAR_SIZE, sy);
        ctx.stroke();
      }

      // City landmark dots (clamped to rim when off-radar)
      for (const loc of CITY_LOCATIONS) {
        const p = worldToRadarOffset(
          loc.worldX,
          loc.worldZ,
          snapshot.playerX,
          snapshot.playerZ,
          RADAR_RANGE_METERS,
          RADAR_RADIUS - 6,
        );
        ctx.beginPath();
        ctx.arc(cx + p.x, cy + p.y, p.clamped ? 3 : 4.2, 0, Math.PI * 2);
        ctx.fillStyle = loc.accentColor;
        ctx.globalAlpha = p.clamped ? 0.55 : 0.95;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Nearby NPC dots
      for (const npc of snapshot.npcs) {
        const p = worldToRadarOffset(
          npc.x,
          npc.z,
          snapshot.playerX,
          snapshot.playerZ,
          RADAR_RANGE_METERS,
          RADAR_RADIUS - 5,
        );
        if (p.clamped) continue;
        ctx.beginPath();
        ctx.arc(cx + p.x, cy + p.y, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = '#f472b6';
        ctx.fill();
      }

      // Player's parked car icon (when on foot)
      if (!snapshot.isDriving && snapshot.carX !== null && snapshot.carZ !== null) {
        const p = worldToRadarOffset(
          snapshot.carX,
          snapshot.carZ,
          snapshot.playerX,
          snapshot.playerZ,
          RADAR_RANGE_METERS,
          RADAR_RADIUS - 7,
        );
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.fillRect(cx + p.x - 4, cy + p.y - 4, 8, 8);
        ctx.strokeRect(cx + p.x - 4, cy + p.y - 4, 8, 8);
      }

      // Player heading arrow at radar center (yaw=0 faces +Z = South in Three.js)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-snapshot.playerYaw + Math.PI);
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();

      // Outer border ring
      ctx.beginPath();
      ctx.arc(cx, cy, RADAR_RADIUS, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // North badge
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.beginPath();
      ctx.arc(cx, 9, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', cx, 9.5);
    },
  }));

  return (
    <div className="pointer-events-none fixed bottom-4 left-72 z-20 hidden rounded-full shadow-2xl sm:block">
      <canvas ref={canvasRef} width={RADAR_SIZE} height={RADAR_SIZE} className="block" />
    </div>
  );
}
