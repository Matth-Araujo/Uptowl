import type { EngineDebugStats } from '@/types/game';
import { useGameStore } from '@/store/useGameStore';

interface DebugOverlayProps {
  stats: EngineDebugStats | null;
}

export function DebugOverlay({ stats }: DebugOverlayProps) {
  const showDebugOverlay = useGameStore((s) => s.showDebugOverlay);

  if (!showDebugOverlay || !stats) return null;

  const fpsColor =
    stats.fps >= 55 ? 'text-emerald-400' : stats.fps >= 35 ? 'text-amber-400' : 'text-rose-400';

  return (
    <div className="pointer-events-none fixed top-3 left-3 z-30 rounded-xl border border-white/15 bg-slate-950/75 px-3.5 py-2.5 font-mono text-xs text-slate-200 shadow-lg backdrop-blur-md">
      <div className="mb-1 flex items-center justify-between gap-4 border-b border-white/10 pb-1">
        <span className="font-semibold tracking-wider text-sky-300 uppercase">Debug [F3]</span>
        <span className={`font-bold ${fpsColor}`}>
          {stats.fps} FPS ({stats.frameTimeMs} ms)
        </span>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-[11px] text-slate-300">
        <span>Cena:</span>
        <span className="text-right text-white">{stats.sceneId}</span>
        <span>Draw Calls:</span>
        <span className="text-right text-white">{stats.drawCalls}</span>
        <span>Triângulos:</span>
        <span className="text-right text-white">{stats.triangles.toLocaleString('pt-BR')}</span>
        <span>Corpos Rapier:</span>
        <span className="text-right text-white">{stats.physicsBodies}</span>
        <span>Chunks Ativos:</span>
        <span className="text-right text-white">{stats.activeChunks}</span>
        <span>Geometrias / Tex:</span>
        <span className="text-right text-white">
          {stats.geometries} / {stats.textures}
        </span>
        <span>Gamepad:</span>
        <span className="text-right text-white">
          {stats.gamepadConnected ? 'Conectado' : 'Nenhum'}
        </span>
      </div>
    </div>
  );
}
