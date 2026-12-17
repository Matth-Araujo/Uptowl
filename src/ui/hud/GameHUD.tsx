import {
  Backpack,
  Building2,
  Camera,
  Car,
  Clock,
  CloudRain,
  Compass,
  DoorOpen,
  FastForward,
  Gamepad2,
  Gauge,
  Hammer,
  Heart,
  Home,
  MapPin,
  Menu,
  Pause,
  Play,
  Save,
  Sparkles,
  Store,
  Sun,
  UserPen,
  Users,
  Utensils,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CITY_LOCATIONS, type LocationId } from '@/data/locations';
import { getNPCById } from '@/data/npcs';
import { saveService } from '@/persistence/saveService';
import { formatClockTime, getDayPeriod, getWeekdayLabel } from '@/simulation/clock';
import { formatCurrency } from '@/simulation/economy';
import { WEATHER_LABELS } from '@/simulation/weather';
import { useGameStore } from '@/store/useGameStore';
import type { SceneId } from '@/types/game';

interface GameHUDProps {
  onOpenCharacterCreator: () => void;
  onSwitchScene: (scene: SceneId) => void;
  onTeleportCityLocation: (locationId: LocationId) => void;
  onToggleVehicle: () => void;
}

const PERIOD_LABELS = {
  dawn: 'Amanhecer',
  day: 'Dia',
  sunset: 'Pôr do Sol',
  night: 'Noite',
} as const;

