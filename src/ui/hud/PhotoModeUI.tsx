import { Camera, Eye, EyeOff, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useGameStore } from '@/store/useGameStore';

interface PhotoModeUIProps {
  onCapture: () => void;
  onFovChange: (fov: number) => void;
}

export function PhotoModeUI({ onCapture, onFovChange }: PhotoModeUIProps) {
  const photoModeActive = useGameStore((s) => s.photoModeActive);
  const setPhotoModeActive = useGameStore((s) => s.setPhotoModeActive);
  const [fov, setFov] = useState(52);
  const [uiHidden, setUiHidden] = useState(false);

  useEffect(() => {
    if (!photoModeActive) {
      setUiHidden(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setUiHidden((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photoModeActive]);

  if (!photoModeActive) return null;

  if (uiHidden) {
    return (
      <button
        type="button"
        onClick={() => setUiHidden(false)}
        className="fixed right-4 bottom-4 z-50 rounded-full border border-white/20 bg-slate-950/60 p-2 text-white/70 backdrop-blur-md transition hover:text-white"
        title="Mostrar controles (H)"
      >
        <Eye className="h-4 w-4" />
      </button>
    );
  }

  return (
    <div className="fixed inset-x-0 bottom-5 z-50 flex flex-col items-center gap-2 px-4">
      <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-white/20 bg-slate-950/85 px-4 py-2.5 text-xs text-slate-100 shadow-2xl backdrop-blur-xl">
        <span className="flex items-center gap-1.5 font-bold tracking-wider text-sky-300 uppercase">
          <Camera className="h-4 w-4" />
          Modo Foto
        </span>

        <div className="h-5 w-px bg-white/15" />

        <label className="flex items-center gap-2">
          <span className="text-slate-300">FOV {fov}°</span>
          <input
            type="range"
            min={28}
            max={90}
            value={fov}
            onChange={(e) => {
              const next = Number(e.target.value);
              setFov(next);
              onFovChange(next);
            }}
            className="w-24 accent-sky-400"
          />
        </label>

        <div className="h-5 w-px bg-white/15" />

        <button
          type="button"
          onClick={onCapture}
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 px-3.5 py-1.5 font-bold text-slate-950 shadow-lg transition hover:brightness-110"
        >
          <Camera className="h-3.5 w-3.5" />
          Capturar PNG
        </button>

        <button
          type="button"
          onClick={() => setUiHidden(true)}
          className="flex items-center gap-1 rounded-xl bg-white/10 px-2.5 py-1.5 text-slate-200 transition hover:bg-white/20"
          title="Esconder interface (H)"
        >
          <EyeOff className="h-3.5 w-3.5" />
          Ocultar [H]
        </button>

        <button
          type="button"
          onClick={() => setPhotoModeActive(false)}
          className="flex items-center gap-1 rounded-xl bg-rose-500/20 px-2.5 py-1.5 font-semibold text-rose-200 transition hover:bg-rose-500/30"
        >
          <X className="h-3.5 w-3.5" />
          Sair [P]
        </button>
      </div>

      <div className="rounded-full border border-white/10 bg-slate-950/65 px-3 py-1 text-[11px] text-slate-300 backdrop-blur-sm">
        Arraste para girar · WASD mover · Q/E altura · Shift rápido · Scroll zoom · ESC sair
      </div>
    </div>
  );
}
