import {
  Briefcase,
  Check,
  Clock,
  Gift,
  Shirt,
  ShoppingBag,
  Sofa,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { getCatalogItem } from '@/data/items';
import { getVenueConfig, SHOP_CLOTHING_CATALOG } from '@/data/shops';
import { formatCurrency } from '@/simulation/economy';
import { getInventoryQuantity } from '@/simulation/venues';
import { useGameStore } from '@/store/useGameStore';

type VenueTab = 'activities' | 'items' | 'clothing' | 'furniture';

interface VenueModalUIProps {
  onGoToPenthouseBuildMode: () => void;
  onOpenGarage: () => void;
}

export function VenueModalUI({ onGoToPenthouseBuildMode, onOpenGarage }: VenueModalUIProps) {
  const venueModalOpen = useGameStore((s) => s.venueModalOpen);
  const activeLocationId = useGameStore((s) => s.activeLocationId);
  const money = useGameStore((s) => s.money);
  const inventory = useGameStore((s) => s.inventory);
  const ownedClothingIds = useGameStore((s) => s.ownedClothingIds);

  const setVenueModalOpen = useGameStore((s) => s.setVenueModalOpen);
  const runVenueActivity = useGameStore((s) => s.runVenueActivity);
  const buyCatalogItem = useGameStore((s) => s.buyCatalogItem);
  const buyAndEquipClothing = useGameStore((s) => s.buyAndEquipClothing);

  const [activeTab, setActiveTab] = useState<VenueTab>('activities');

  if (!venueModalOpen || !activeLocationId) return null;
  const venue = getVenueConfig(activeLocationId);
  if (!venue) return null;

  const shopItems = venue.itemShopIds
    .map((id) => getCatalogItem(id))
    .filter((i): i is NonNullable<typeof i> => i !== undefined);

  const tabs: Array<{ id: VenueTab; label: string; icon: React.ReactNode }> = [
    { id: 'activities', label: 'Serviços & Emprego', icon: <Briefcase className="h-3.5 w-3.5" /> },
  ];
  if (shopItems.length > 0) {
    tabs.push({ id: 'items', label: 'Loja & Presentes', icon: <Gift className="h-3.5 w-3.5" /> });
  }
  if (venue.hasClothingShop) {
    tabs.push({ id: 'clothing', label: 'Boutique de Moda', icon: <Shirt className="h-3.5 w-3.5" /> });
  }
  if (venue.hasFurnitureShowroom) {
    tabs.push({ id: 'furniture', label: 'Design & Carros', icon: <Sofa className="h-3.5 w-3.5" /> });
  }

  const effectiveTab = tabs.some((t) => t.id === activeTab) ? activeTab : 'activities';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md">
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-slate-900/95 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 p-5">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: venue.themeColor }}
              />
              <span className="text-[11px] font-bold tracking-wider text-sky-300 uppercase">
                Local Visitável · Solaria Bay
              </span>
            </div>
            <h2 className="text-xl font-bold text-white">{venue.title}</h2>
            <p className="text-xs text-slate-400">{venue.subtitle}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-sm font-bold text-emerald-300">
              {formatCurrency(money)}
            </div>
            <button
              type="button"
              onClick={() => setVenueModalOpen(false)}
              className="rounded-xl bg-white/10 p-2 text-slate-200 transition hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-white/10 bg-slate-950/40 px-5 py-3">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                effectiveTab === tab.id
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-white/10 text-slate-300 hover:bg-white/15 hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {effectiveTab === 'activities' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {venue.activities.map((act) => {
                const isJob = act.price < 0;
                const priceLabel = isJob
                  ? `+${formatCurrency(Math.abs(act.price))}`
                  : act.price === 0
                    ? 'Gratuito'
                    : `-${formatCurrency(act.price)}`;

                return (
                  <div
                    key={act.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-4"
                  >
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                            isJob
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-sky-500/20 text-sky-300'
                          }`}
                        >
                          {isJob ? 'Emprego / Turno' : act.kind === 'service' ? 'Serviço' : 'Lazer'}
                        </span>
                        <span className="flex items-center gap-1 text-[11px] text-slate-400">
                          <Clock className="h-3 w-3" /> {act.durationMinutes} min
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white">{act.label}</h3>
                      <p className="mt-1 text-xs text-slate-400">{act.description}</p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                        {act.effects.energy !== undefined && (
                          <EffectPill label="Energia" delta={act.effects.energy} />
                        )}
                        {act.effects.hunger !== undefined && (
                          <EffectPill label="Fome" delta={act.effects.hunger} />
                        )}
                        {act.effects.mood !== undefined && (
                          <EffectPill label="Humor" delta={act.effects.mood} />
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => runVenueActivity(act)}
                      className={`mt-4 flex w-full items-center justify-between rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                        isJob
                          ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                          : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5" />
                        {isJob ? 'Trabalhar Agora' : 'Fazer Atividade'}
                      </span>
                      <span>{priceLabel}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {effectiveTab === 'items' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {shopItems.map((item) => {
                const ownedQty = getInventoryQuantity(inventory, item.id);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-4"
                  >
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-sm font-bold text-white">{item.name}</span>
                        {ownedQty > 0 && (
                          <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[10px] text-sky-300">
                            Mochila: {ownedQty}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">{item.description}</p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {item.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => buyCatalogItem(item.id, 1)}
                      className="mt-3 flex w-full items-center justify-between rounded-xl bg-sky-500/20 px-3.5 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/30"
                    >
                      <span className="flex items-center gap-1.5">
                        <ShoppingBag className="h-3.5 w-3.5" /> Comprar
                      </span>
                      <span className="font-bold text-emerald-300">{formatCurrency(item.price)}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {effectiveTab === 'clothing' && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {SHOP_CLOTHING_CATALOG.map((offer) => {
                const owned = ownedClothingIds.includes(offer.styleId);
                return (
                  <div
                    key={offer.id}
                    className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3.5 py-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-6 w-6 rounded-full border border-white/30"
                        style={{ backgroundColor: offer.defaultColor }}
                      />
                      <div>
                        <div className="text-xs font-bold text-white">{offer.name}</div>
                        <div className="text-[10px] text-slate-400 uppercase">{offer.slot}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => buyAndEquipClothing(offer)}
                      className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        owned
                          ? 'bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                          : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                      }`}
                    >
                      {owned ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> Equipar
                        </>
                      ) : (
                        formatCurrency(offer.price)
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {effectiveTab === 'furniture' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-sky-400/25 bg-sky-500/10 p-4">
                <h3 className="text-sm font-bold text-white">Showroom de Móveis Solaria Design</h3>
                <p className="mt-1 text-xs text-slate-300">
                  Todos os 26 móveis exclusivos estão disponíveis com entrega instantânea direto no
                  Modo Decoração da sua Cobertura!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setVenueModalOpen(false);
                    onGoToPenthouseBuildMode();
                  }}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
                >
                  <Sofa className="h-4 w-4" />
                  Ir Decorar Minha Cobertura
                </button>
              </div>

              <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4">
                <h3 className="text-sm font-bold text-white">Concessionária Solaria Motors</h3>
                <p className="mt-1 text-xs text-slate-300">
                  Compre esportivos, SUVs, conversíveis e supercarros e personalize tudo na garagem
                  privativa do seu prédio!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setVenueModalOpen(false);
                    onOpenGarage();
                  }}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  Abrir Garagem & Concessionária
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function EffectPill({ label, delta }: { label: string; delta: number }) {
  const positive = delta >= 0;
  return (
    <span
      className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
        positive ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
      }`}
    >
      {label} {positive ? `+${delta}` : delta}
    </span>
  );
}
