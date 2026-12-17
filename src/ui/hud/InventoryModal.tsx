import { Backpack, Sparkles, X } from 'lucide-react';
import { getCatalogItem } from '@/data/items';
import { useGameStore } from '@/store/useGameStore';

export function InventoryModal() {
  const open = useGameStore((s) => s.inventoryModalOpen);
  const inventory = useGameStore((s) => s.inventory);
  const setOpen = useGameStore((s) => s.setInventoryModalOpen);
  const consumeInventoryItem = useGameStore((s) => s.consumeInventoryItem);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md">
      <div className="w-full max-w-lg rounded-3xl border border-white/15 bg-slate-900/95 p-5 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Backpack className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="text-lg font-bold text-white">Mochila & Presentes</h2>
              <p className="text-xs text-slate-400">
                Use consumíveis ou guarde presentes para os NPCs (Fase 5)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-xl bg-white/10 p-2 text-slate-200 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {inventory.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
            Sua mochila está vazia. Visite o <strong>Café Solaria</strong>,{' '}
            <strong>Shopping Plaza</strong> ou <strong>Restaurante Aurora</strong> para comprar
            itens e presentes!
          </div>
        ) : (
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {inventory.map((entry) => {
              const item = getCatalogItem(entry.itemId);
              if (!item) return null;
              return (
                <div
                  key={entry.itemId}
                  className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5"
                >
                  <div>
                    <div className="text-xs font-bold text-white">
                      {item.name}{' '}
                      <span className="ml-1 rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                        x{entry.quantity}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">{item.description}</div>
                  </div>
                  {item.consumeEffects ? (
                    <button
                      type="button"
                      onClick={() => consumeInventoryItem(item.id)}
                      className="flex items-center gap-1 rounded-xl bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Usar
                    </button>
                  ) : (
                    <span className="rounded-lg bg-white/10 px-2.5 py-1 text-[10px] font-medium text-slate-300">
                      Presente
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
