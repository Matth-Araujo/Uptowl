import {
  BookmarkPlus,
  Check,
  Dices,
  Eye,
  FolderOpen,
  Palette,
  RotateCcw,
  RotateCw,
  Shirt,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  ACCESSORY_OPTIONS,
  BOTTOM_OPTIONS,
  BUILTIN_CHARACTER_PRESETS,
  CLOTHING_COLORS,
  EYE_COLORS,
  EYE_SHAPES,
  HAIR_COLORS,
  HAIR_STYLES,
  LIPSTICK_COLORS,
  MORPH_SLIDERS,
  SCAR_OPTIONS,
  SHOES_OPTIONS,
  SKIN_TONES,
  TOP_OPTIONS,
  type ColorSwatch,
  type StyleOption,
} from '@/data/avatarOptions';
import { characterService } from '@/persistence/characterService';
import type { SavedCharacterRecord } from '@/persistence/db';
import type { CreatorCameraFocus } from '@/scenes/CharacterCreatorScene';
import {
  cloneAppearance,
  randomizeAppearance,
  sanitizeAppearance,
  switchAppearanceGender,
} from '@/simulation/appearance';
import type { AvatarLocomotionState } from '@/simulation/avatarAnimation';
import { useGameStore } from '@/store/useGameStore';
import type { CharacterAppearance, Gender } from '@/types/game';

type CreatorTab = 'body' | 'face' | 'hair_eyes' | 'details' | 'outfit' | 'presets';

interface CharacterCreatorUIProps {
  onCameraFocus: (focus: CreatorCameraFocus) => void;
  onAutoRotateChange: (enabled: boolean) => void;
  onResetRotation: () => void;
  onPreviewAnimation: (state: AvatarLocomotionState) => void;
  onConfirmAndPlay: () => void;
}

const TABS: Array<{ id: CreatorTab; label: string; icon: React.ReactNode; defaultFocus: CreatorCameraFocus }> = [
  { id: 'body', label: 'Corpo', icon: <User className="h-3.5 w-3.5" />, defaultFocus: 'full' },
  { id: 'face', label: 'Rosto', icon: <Sparkles className="h-3.5 w-3.5" />, defaultFocus: 'face' },
  { id: 'hair_eyes', label: 'Olhos & Cabelo', icon: <Eye className="h-3.5 w-3.5" />, defaultFocus: 'face' },
  { id: 'details', label: 'Maquiagem', icon: <Palette className="h-3.5 w-3.5" />, defaultFocus: 'face' },
  { id: 'outfit', label: 'Roupas', icon: <Shirt className="h-3.5 w-3.5" />, defaultFocus: 'full' },
  { id: 'presets', label: 'Salvos', icon: <FolderOpen className="h-3.5 w-3.5" />, defaultFocus: 'full' },
];

