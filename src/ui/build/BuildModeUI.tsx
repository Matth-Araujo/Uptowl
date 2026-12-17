import {
  Check,
  Move,
  Palette,
  RotateCw,
  Sofa,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  FURNITURE_CATALOG,
  FURNITURE_CATEGORIES,
  FURNITURE_COLOR_SWATCHES,
  FURNITURE_MATERIALS,
  getFurnitureItem,
  type FurnitureCategory,
} from '@/data/furniture';
import { calculateResaleValue, formatCurrency } from '@/simulation/economy';
import { useGameStore } from '@/store/useGameStore';

export function BuildModeUI() {
  const buildModeActive = useGameStore((s) => s.buildModeActive);
  const buildTool = useGameStore((s) => s.buildTool);
  const money = useGameStore((s) => s.money);
  const selectedCatalogId = useGameStore((s) => s.selectedCatalogId);
  const selectedInstanceId = useGameStore((s) => s.selectedInstanceId);
  const placementColor = useGameStore((s) => s.placementColor);
  const placementMaterial = useGameStore((s) => s.placementMaterial);
  const penthouseFurniture = useGameStore((s) => s.penthouseFurniture);

  const setBuildModeActive = useGameStore((s) => s.setBuildModeActive);
  const startPlacingCatalogItem = useGameStore((s) => s.startPlacingCatalogItem);
  const startMovingSelectedFurniture = useGameStore((s) => s.startMovingSelectedFurniture);
  const rotatePlacement = useGameStore((s) => s.rotatePlacement);
  const setPlacementStyle = useGameStore((s) => s.setPlacementStyle);
  const sellSelectedFurniture = useGameStore((s) => s.sellSelectedFurniture);
  const cancelBuildTool = useGameStore((s) => s.cancelBuildTool);

  const [activeCategory, setActiveCategory] = useState<FurnitureCategory>('living');

  if (!buildModeActive) return null;

  const categoryItems = FURNITURE_CATALOG.filter((item) => item.category === activeCategory);
  const selectedPlaced = selectedInstanceId
    ? penthouseFurniture.find((f) => f.instanceId === selectedInstanceId)
    : null;
  const selectedItemMeta = selectedPlaced
    ? getFurnitureItem(selectedPlaced.catalogId)
    : selectedCatalogId
      ? getFurnitureItem(selectedCatalogId)
      : null;

  return (
    <>
      {/* Top Build Mode Toolbar */}
      <div className="fixed top-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-sky-400/30 bg-slate-950/85 px-4 py-2.5 text-sm shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-2 border-r border-white/10 pr-3">
          <Sofa className="h-4 w-4 text-sky-400" />
          <div>
            <div className="text-xs font-bold tracking-wide text-sky-300 uppercase">
              Modo Decoração
            </div>
            <div className="text-[11px] text-slate-400">
              {buildTool === 'place'
                ? 'Clique na grade (Verde = OK / Vermelho = Bloqueado) · R Girar'
                : buildTool === 'move'
                  ? 'Clique na nova posição na grade · R Girar · X Cancelar'
                  : 'Clique em um móvel para editar ou escolha no catálogo abaixo'}
            </div>
          </div>
        </div>

        <div className="font-bold text-emerald-400">{formatCurrency(money)}</div>

        <button
          type="button"
          onClick={rotatePlacement}
          className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
          title="Rotacionar 90° [R]"
        >
          <RotateCw className="h-3.5 w-3.5 text-sky-300" />
          Girar [R]
        </button>

        {(buildTool === 'place' || buildTool === 'move' || selectedInstanceId) && (
          <button
            type="button"
            onClick={cancelBuildTool}
            className="flex items-center gap-1 rounded-xl bg-white/10 px-2.5 py-1.5 text-xs text-slate-300 transition hover:bg-white/20"
          >
            <X className="h-3.5 w-3.5" />
            Limpar
          </button>
        )}

        <button
          type="button"
          onClick={() => setBuildModeActive(false)}
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-1.5 text-xs font-bold text-slate-950 shadow transition hover:brightness-110"
        >
          <Check className="h-4 w-4" />
          Modo Viver [B]
        </button>
      </div>

      {/* Right Inspector Panel for Active Item (Color / Material / Move / Sell) */}
      {selectedItemMeta && (
        <aside className="fixed top-20 right-3 z-30 w-72 rounded-2xl border border-white/15 bg-slate-950/85 p-4 text-slate-100 shadow-2xl backdrop-blur-xl">
          <div className="mb-3 flex items-start justify-between border-b border-white/10 pb-2.5">
            <div>
              <div className="text-[10px] font-bold tracking-wider text-sky-400 uppercase">
                {selectedPlaced ? 'Móvel Selecionado' : 'Posicionando Novo Item'}
              </div>
              <h3 className="text-sm font-bold text-white">{selectedItemMeta.name}</h3>
              <div className="text-[11px] text-slate-400">
                Tamanho: {selectedItemMeta.widthCells}×{selectedItemMeta.depthCells}m ·{' '}
                {formatCurrency(selectedItemMeta.price)}
              </div>
            </div>
            <button
              type="button"
              onClick={cancelBuildTool}
              className="rounded-lg bg-white/10 p-1 text-slate-300 hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Primary Color Swatches */}
          <div className="mb-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
              <Palette className="h-3.5 w-3.5 text-sky-400" />
              Cor Principal
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FURNITURE_COLOR_SWATCHES.map((swatch) => {
                const isSelected = swatch.hex.toLowerCase() === placementColor.toLowerCase();
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    title={swatch.label}
                    onClick={() => setPlacementStyle(swatch.hex, placementMaterial)}
                    className={`h-6 w-6 rounded-full border-2 transition ${
                      isSelected
                        ? 'scale-110 border-sky-400 ring-2 ring-sky-400/40'
                        : 'border-white/20 hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                );
              })}
            </div>
          </div>

          {/* Material Variant */}
          <div className="mb-4">
            <div className="mb-1.5 text-[11px] font-semibold text-slate-300">Acabamento / Material</div>
            <div className="grid grid-cols-2 gap-1.5">
              {FURNITURE_MATERIALS.map((mat) => (
                <button
                  key={mat.id}
                  type="button"
                  onClick={() => setPlacementStyle(placementColor, mat.id)}
                  className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                    placementMaterial === mat.id
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {mat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Actions for an already placed furniture item */}
          {selectedPlaced && (
            <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={startMovingSelectedFurniture}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  buildTool === 'move'
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <Move className="h-3.5 w-3.5" />
                Mover
              </button>
              <button
                type="button"
                onClick={rotatePlacement}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                <RotateCw className="h-3.5 w-3.5" />
                Girar
              </button>
              <button
                type="button"
                onClick={sellSelectedFurniture}
                className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Vender (+{formatCurrency(calculateResaleValue(selectedItemMeta.price))})
              </button>
            </div>
          )}
        </aside>
      )}

      {/* Bottom Furniture Catalog Tray (The Sims Style) */}
      <div className="fixed right-3 bottom-3 left-3 z-30 mx-auto max-w-5xl rounded-3xl border border-white/15 bg-slate-950/88 p-3 text-slate-100 shadow-2xl backdrop-blur-xl">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {FURNITURE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  activeCategory === cat.id
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
          <div className="hidden text-[11px] text-slate-400 sm:block">
            WASD Mover câmera · Arrastar Girar · Scroll Zoom · {penthouseFurniture.length} itens na cobertura
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {categoryItems.map((item) => {
            const isActive = buildTool === 'place' && selectedCatalogId === item.id;
            const affordable = money >= item.price;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => startPlacingCatalogItem(item.id)}
                className={`flex min-w-[162px] flex-col justify-between rounded-2xl border p-2.5 text-left transition ${
                  isActive
                    ? 'border-sky-400 bg-sky-500/20 shadow-lg'
                    : 'border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/30"
                    style={{ backgroundColor: item.defaultColor }}
                  />
                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    {item.widthCells}×{item.depthCells}
                  </span>
                </div>
                <div className="line-clamp-2 text-xs font-semibold text-white">{item.name}</div>
                <div className="mt-1.5 flex items-center justify-between">
                  <span
                    className={`text-xs font-bold ${
                      affordable ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatCurrency(item.price)}
                  </span>
                  {item.interaction && (
                    <span className="text-[10px] text-sky-300">Interativo</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