export function GameHUD({
  onOpenCharacterCreator,
  onSwitchScene,
  onTeleportCityLocation,
  onToggleVehicle,
}: GameHUDProps) {
  const activeScene = useGameStore((s) => s.activeScene);
  const playerName = useGameStore((s) => s.playerName);
  const money = useGameStore((s) => s.money);
  const clock = useGameStore((s) => s.clock);
  const weather = useGameStore((s) => s.weather);
  const currentDistrictLabel = useGameStore((s) => s.currentDistrictLabel);
  const needs = useGameStore((s) => s.needs);
  const inventory = useGameStore((s) => s.inventory);
  const isDriving = useGameStore((s) => s.isDriving);
  const vehicleSpeedKmh = useGameStore((s) => s.vehicleSpeedKmh);
  const isPaused = useGameStore((s) => s.isPaused);
  const photoModeActive = useGameStore((s) => s.photoModeActive);
  const penthouseGuestNpcId = useGameStore((s) => s.penthouseGuestNpcId);
  const buildModeActive = useGameStore((s) => s.buildModeActive);
  const nearbyInteraction = useGameStore((s) => s.nearbyInteraction);
  const toastMessage = useGameStore((s) => s.toastMessage);

  const togglePaused = useGameStore((s) => s.togglePaused);
  const togglePhotoMode = useGameStore((s) => s.togglePhotoMode);
  const dismissPenthouseGuest = useGameStore((s) => s.dismissPenthouseGuest);
  const toggleBuildMode = useGameStore((s) => s.toggleBuildMode);
  const interactWithFurniture = useGameStore((s) => s.interactWithFurniture);
  const enterCityVenue = useGameStore((s) => s.enterCityVenue);
  const exitInteriorToCity = useGameStore((s) => s.exitInteriorToCity);
  const setVenueModalOpen = useGameStore((s) => s.setVenueModalOpen);
  const setInventoryModalOpen = useGameStore((s) => s.setInventoryModalOpen);
  const setContactsModalOpen = useGameStore((s) => s.setContactsModalOpen);
  const openNpcDialogue = useGameStore((s) => s.openNpcDialogue);
  const setTimeScale = useGameStore((s) => s.setTimeScale);
  const cycleWeather = useGameStore((s) => s.cycleWeather);
  const setToast = useGameStore((s) => s.setToast);

  const [gpsOpen, setGpsOpen] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);

  useEffect(() => {
    const onLockChange = () => {
      setPointerLocked(Boolean(document.pointerLockElement));
    };
    document.addEventListener('pointerlockchange', onLockChange);
    return () => document.removeEventListener('pointerlockchange', onLockChange);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMessage, setToast]);

  const handleQuickSave = async () => {
    try {
      const data = useGameStore.getState().toSaveData();
      await saveService.saveToSlot(data);
      setToast(`Progresso salvo no IndexedDB (${data.slotName})`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Erro ao salvar.');
    }
  };

  const handleInteractionClick = () => {
    if (!nearbyInteraction) return;
    if (nearbyInteraction.instanceId.startsWith('npc:')) {
      openNpcDialogue(nearbyInteraction.instanceId.slice(4));
      return;
    }
    if (activeScene === 'city') {
      enterCityVenue(nearbyInteraction.instanceId as LocationId);
      return;
    }
    if (activeScene === 'interior') {
      if (nearbyInteraction.instanceId === 'venue_counter') {
        setVenueModalOpen(true);
      } else if (nearbyInteraction.instanceId === 'venue_exit') {
        exitInteriorToCity();
      }
      return;
    }
    interactWithFurniture(nearbyInteraction.instanceId);
  };

  const period = getDayPeriod(clock.minuteOfDay);
  const isCity = activeScene === 'city';
  const isInterior = activeScene === 'interior';
  const isPenthouse = activeScene === 'penthouse';
  const penthouseGuest = penthouseGuestNpcId ? getNPCById(penthouseGuestNpcId) : null;
  const totalItemsInBag = inventory.reduce((acc, item) => acc + item.quantity, 0);

  if (photoModeActive) {
    return toastMessage ? (
      <div className="pointer-events-none fixed top-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-sky-400/30 bg-slate-950/90 px-4 py-2 text-xs font-medium text-sky-200 shadow-2xl backdrop-blur-md">
        {toastMessage}
      </div>
    ) : null;
  }

  return (
    <>
      {!buildModeActive && (
        <>
          {/* Top-Right Status Bar: Clock, Weather, Money & Menu */}
          <div className="fixed top-3 right-3 z-20 flex flex-col items-end gap-2">
            <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-slate-950/75 px-4 py-2.5 text-sm shadow-xl backdrop-blur-md">
              <div className="flex items-center gap-2 border-r border-white/10 pr-3">
                <Clock className="h-4 w-4 text-sky-400" />
                <div className="leading-tight">
                  <div className="font-semibold text-white">
                    Dia {clock.day} ({getWeekdayLabel(clock.day)}) ·{' '}
                    {formatClockTime(clock.minuteOfDay)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {PERIOD_LABELS[period]} · {WEATHER_LABELS[weather]}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 border-r border-white/10 pr-3">
                {[1, 15, 60].map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    onClick={() => setTimeScale(speed)}
                    className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${
                      clock.timeScale === speed
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-white/10 text-slate-200 hover:bg-white/20'
                    }`}
                    title={`Velocidade do relógio: ${speed}x`}
                  >
                    {speed === 1 ? (
                      <Play className="h-3.5 w-3.5" />
                    ) : (
                      <span className="flex items-center gap-0.5">
                        <FastForward className="h-3 w-3" />
                        {speed}x
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={cycleWeather}
                className="flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/20"
                title="Alternar Clima (Sol / Nublado / Chuva / Pôr do Sol)"
              >
                {weather === 'rain' ? (
                  <CloudRain className="h-3.5 w-3.5 text-sky-300" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                )}
                <span className="hidden md:inline">{WEATHER_LABELS[weather]}</span>
              </button>

              <div className="font-bold text-emerald-400">{formatCurrency(money)}</div>

              <button
                type="button"
                onClick={togglePhotoMode}
                className="rounded-lg bg-white/10 p-2 text-slate-200 transition hover:bg-white/20"
                title="Modo Foto (P)"
              >
                <Camera className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={handleQuickSave}
                className="rounded-lg bg-white/10 p-2 text-slate-200 transition hover:bg-white/20"
                title="Salvar Rápido (IndexedDB)"
              >
                <Save className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={togglePaused}
                className="flex items-center gap-1.5 rounded-lg bg-sky-500/20 px-3 py-1.5 font-medium text-sky-200 transition hover:bg-sky-500/30"
              >
                {isPaused ? <Play className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                <span>{isPaused ? 'Retomar' : 'Menu'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-sky-400/20 bg-slate-950/65 px-3 py-1.5 text-xs text-slate-300 backdrop-blur-md">
              <MapPin className="h-3.5 w-3.5 text-sky-400" />
              <span className="font-semibold text-sky-300">
                {isCity || isInterior ? currentDistrictLabel : 'Cobertura Panorâmica'}
              </span>
              <span>
                · <span className="text-white">{playerName}</span> · WASD andar · Shift correr ·{' '}
                {pointerLocked
                  ? 'ESC soltar câmera'
                  : 'Clique na tela para câmera livre (ESC solta)'}
              </span>
            </div>

            {isPenthouse && penthouseGuest && (
              <div className="flex items-center gap-2 rounded-xl border border-pink-400/30 bg-slate-950/75 px-3 py-1.5 text-xs text-pink-200 backdrop-blur-md">
                <Heart className="h-3.5 w-3.5 fill-pink-400 text-pink-400" />
                <span>
                  Visita: <strong className="text-white">{penthouseGuest.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={dismissPenthouseGuest}
                  className="ml-1 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:bg-white/20"
                >
                  Encerrar
                </button>
              </div>
            )}
          </div>

          {/* City Quick GPS Drawer */}
          {isCity && gpsOpen && (
            <div className="fixed right-4 bottom-20 z-30 w-72 rounded-2xl border border-white/15 bg-slate-950/90 p-3 text-slate-100 shadow-2xl backdrop-blur-xl">
              <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2 text-xs font-bold tracking-wider text-sky-300 uppercase">
                <span className="flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5" /> GPS Solaria Bay
                </span>
                <button
                  type="button"
                  onClick={() => setGpsOpen(false)}
                  className="text-slate-400 hover:text-white"
                >
                  Fechar
                </button>
              </div>
              <div className="max-h-64 space-y-1.5 overflow-y-auto">
                {CITY_LOCATIONS.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      onTeleportCityLocation(loc.id);
                      setGpsOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left transition hover:border-sky-400/40 hover:bg-white/10"
                  >
                    <div>
                      <div className="text-xs font-semibold text-white">{loc.name}</div>
                      <div className="text-[10px] text-slate-400">{loc.district}</div>
                    </div>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: loc.accentColor }}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Bottom-Left Needs Panel */}
          <div className="fixed bottom-4 left-4 z-20 w-64 rounded-2xl border border-white/15 bg-slate-950/75 p-3.5 shadow-xl backdrop-blur-md">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold tracking-wide text-slate-300 uppercase">
              <span>Necessidades</span>
              {isPaused && (
                <span className="flex items-center gap-1 text-amber-300">
                  <Pause className="h-3 w-3" /> Pausado
                </span>
              )}
            </div>
            <div className="space-y-2">
              <NeedBar
                label="Energia"
                value={needs.energy}
                icon={<Zap className="h-3.5 w-3.5 text-amber-400" />}
                barClass="bg-amber-400"
              />
              <NeedBar
                label="Fome"
                value={needs.hunger}
                icon={<Utensils className="h-3.5 w-3.5 text-emerald-400" />}
                barClass="bg-emerald-400"
              />
              <NeedBar
                label="Social"
                value={needs.social}
                icon={<Users className="h-3.5 w-3.5 text-pink-400" />}
                barClass="bg-pink-400"
              />
              <NeedBar
                label="Diversão"
                value={needs.fun}
                icon={<Gamepad2 className="h-3.5 w-3.5 text-sky-400" />}
                barClass="bg-sky-400"
              />
            </div>
          </div>

          {/* Nearby Interaction Prompt */}
          {nearbyInteraction && (
            <button
              type="button"
              onClick={handleInteractionClick}
              className="fixed bottom-24 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-sky-400/40 bg-slate-950/88 px-4 py-2.5 text-sm font-semibold text-white shadow-2xl backdrop-blur-md transition hover:bg-slate-900"
            >
              <span className="rounded-md bg-sky-500 px-2 py-0.5 font-mono text-xs font-bold text-slate-950">
                E
              </span>
              <Sparkles className="h-4 w-4 text-sky-300" />
              <span>
                {nearbyInteraction.label}{' '}
                <span className="text-xs font-normal text-slate-400">
                  ({nearbyInteraction.itemName})
                </span>
              </span>
            </button>
          )}

          {/* Driving Speedometer HUD */}
          {isCity && isDriving && (
            <div className="fixed bottom-20 left-1/2 z-30 flex -translate-x-1/2 items-center gap-4 rounded-2xl border border-sky-400/35 bg-slate-950/88 px-5 py-2.5 shadow-2xl backdrop-blur-md">
              <div className="flex items-center gap-2">
                <Gauge className="h-5 w-5 text-sky-400" />
                <span className="font-mono text-2xl font-black text-white">
                  {vehicleSpeedKmh}
                </span>
                <span className="text-xs font-semibold text-slate-400">KM/H</span>
              </div>
              <div className="h-6 w-px bg-white/15" />
              <div className="text-[11px] text-slate-300">
                <span className="font-semibold text-sky-300">WASD</span> Dirigir ·{' '}
                <span className="font-semibold text-sky-300">Espaço</span> Drift/Freio ·{' '}
                <span className="font-semibold text-sky-300">R</span> Endireitar ·{' '}
                <span className="font-semibold text-sky-300">F</span> Sair
              </div>
            </div>
          )}

          {/* Bottom-Right Quick Navigation & Actions */}
          <div className="fixed right-4 bottom-4 z-20 flex flex-wrap justify-end gap-2">
            {isInterior ? (
              <>
                <button
                  type="button"
                  onClick={() => setVenueModalOpen(true)}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg transition hover:brightness-110"
                >
                  <Store className="h-4 w-4" />
                  Serviços & Lojas
                </button>
                <button
                  type="button"
                  onClick={exitInteriorToCity}
                  className="flex items-center gap-1.5 rounded-xl border border-sky-400/45 bg-slate-950/80 px-3.5 py-2 text-xs font-semibold text-sky-200 shadow-lg backdrop-blur-md transition hover:bg-slate-900"
                >
                  <DoorOpen className="h-4 w-4 text-sky-300" />
                  Sair para a Cidade
                </button>
              </>
            ) : isCity ? (
              <>
                <button
                  type="button"
                  onClick={onToggleVehicle}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg transition hover:brightness-110"
                >
                  <Car className="h-4 w-4" />
                  {isDriving ? 'Sair do Carro [F]' : 'Entrar no Carro [F]'}
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchScene('garage')}
                  className="flex items-center gap-1.5 rounded-xl border border-amber-400/45 bg-slate-950/80 px-3.5 py-2 text-xs font-semibold text-amber-200 shadow-lg backdrop-blur-md transition hover:bg-slate-900"
                >
                  <Car className="h-4 w-4 text-amber-300" />
                  Garagem
                </button>
                <button
                  type="button"
                  onClick={() => setGpsOpen((prev) => !prev)}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg transition hover:brightness-110"
                >
                  <Compass className="h-4 w-4" />
                  GPS / Locais
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchScene('penthouse')}
                  className="flex items-center gap-1.5 rounded-xl border border-sky-400/45 bg-slate-950/80 px-3.5 py-2 text-xs font-semibold text-sky-200 shadow-lg backdrop-blur-md transition hover:bg-slate-900"
                >
                  <Home className="h-4 w-4 text-sky-300" />
                  Cobertura
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onSwitchScene('city')}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg transition hover:brightness-110"
                >
                  <Building2 className="h-4 w-4" />
                  Explorar Cidade
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchScene('garage')}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg transition hover:brightness-110"
                >
                  <Car className="h-4 w-4" />
                  Garagem
                </button>
                <button
                  type="button"
                  onClick={toggleBuildMode}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg transition hover:brightness-110"
                >
                  <Hammer className="h-4 w-4" />
                  Decorar [B]
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setContactsModalOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-pink-400/45 bg-slate-950/80 px-3.5 py-2 text-xs font-semibold text-pink-200 shadow-lg backdrop-blur-md transition hover:bg-slate-900"
            >
              <Heart className="h-4 w-4 text-pink-400" />
              Contatos
            </button>

            <button
              type="button"
              onClick={() => setInventoryModalOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-md transition hover:bg-slate-800"
            >
              <Backpack className="h-4 w-4 text-amber-300" />
              Mochila{totalItemsInBag > 0 ? ` (${totalItemsInBag})` : ''}
            </button>

            <button
              type="button"
              onClick={onOpenCharacterCreator}
              className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-md transition hover:bg-slate-800"
            >
              <UserPen className="h-4 w-4 text-sky-300" />
              Personagem
            </button>
          </div>
        </>
      )}

      {toastMessage && (
        <div className="pointer-events-none fixed bottom-44 left-1/2 z-40 -translate-x-1/2 rounded-full border border-sky-400/30 bg-slate-950/90 px-4 py-2 text-xs font-medium text-sky-200 shadow-2xl backdrop-blur-md">
          {toastMessage}
        </div>
      )}
    </>
  );
}

interface NeedBarProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  barClass: string;
}

function NeedBar({ label, value, icon, barClass }: NeedBarProps) {
  const rounded = Math.round(value);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 text-slate-200">
          {icon}
          {label}
        </span>
        <span className="font-mono text-slate-300">{rounded}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barClass}`}
          style={{ width: `${rounded}%` }}
        />
      </div>
    </div>
  );
}
