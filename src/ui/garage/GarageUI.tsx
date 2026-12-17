import {
  Car,
  Check,
  Gauge,
  Home,
  Palette,
  Play,
  RotateCw,
  ShoppingBag,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  getVehicleModel,
  VEHICLE_FINISHES,
  VEHICLE_INTERIOR_COLORS,
  VEHICLE_MODELS,
  VEHICLE_NEON_COLORS,
  VEHICLE_PAINT_COLORS,
  VEHICLE_SPOILERS,
  VEHICLE_WHEELS,
} from '@/data/vehicles';
import type { GarageCameraFocus } from '@/scenes/GarageScene';
import { formatCurrency } from '@/simulation/economy';
import {
  computeVehiclePerformance,
  getNextUpgradeCost,
  MAX_TUNING_LEVEL,
} from '@/simulation/vehicleTuning';
import { useGameStore } from '@/store/useGameStore';

type GarageTab = 'showroom' | 'visual' | 'performance';

interface GarageUIProps {
  onCameraFocus: (focus: GarageCameraFocus) => void;
  onAutoRotateChange: (enabled: boolean) => void;
  onDriveInCity: () => void;
  onBackToPenthouse: () => void;
}

export function GarageUI({
  onCameraFocus,
  onAutoRotateChange,
  onDriveInCity,
  onBackToPenthouse,
}: GarageUIProps) {
  const money = useGameStore((s) => s.money);
  const ownedVehicles = useGameStore((s) => s.ownedVehicles);
  const activeVehicleInstanceId = useGameStore((s) => s.activeVehicleInstanceId);
  const toastMessage = useGameStore((s) => s.toastMessage);

  const buyVehicleModel = useGameStore((s) => s.buyVehicleModel);
  const selectActiveVehicle = useGameStore((s) => s.selectActiveVehicle);
  const customizeActiveVehicle = useGameStore((s) => s.customizeActiveVehicle);
  const upgradeActiveVehicleStat = useGameStore((s) => s.upgradeActiveVehicleStat);
  const setToast = useGameStore((s) => s.setToast);

  const [activeTab, setActiveTab] = useState<GarageTab>('visual');
  const [autoRotate, setAutoRotate] = useState(true);
  const [focus, setFocus] = useState<GarageCameraFocus>('overview');

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMessage, setToast]);

  const activeVehicle =
    ownedVehicles.find((v) => v.instanceId === activeVehicleInstanceId) ?? ownedVehicles[0];
  const activeModel = activeVehicle ? getVehicleModel(activeVehicle.modelId) : undefined;
  const perf =
    activeVehicle && activeModel
      ? computeVehiclePerformance(activeModel, activeVehicle.tuning)
      : null;

  const handleFocus = (next: GarageCameraFocus) => {
    setFocus(next);
    if (next === 'rear') setAutoRotate(false);
    onCameraFocus(next);
  };

  const handleToggleRotate = () => {
    const next = !autoRotate;
    setAutoRotate(next);
    onAutoRotateChange(next);
  };

  return (
    <>
      {/* Bottom-Left Camera Controls */}
      <div className="fixed bottom-4 left-4 z-20 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/15 bg-slate-950/80 p-2 shadow-xl backdrop-blur-md">
          {(
            [
              ['overview', 'Geral'],
              ['front', 'Frente'],
              ['rear', 'Traseira / Placa'],
              ['wheels', 'Rodas'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleFocus(id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                focus === id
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
            onClick={handleToggleRotate}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              autoRotate
                ? 'bg-emerald-500/25 text-emerald-200'
                : 'bg-white/10 text-slate-300 hover:bg-white/20'
            }`}
          >
            <RotateCw className={`h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`} />
            Girar
          </button>
          <button
            type="button"
            onClick={onBackToPenthouse}
            className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/20"
          >
            <Home className="h-3.5 w-3.5 text-sky-300" />
            Cobertura
          </button>
        </div>
        <div className="rounded-xl border border-white/10 bg-slate-950/60 px-3 py-1 text-[11px] text-slate-400">
          Arraste para orbitar 360° · Scroll para zoom · Saldo:{' '}
          <span className="font-bold text-emerald-400">{formatCurrency(money)}</span>
        </div>
      </div>

      {/* Right Customization Drawer */}
      <aside className="fixed top-3 right-3 bottom-3 z-20 flex w-[410px] max-w-[92vw] flex-col overflow-hidden rounded-3xl border border-white/15 bg-slate-950/88 text-slate-100 shadow-2xl backdrop-blur-xl">
        {/* Header */}
        <div className="border-b border-white/10 p-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold tracking-widest text-sky-400 uppercase">
                Garagem Privativa · Fase 4
              </span>
              <h1 className="text-lg font-bold text-white">
                {activeModel ? `${activeModel.brand} ${activeModel.name}` : 'Garagem Solaria'}
              </h1>
            </div>
            <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-sm font-bold text-emerald-300">
              {formatCurrency(money)}
            </div>
          </div>

          {perf && (
            <div className="mt-3 grid grid-cols-3 gap-2">
              <StatMiniBar label="Vel. Máx" value={`${perf.topSpeedKmh} km/h`} pct={perf.speedScore} />
              <StatMiniBar label="Curva" value={`${perf.handlingScore}`} pct={perf.handlingScore} />
              <StatMiniBar label="Freio" value={`${perf.brakingScore}`} pct={perf.brakingScore} />
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1 border-b border-white/10 bg-slate-900/50 p-2">
          {(
            [
              ['visual', 'Estética', <Palette key="v" className="h-3.5 w-3.5" />],
              ['performance', 'Performance', <Wrench key="p" className="h-3.5 w-3.5" />],
              ['showroom', 'Carros / Loja', <Car key="s" className="h-3.5 w-3.5" />],
            ] as const
          ).map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition ${
                activeTab === id
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {icon}
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {activeTab === 'visual' && activeVehicle && (
            <>
              {/* Paint Color */}
              <div>
                <SectionLabel>Cor da Carroceria</SectionLabel>
                <div className="mt-2 flex flex-wrap gap-2">
                  {VEHICLE_PAINT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      title={c.label}
                      onClick={() => customizeActiveVehicle({ primaryColor: c.hex })}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        activeVehicle.primaryColor.toLowerCase() === c.hex.toLowerCase()
                          ? 'scale-110 border-sky-400 ring-2 ring-sky-400/50'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Paint Finish */}
              <div>
                <SectionLabel>Acabamento da Pintura</SectionLabel>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {VEHICLE_FINISHES.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => customizeActiveVehicle({ finish: f.id })}
                      className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                        activeVehicle.finish === f.id
                          ? 'border-sky-400 bg-sky-500/20 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Wheels */}
              <div>
                <SectionLabel>Rodas / Aros</SectionLabel>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {VEHICLE_WHEELS.map((w) => {
                    const selected = activeVehicle.wheelId === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => customizeActiveVehicle({ wheelId: w.id })}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition ${
                          selected
                            ? 'border-sky-400 bg-sky-500/20 text-white'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-white/30"
                            style={{ backgroundColor: w.rimColor }}
                          />
                          {w.label}
                        </span>
                        <span className="text-[10px] text-emerald-300">
                          {selected ? 'Ativo' : w.price > 0 ? formatCurrency(w.price) : 'Grátis'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Window Tint */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <SectionLabel>Vidros / Insulfilm</SectionLabel>
                  <span className="font-mono text-sky-300">
                    {Math.round(activeVehicle.windowTint * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={activeVehicle.windowTint}
                  onChange={(e) =>
                    customizeActiveVehicle({ windowTint: parseFloat(e.target.value) })
                  }
                  className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/15 accent-sky-400"
                />
              </div>

              {/* Neon Underglow */}
              <div>
                <SectionLabel>Neon Sob o Chassi</SectionLabel>
                <div className="mt-2 flex flex-wrap gap-2">
                  {VEHICLE_NEON_COLORS.map((n) => {
                    const selected = activeVehicle.neonColor === n.hex;
                    return (
                      <button
                        key={n.id}
                        type="button"
                        title={n.label}
                        onClick={() => customizeActiveVehicle({ neonColor: n.hex })}
                        className={`flex h-7 min-w-[28px] items-center justify-center rounded-full border-2 px-2 text-[10px] font-bold transition ${
                          selected
                            ? 'scale-110 border-sky-400 ring-2 ring-sky-400/50'
                            : 'border-white/20 hover:scale-105'
                        }`}
                        style={{
                          backgroundColor: n.hex ?? '#1e293b',
                          color: n.hex ? '#0f172a' : '#94a3b8',
                        }}
                      >
                        {n.hex ? '' : 'OFF'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Rear Spoiler */}
              <div>
                <SectionLabel>Spoiler Traseiro</SectionLabel>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {VEHICLE_SPOILERS.map((sp) => {
                    const selected = (activeVehicle.spoilerId ?? 'none') === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() =>
                          customizeActiveVehicle({ spoilerId: sp.id === 'none' ? null : sp.id })
                        }
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition ${
                          selected
                            ? 'border-sky-400 bg-sky-500/20 text-white'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <span>{sp.label}</span>
                        <span className="text-[10px] text-emerald-300">
                          {selected ? 'Ativo' : sp.price > 0 ? formatCurrency(sp.price) : 'Grátis'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom License Plate */}
              <div>
                <SectionLabel>Placa Personalizada</SectionLabel>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    maxLength={8}
                    value={activeVehicle.plate}
                    onChange={(e) => customizeActiveVehicle({ plate: e.target.value })}
                    onFocus={() => handleFocus('rear')}
                    placeholder="SOL-2026"
                    className="flex-1 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 font-mono text-sm tracking-widest text-white uppercase outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              {/* Interior Color */}
              <div>
                <SectionLabel>Cor do Interior (Bancos & Painel)</SectionLabel>
                <div className="mt-2 flex flex-wrap gap-2">
                  {VEHICLE_INTERIOR_COLORS.map((ic) => (
                    <button
                      key={ic.id}
                      type="button"
                      title={ic.label}
                      onClick={() => customizeActiveVehicle({ interiorColor: ic.hex })}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        activeVehicle.interiorColor.toLowerCase() === ic.hex.toLowerCase()
                          ? 'scale-110 border-sky-400 ring-2 ring-sky-400/50'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: ic.hex }}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          {activeTab === 'performance' && activeVehicle && (
            <div className="space-y-3">
              <SectionLabel>Upgrades de Performance (Afeta Física Rapier)</SectionLabel>
              {(
                [
                  ['engine', 'Motor & Turbo', 'Aumenta aceleração e velocidade máxima'],
                  ['brakes', 'Freios Cerâmicos', 'Reduz distância de frenagem e drift'],
                  ['suspension', 'Suspensão Esportiva', 'Melhora firmeza e estabilidade em curvas'],
                ] as const
              ).map(([key, title, desc]) => {
                const lvl = activeVehicle.tuning[key];
                const cost = getNextUpgradeCost(lvl);
                return (
                  <div
                    key={key}
                    className="rounded-2xl border border-white/10 bg-white/5 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-white">{title}</div>
                        <div className="text-[11px] text-slate-400">{desc}</div>
                      </div>
                      <span className="rounded-lg bg-sky-500/20 px-2.5 py-1 font-mono text-xs font-bold text-sky-300">
                        Nv {lvl}/{MAX_TUNING_LEVEL}
                      </span>
                    </div>
                    <div className="mt-2.5 flex gap-1.5">
                      {[1, 2, 3].map((pip) => (
                        <div
                          key={pip}
                          className={`h-2 flex-1 rounded-full ${
                            pip <= lvl ? 'bg-sky-400' : 'bg-white/10'
                          }`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={cost === null}
                      onClick={() => upgradeActiveVehicleStat(key)}
                      className={`mt-3 flex w-full items-center justify-between rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                        cost === null
                          ? 'cursor-default bg-emerald-500/15 text-emerald-300'
                          : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5" />
                        {cost === null ? 'Nível Máximo Atingido' : `Melhorar para Nv.${lvl + 1}`}
                      </span>
                      {cost !== null && <span>{formatCurrency(cost)}</span>}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'showroom' && (
            <div className="space-y-4">
              <div>
                <SectionLabel>Meus Carros na Garagem ({ownedVehicles.length})</SectionLabel>
                <div className="mt-2 space-y-2">
                  {ownedVehicles.map((v) => {
                    const m = getVehicleModel(v.modelId);
                    const isSelected = v.instanceId === activeVehicle?.instanceId;
                    return (
                      <button
                        key={v.instanceId}
                        type="button"
                        onClick={() => selectActiveVehicle(v.instanceId)}
                        className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition ${
                          isSelected
                            ? 'border-sky-400 bg-sky-500/20'
                            : 'border-white/10 bg-white/5 hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-5 w-5 rounded-full border border-white/30"
                            style={{ backgroundColor: v.primaryColor }}
                          />
                          <div>
                            <div className="text-xs font-bold text-white">
                              {m ? `${m.brand} ${m.name}` : v.modelId}
                            </div>
                            <div className="font-mono text-[10px] text-slate-400">
                              Placa: {v.plate} · Motor Nv.{v.tuning.engine}
                            </div>
                          </div>
                        </div>
                        {isSelected && (
                          <span className="flex items-center gap-1 rounded-lg bg-sky-500 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                            <Check className="h-3 w-3" /> Ativo
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <SectionLabel>Concessionária Solaria Motors</SectionLabel>
                <div className="mt-2 space-y-2">
                  {VEHICLE_MODELS.map((model) => (
                    <div
                      key={model.id}
                      className="rounded-2xl border border-white/10 bg-white/5 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-white">
                            {model.brand} {model.name}
                          </div>
                          <div className="text-[11px] text-slate-400">{model.description}</div>
                        </div>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-sky-300 uppercase">
                          {model.bodyStyle}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="flex items-center gap-1 text-[11px] text-slate-300">
                          <Gauge className="h-3.5 w-3.5 text-sky-400" />
                          {model.baseStats.topSpeedKmh} km/h
                        </span>
                        <button
                          type="button"
                          onClick={() => buyVehicleModel(model.id)}
                          className="flex items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/30"
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          Comprar · {formatCurrency(model.price)}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="border-t border-white/10 bg-slate-900/80 p-3.5">
          <button
            type="button"
            onClick={onDriveInCity}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-cyan-400 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg transition hover:brightness-110"
          >
            <Play className="h-4 w-4" />
            Dirigir Este Carro na Cidade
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

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">{children}</h3>
  );
}

function StatMiniBar({ label, value, pct }: { label: string; value: string; pct: number }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-2">
      <div className="flex items-center justify-between text-[10px]">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono font-bold text-sky-300">{value}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-sky-400" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
