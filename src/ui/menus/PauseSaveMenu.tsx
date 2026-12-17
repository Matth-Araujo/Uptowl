import {
  Download,
  FolderOpen,
  Monitor,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { audioManager } from '@/engine/AudioManager';
import { saveService } from '@/persistence/saveService';
import { formatCurrency } from '@/simulation/economy';
import { GRAPHICS_PRESETS, type GraphicsQuality } from '@/simulation/graphicsSettings';
import { useGameStore } from '@/store/useGameStore';
import type { SaveSlotSummary } from '@/types/game';

const MANUAL_SLOTS = [
  { id: 'slot-1', defaultName: 'Slot 1' },
  { id: 'slot-2', defaultName: 'Slot 2' },
  { id: 'slot-3', defaultName: 'Slot 3' },
] as const;

export function PauseSaveMenu() {
  const isPaused = useGameStore((s) => s.isPaused);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const setPaused = useGameStore((s) => s.setPaused);
  const setGraphicsQuality = useGameStore((s) => s.setGraphicsQuality);
  const hydrateFromSave = useGameStore((s) => s.hydrateFromSave);
  const resetNewGame = useGameStore((s) => s.resetNewGame);
  const setToast = useGameStore((s) => s.setToast);

  const [slots, setSlots] = useState<SaveSlotSummary[]>([]);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [muted, setMuted] = useState(audioManager.isMuted());
  const [volume, setVolume] = useState(audioManager.getMasterVolume());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshSlots = useCallback(async () => {
    try {
      const list = await saveService.listSlots();
      setSlots(list);
      setStatusError(null);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Erro ao listar saves.');
    }
  }, []);

  useEffect(() => {
    if (isPaused) {
      void refreshSlots();
    }
  }, [isPaused, refreshSlots]);

  if (!isPaused) return null;

  const handleSaveSlot = async (slotId: string, slotName: string) => {
    try {
      const payload = useGameStore.getState().toSaveData(slotId, slotName);
      await saveService.saveToSlot(payload);
      await refreshSlots();
      setToast(`Progresso salvo em ${slotName}.`);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Erro ao salvar.');
    }
  };

  const handleLoadSlot = async (slotId: string) => {
    try {
      const loaded = await saveService.loadFromSlot(slotId);
      if (!loaded) {
        setStatusError('Slot vazio.');
        return;
      }
      hydrateFromSave(loaded);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Erro ao carregar save.');
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    try {
      await saveService.deleteSlot(slotId);
      await refreshSlots();
      setToast('Slot removido.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Erro ao deletar.');
    }
  };

  const handleExportCurrent = () => {
    const data = useGameStore.getState().toSaveData();
    const json = saveService.exportSaveToJson(data);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `solaria-save-dia-${data.clock.day}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setToast('Save exportado em JSON.');
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = await saveService.importSaveFromJson(text, 'slot-1');
      hydrateFromSave(imported);
      await refreshSlots();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Arquivo inválido.');
    } finally {
      event.target.value = '';
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    audioManager.setMuted(next);
    setMuted(next);
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    audioManager.setMasterVolume(nextVol);
    if (muted && nextVol > 0) {
      audioManager.setMuted(false);
      setMuted(false);
    }
  };

  const slotMap = new Map(slots.map((s) => [s.slotId, s]));
  const autosaveSummary = slotMap.get('autosave');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md">
      <div className="w-full max-w-2xl rounded-3xl border border-white/15 bg-slate-900/95 p-6 text-slate-100 shadow-2xl">
        <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-white">Menu de Pausa & Saves</h2>
            <p className="text-xs text-slate-400">
              Persistência em IndexedDB (Dexie) com versionamento e migração automática
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPaused(false)}
            className="rounded-xl bg-white/10 p-2 text-slate-200 transition hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {statusError && (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            {statusError}
          </div>
        )}

        {/* Quick Controls */}
        <div className="mb-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPaused(false)}
            className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            Continuar Jogo
          </button>
          <button
            type="button"
            onClick={handleToggleMute}
            className="flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-sm text-slate-200 transition hover:bg-white/15"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-sky-400" />}
            {muted ? 'Áudio Mudo' : 'Áudio Ativo'}
          </button>
          <button
            type="button"
            onClick={handleExportCurrent}
            className="flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-sm text-slate-200 transition hover:bg-white/15"
          >
            <Download className="h-4 w-4" />
            Exportar JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-sm text-slate-200 transition hover:bg-white/15"
          >
            <Upload className="h-4 w-4" />
            Importar JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={resetNewGame}
            className="ml-auto flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-sm text-rose-200 transition hover:bg-rose-500/20"
          >
            <RotateCcw className="h-4 w-4" />
            Novo Jogo
          </button>
        </div>

        {/* Audio & Graphics Quality Settings (Phase 6) */}
        <div className="mb-5 grid gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-300">
              <span className="flex items-center gap-1.5">
                <Volume2 className="h-3.5 w-3.5 text-sky-400" />
                Volume Geral
              </span>
              <span className="font-mono text-sky-300">{Math.round(volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/15 accent-sky-400"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Monitor className="h-3.5 w-3.5 text-sky-400" />
              Qualidade Gráfica & Pós-Processamento
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setGraphicsQuality(q);
                    audioManager.playSfx('ui_click');
                  }}
                  title={GRAPHICS_PRESETS[q].label}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    graphicsQuality === q
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-white/10 text-slate-300 hover:bg-white/20'
                  }`}
                >
                  {q === 'low' ? '60 FPS' : q === 'medium' ? 'Médio' : 'Alto'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Save Slots */}
        <div className="space-y-2.5">
          {autosaveSummary && (
            <div className="flex items-center justify-between rounded-2xl border border-sky-400/25 bg-sky-500/10 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-sky-200">
                  {autosaveSummary.slotName} (v{autosaveSummary.schemaVersion})
                </div>
                <div className="text-xs text-slate-300">
                  {autosaveSummary.playerName} · Dia {autosaveSummary.day} ·{' '}
                  {formatCurrency(autosaveSummary.money)} ·{' '}
                  {new Date(autosaveSummary.savedAt).toLocaleString('pt-BR')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleLoadSlot('autosave')}
                className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Carregar
              </button>
            </div>
          )}

          {MANUAL_SLOTS.map((slot) => {
            const existing = slotMap.get(slot.id);
            return (
              <div
                key={slot.id}
                className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3"
              >
                <div>
                  <div className="text-sm font-semibold text-white">
                    {slot.defaultName}
                    {existing ? ` · ${existing.playerName}` : ' · Vazio'}
                  </div>
                  <div className="text-xs text-slate-400">
                    {existing
                      ? `Dia ${existing.day} · ${formatCurrency(existing.money)} · ${new Date(existing.savedAt).toLocaleString('pt-BR')} (v${existing.schemaVersion})`
                      : 'Nenhum save gravado neste slot'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveSlot(slot.id, slot.defaultName)}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/30"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Salvar
                  </button>
                  {existing && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleLoadSlot(slot.id)}
                        className="flex items-center gap-1.5 rounded-lg bg-sky-500/20 px-3 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/30"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        Carregar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSlot(slot.id)}
                        className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 transition hover:bg-rose-500/30"
                        title="Excluir Slot"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