export function CharacterCreatorUI({
  onCameraFocus,
  onAutoRotateChange,
  onResetRotation,
  onPreviewAnimation,
  onConfirmAndPlay,
}: CharacterCreatorUIProps) {
  const playerName = useGameStore((s) => s.playerName);
  const appearance = useGameStore((s) => s.appearance);
  const toastMessage = useGameStore((s) => s.toastMessage);
  const setPlayerName = useGameStore((s) => s.setPlayerName);
  const updateAppearance = useGameStore((s) => s.updateAppearance);
  const setToast = useGameStore((s) => s.setToast);

  const [activeTab, setActiveTab] = useState<CreatorTab>('body');
  const [cameraFocus, setCameraFocus] = useState<CreatorCameraFocus>('full');
  const [previewAnim, setPreviewAnim] = useState<AvatarLocomotionState>('idle');
  const [autoRotate, setAutoRotate] = useState(true);
  const [savedCharacters, setSavedCharacters] = useState<SavedCharacterRecord[]>([]);

  const refreshSavedCharacters = useCallback(async () => {
    try {
      const list = await characterService.listCharacters();
      setSavedCharacters(list);
    } catch {
      // ignore if IndexedDB is temporarily unavailable
    }
  }, []);

  useEffect(() => {
    void refreshSavedCharacters();
  }, [refreshSavedCharacters]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage, setToast]);

  const commitAppearance = (mutator: (draft: CharacterAppearance) => void) => {
    const draft = cloneAppearance(appearance);
    mutator(draft);
    updateAppearance(sanitizeAppearance(draft));
  };

  const handleTabChange = (tab: CreatorTab) => {
    setActiveTab(tab);
    const meta = TABS.find((t) => t.id === tab);
    if (meta) {
      setCameraFocus(meta.defaultFocus);
      onCameraFocus(meta.defaultFocus);
    }
  };

  const handleFocusClick = (focus: CreatorCameraFocus) => {
    setCameraFocus(focus);
    onCameraFocus(focus);
  };

  const handleToggleAutoRotate = () => {
    const next = !autoRotate;
    setAutoRotate(next);
    onAutoRotateChange(next);
  };

  const handleGenderChange = (gender: Gender) => {
    updateAppearance(switchAppearanceGender(appearance, gender));
  };

  const handleRandomize = () => {
    updateAppearance(randomizeAppearance({ gender: appearance.gender }));
    setToast('Aparência aleatória aplicada!');
  };

  const handleSaveCharacterPreset = async () => {
    try {
      const saved = await characterService.saveCharacter(playerName, appearance);
      await refreshSavedCharacters();
      setToast(`Personagem "${saved.name}" salvo no IndexedDB!`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Erro ao salvar personagem.');
    }
  };

  const handleLoadCharacterPreset = (record: { name: string; appearance: CharacterAppearance }) => {
    setPlayerName(record.name);
    updateAppearance(sanitizeAppearance(record.appearance));
    setToast(`Personagem "${record.name}" carregado!`);
  };

  const handleDeleteCharacterPreset = async (id: string) => {
    await characterService.deleteCharacter(id);
    await refreshSavedCharacters();
    setToast('Personagem removido.');
  };

  const bodySliders = MORPH_SLIDERS.filter((s) => s.group === 'body');
  const faceSliders = MORPH_SLIDERS.filter((s) => s.group === 'face');

  return (
    <>
      {/* Bottom-Left Studio Camera Controls */}
      <div className="fixed bottom-4 left-4 z-20 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/15 bg-slate-950/75 p-2 shadow-xl backdrop-blur-md">
          {(
            [
              ['full', 'Corpo'],
              ['face', 'Rosto'],
              ['upper', 'Tronco'],
              ['shoes', 'Calçados'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleFocusClick(id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                cameraFocus === id
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              {label}
            </button>
          ))}

          <div className="mx-1 h-5 w-px bg-white/15" />

          <button
            type="button"
            onClick={handleToggleAutoRotate}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              autoRotate
                ? 'bg-emerald-500/25 text-emerald-200'
                : 'bg-white/10 text-slate-300 hover:bg-white/20'
            }`}
            title="Alternar rotação automática"
          >
            <RotateCw className={`h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`} />
            Girar
          </button>

          <button
            type="button"
            onClick={onResetRotation}
            className="rounded-xl bg-white/10 p-1.5 text-slate-200 transition hover:bg-white/20"
            title="Centralizar de frente"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleRandomize}
            className="flex items-center gap-1.5 rounded-xl bg-violet-500/25 px-3 py-1.5 text-xs font-medium text-violet-200 transition hover:bg-violet-500/35"
          >
            <Dices className="h-3.5 w-3.5" />
            Aleatório
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/15 bg-slate-950/75 p-2 shadow-xl backdrop-blur-md">
          <span className="px-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            Pose
          </span>
          {(
            [
              ['idle', 'Idle'],
              ['walk', 'Andar'],
              ['run', 'Correr'],
              ['jump', 'Pular'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setPreviewAnim(id);
                onPreviewAnimation(id);
              }}
              className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
                previewAnim === id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-white/10 bg-slate-950/60 px-3 py-1 text-[11px] text-slate-400 backdrop-blur-sm">
          Arraste com o mouse para girar 360° · Scroll para zoom · F3 Debug
        </div>
      </div>

      {/* Right Customization Drawer */}
      <aside className="fixed top-3 right-3 bottom-3 z-20 flex w-[400px] max-w-[92vw] flex-col overflow-hidden rounded-3xl border border-white/15 bg-slate-950/85 text-slate-100 shadow-2xl backdrop-blur-xl">
        {/* Header: Name + Gender */}
        <div className="border-b border-white/10 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold tracking-widest text-sky-400 uppercase">
                Fase 1 · Criador 3D
              </span>
              <h1 className="text-lg font-bold tracking-tight text-white">
                Personalizar Personagem
              </h1>
            </div>
            <button
              type="button"
              onClick={handleSaveCharacterPreset}
              className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-medium text-sky-200 transition hover:bg-white/20"
              title="Salvar personagem na biblioteca do IndexedDB"
            >
              <BookmarkPlus className="h-4 w-4" />
              Salvar
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={playerName}
              maxLength={24}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Nome do personagem"
              className="min-w-0 flex-1 rounded-xl border border-white/15 bg-slate-900/90 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
            />
            <div className="flex shrink-0 rounded-xl border border-white/15 bg-slate-900/90 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => handleGenderChange('female')}
                className={`rounded-lg px-3 py-1.5 transition ${
                  appearance.gender === 'female'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Feminino
              </button>
              <button
                type="button"
                onClick={() => handleGenderChange('male')}
                className={`rounded-lg px-3 py-1.5 transition ${
                  appearance.gender === 'male'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Masculino
              </button>
            </div>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="grid grid-cols-3 gap-1 border-b border-white/10 bg-slate-900/50 p-2">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? 'bg-sky-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Scrollable Tab Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {activeTab === 'body' && (
            <>
              <SwatchSection
                title="Tom de Pele"
                swatches={SKIN_TONES}
                selectedHex={appearance.skinTone}
                onSelect={(hex) => commitAppearance((d) => { d.skinTone = hex; })}
              />

              <div className="space-y-3">
                <SectionTitle>Formato do Corpo (Morph Targets)</SectionTitle>
                {bodySliders.map((slider) => (
                  <MorphSliderRow
                    key={slider.key}
                    label={slider.label}
                    value={appearance.morphTargets[slider.key] ?? slider.defaultValue}
                    min={slider.min}
                    max={slider.max}
                    step={slider.step}
                    onChange={(val) =>
                      commitAppearance((d) => {
                        d.morphTargets[slider.key] = val;
                      })
                    }
                  />
                ))}
              </div>
            </>
          )}

          {activeTab === 'face' && (
            <div className="space-y-3">
              <SectionTitle>Escultura Facial (Morph Targets)</SectionTitle>
              {faceSliders.map((slider) => (
                <MorphSliderRow
                  key={slider.key}
                  label={slider.label}
                  value={appearance.morphTargets[slider.key] ?? slider.defaultValue}
                  min={slider.min}
                  max={slider.max}
                  step={slider.step}
                  onChange={(val) =>
                    commitAppearance((d) => {
                      d.morphTargets[slider.key] = val;
                    })
                  }
                />
              ))}
            </div>
          )}

          {activeTab === 'hair_eyes' && (
            <>
              <OptionGridSection
                title="Formato dos Olhos"
                options={EYE_SHAPES}
                selectedId={appearance.eyeShape}
                onSelect={(id) => commitAppearance((d) => { d.eyeShape = id; })}
              />
              <SwatchSection
                title="Cor dos Olhos"
                swatches={EYE_COLORS}
                selectedHex={appearance.eyeColor}
                onSelect={(hex) => commitAppearance((d) => { d.eyeColor = hex; })}
              />
              <OptionGridSection
                title="Estilo de Cabelo"
                options={HAIR_STYLES}
                selectedId={appearance.hairStyle}
                onSelect={(id) => commitAppearance((d) => { d.hairStyle = id; })}
              />
              <MorphSliderRow
                label="Comprimento do Cabelo"
                value={appearance.hairLength}
                min={0.1}
                max={1}
                step={0.05}
                onChange={(val) => commitAppearance((d) => { d.hairLength = val; })}
              />
              <SwatchSection
                title="Cor do Cabelo"
                swatches={HAIR_COLORS}
                selectedHex={appearance.hairColor}
                onSelect={(hex) => commitAppearance((d) => { d.hairColor = hex; })}
              />
            </>
          )}

          {activeTab === 'details' && (
            <>
              <div className="space-y-3">
                <SectionTitle>Marcas Faciais</SectionTitle>
                <MorphSliderRow
                  label="Sardas"
                  value={appearance.facialMarks.freckles}
                  min={0}
                  max={1}
                  step={0.05}
                  onChange={(val) => commitAppearance((d) => { d.facialMarks.freckles = val; })}
                />
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs">
                  <span className="font-medium text-slate-200">Pinta Facial</span>
                  <input
                    type="checkbox"
                    checked={appearance.facialMarks.beautyMark}
                    onChange={(e) =>
                      commitAppearance((d) => {
                        d.facialMarks.beautyMark = e.target.checked;
                      })
                    }
                    className="h-4 w-4 accent-sky-500"
                  />
                </label>
                <OptionGridSection
                  title="Cicatrizes"
                  options={SCAR_OPTIONS}
                  selectedId={appearance.facialMarks.scarId ?? 'none'}
                  onSelect={(id) =>
                    commitAppearance((d) => {
                      d.facialMarks.scarId = id === 'none' ? null : id;
                    })
                  }
                />
              </div>

              <div className="space-y-3 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between">
                  <SectionTitle>Maquiagem</SectionTitle>
                  <button
                    type="button"
                    onClick={() =>
                      commitAppearance((d) => {
                        d.makeup.lipstickColor = null;
                        d.makeup.lipstickOpacity = 0;
                        d.makeup.blushOpacity = 0;
                        d.makeup.eyelinerOpacity = 0;
                      })
                    }
                    className="text-[11px] text-slate-400 hover:text-rose-300"
                  >
                    Remover tudo
                  </button>
                </div>

                <SwatchSection
                  title="Cor do Batom"
                  swatches={LIPSTICK_COLORS}
                  selectedHex={appearance.makeup.lipstickColor ?? ''}
                  onSelect={(hex) =>
                    commitAppearance((d) => {
                      d.makeup.lipstickColor = hex;
                      if (d.makeup.lipstickOpacity < 0.2) {
                        d.makeup.lipstickOpacity = 0.65;
                      }
                    })
                  }
                />
                <MorphSliderRow
                  label="Intensidade do Batom"
                  value={appearance.makeup.lipstickOpacity}
                  min={0}
                  max={1}
                  step={0.05}
                  onChange={(val) =>
                    commitAppearance((d) => {
                      d.makeup.lipstickOpacity = val;
                      if (val > 0 && !d.makeup.lipstickColor) {
                        d.makeup.lipstickColor = LIPSTICK_COLORS[0]?.hex ?? '#c07a74';
                      }
                    })
                  }
                />
                <MorphSliderRow
                  label="Blush"
                  value={appearance.makeup.blushOpacity}
                  min={0}
                  max={1}
                  step={0.05}
                  onChange={(val) => commitAppearance((d) => { d.makeup.blushOpacity = val; })}
                />
                <MorphSliderRow
                  label="Delineador"
                  value={appearance.makeup.eyelinerOpacity}
                  min={0}
                  max={1}
                  step={0.05}
                  onChange={(val) => commitAppearance((d) => { d.makeup.eyelinerOpacity = val; })}
                />
              </div>
            </>
          )}

          {activeTab === 'outfit' && (
            <>
              <OptionGridSection
                title="Parte de Cima"
                options={TOP_OPTIONS}
                selectedId={appearance.outfit.topId}
                onSelect={(id) => commitAppearance((d) => { d.outfit.topId = id; })}
              />
              <SwatchSection
                title="Cor da Parte de Cima"
                swatches={CLOTHING_COLORS}
                selectedHex={appearance.outfit.topColor}
                onSelect={(hex) => commitAppearance((d) => { d.outfit.topColor = hex; })}
              />

              <OptionGridSection
                title="Parte de Baixo"
                options={BOTTOM_OPTIONS}
                selectedId={appearance.outfit.bottomId}
                onSelect={(id) => commitAppearance((d) => { d.outfit.bottomId = id; })}
              />
              <SwatchSection
                title="Cor da Parte de Baixo"
                swatches={CLOTHING_COLORS}
                selectedHex={appearance.outfit.bottomColor}
                onSelect={(hex) => commitAppearance((d) => { d.outfit.bottomColor = hex; })}
              />

              <OptionGridSection
                title="Calçados"
                options={SHOES_OPTIONS}
                selectedId={appearance.outfit.shoesId}
                onSelect={(id) => commitAppearance((d) => { d.outfit.shoesId = id; })}
              />
              <SwatchSection
                title="Cor dos Calçados"
                swatches={CLOTHING_COLORS}
                selectedHex={appearance.outfit.shoesColor}
                onSelect={(hex) => commitAppearance((d) => { d.outfit.shoesColor = hex; })}
              />

              <OptionGridSection
                title="Acessórios"
                options={ACCESSORY_OPTIONS}
                selectedId={appearance.outfit.accessoryId ?? 'none'}
                onSelect={(id) =>
                  commitAppearance((d) => {
                    d.outfit.accessoryId = id === 'none' ? null : id;
                  })
                }
              />
              {appearance.outfit.accessoryId && (
                <SwatchSection
                  title="Cor do Acessório"
                  swatches={CLOTHING_COLORS}
                  selectedHex={appearance.outfit.accessoryColor}
                  onSelect={(hex) => commitAppearance((d) => { d.outfit.accessoryColor = hex; })}
                />
              )}
            </>
          )}

          {activeTab === 'presets' && (
            <div className="space-y-4">
              <div>
                <SectionTitle>Meus Personagens Salvos (IndexedDB)</SectionTitle>
                {savedCharacters.length === 0 ? (
                  <p className="mt-2 rounded-xl border border-dashed border-white/15 p-3 text-xs text-slate-400">
                    Nenhum personagem salvo ainda. Clique em <strong>Salvar</strong> no topo para
                    guardar o visual atual no IndexedDB.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {savedCharacters.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2.5"
                      >
                        <div>
                          <div className="text-xs font-semibold text-white">{rec.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {rec.appearance.gender === 'female' ? 'Feminino' : 'Masculino'} ·{' '}
                            {new Date(rec.updatedAt).toLocaleString('pt-BR')}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleLoadCharacterPreset(rec)}
                            className="rounded-lg bg-sky-500/20 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/30"
                          >
                            Carregar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCharacterPreset(rec.id)}
                            className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/30"
                            title="Excluir"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <SectionTitle>Modelos Prontos</SectionTitle>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {BUILTIN_CHARACTER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleLoadCharacterPreset(preset)}
                      className="rounded-xl border border-white/10 bg-white/5 p-3 text-left transition hover:border-sky-400/50 hover:bg-white/10"
                    >
                      <div className="text-xs font-bold text-white">{preset.label}</div>
                      <div className="text-[11px] text-slate-400">
                        {preset.name} · {preset.appearance.gender === 'female' ? 'Fem' : 'Masc'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Confirm CTA */}
        <div className="border-t border-white/10 bg-slate-900/80 p-3.5">
          <button
            type="button"
            onClick={onConfirmAndPlay}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-cyan-400 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg transition hover:brightness-110"
          >
            <Check className="h-4 w-4" />
            Confirmar e Testar no Mundo 3D
          </button>
        </div>
      </aside>

      {toastMessage && (
        <div className="pointer-events-none fixed top-4 left-1/2 z-40 -translate-x-1/2 rounded-full border border-sky-400/30 bg-slate-950/90 px-4 py-2 text-xs font-medium text-sky-200 shadow-2xl backdrop-blur-md">
          {toastMessage}
        </div>
      )}
    </>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">{children}</h3>
  );
}

function SwatchSection({
  title,
  swatches,
  selectedHex,
  onSelect,
}: {
  title: string;
  swatches: readonly ColorSwatch[];
  selectedHex: string;
  onSelect: (hex: string) => void;
}) {
  return (
    <div className="space-y-2">
      <SectionTitle>{title}</SectionTitle>
      <div className="flex flex-wrap gap-2">
        {swatches.map((swatch) => {
          const isSelected = swatch.hex.toLowerCase() === selectedHex.toLowerCase();
          return (
            <button
              key={swatch.id}
              type="button"
              title={swatch.label}
              onClick={() => onSelect(swatch.hex)}
              className={`h-7 w-7 rounded-full border-2 transition ${
                isSelected
                  ? 'scale-110 border-sky-400 ring-2 ring-sky-400/50'
                  : 'border-white/20 hover:scale-105'
              }`}
              style={{ backgroundColor: swatch.hex }}
            />
          );
        })}
      </div>
    </div>
  );
}

function OptionGridSection({
  title,
  options,
  selectedId,
  onSelect,
}: {
  title: string;
  options: readonly StyleOption[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="space-y-2">
      <SectionTitle>{title}</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5">
        {options.map((opt) => {
          const isSelected = opt.id === selectedId;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelect(opt.id)}
              className={`rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition ${
                isSelected
                  ? 'border-sky-400 bg-sky-500/20 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MorphSliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}) {
  const displayPercent =
    min < 0 ? `${Math.round(value * 100)}%` : `${Math.round(((value - min) / (max - min)) * 100)}%`;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-200">{label}</span>
        <span className="font-mono text-[11px] text-sky-300">{displayPercent}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/15 accent-sky-400"
      />
    </div>
  );
}
