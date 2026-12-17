import { Clock, Heart, MapPin, Navigation, Search, Users, X } from 'lucide-react';
import { useState } from 'react';
import { CITY_LOCATIONS, type LocationId } from '@/data/locations';
import { ALL_NPCS } from '@/data/npcs';
import { getNPCScheduleBlock } from '@/simulation/npcScheduler';
import {
  createInitialRelationship,
  RELATIONSHIP_STAGE_LABELS,
} from '@/simulation/relationship';
import { useGameStore } from '@/store/useGameStore';

interface ContactsModalUIProps {
  onGoToLocation: (locationId: LocationId) => void;
}

type ContactFilter = 'all' | 'male' | 'female' | 'dating';

export function ContactsModalUI({ onGoToLocation }: ContactsModalUIProps) {
  const open = useGameStore((s) => s.contactsModalOpen);
  const relationships = useGameStore((s) => s.relationships);
  const minuteOfDay = useGameStore((s) => s.clock.minuteOfDay);
  const setOpen = useGameStore((s) => s.setContactsModalOpen);

  const [filter, setFilter] = useState<ContactFilter>('all');
  const [query, setQuery] = useState('');

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filteredNpcs = ALL_NPCS.filter((npc) => {
    const rel = relationships[npc.id] ?? createInitialRelationship(npc.id);
    if (filter === 'male' && npc.gender !== 'male') return false;
    if (filter === 'female' && npc.gender !== 'female') return false;
    if (filter === 'dating' && rel.stage !== 'dating' && rel.stage !== 'crush') return false;
    if (q) {
      return (
        npc.name.toLowerCase().includes(q) ||
        npc.profession.toLowerCase().includes(q) ||
        npc.personalityTraits.some((t) => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const maleCount = ALL_NPCS.filter((n) => n.gender === 'male').length;
  const femaleCount = ALL_NPCS.filter((n) => n.gender === 'female').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md">
      <div className="flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-slate-900/95 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 p-5">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-pink-400" />
            <div>
              <h2 className="text-lg font-bold text-white">
                Contatos & Rotinas ({ALL_NPCS.length} NPCs Românticos)
              </h2>
              <p className="text-xs text-slate-400">
                {maleCount} homens · {femaleCount} mulheres · Todos adultos e namoráveis
                independente de gênero
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-xl bg-white/10 p-2 text-slate-200 hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-950/40 px-5 py-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', `Todos (${ALL_NPCS.length})`],
                ['female', `Mulheres (${femaleCount})`],
                ['male', `Homens (${maleCount})`],
                ['dating', 'Paquera / Namoro'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  filter === id
                    ? 'bg-pink-500 text-white'
                    : 'bg-white/10 text-slate-300 hover:bg-white/15'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar nome, profissão..."
              className="w-full rounded-xl border border-white/15 bg-slate-900 py-1.5 pr-3 pl-8 text-xs text-white outline-none focus:border-pink-400"
            />
          </div>
        </div>

        {/* NPC Cards Grid */}
        <div className="grid flex-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredNpcs.map((npc) => {
            const rel = relationships[npc.id] ?? createInitialRelationship(npc.id);
            const currentBlock = getNPCScheduleBlock(npc, minuteOfDay);
            const currentLoc = CITY_LOCATIONS.find((l) => l.id === currentBlock.locationId);

            return (
              <div
                key={npc.id}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-3.5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: npc.accentColor }}
                        />
                        <h3 className="text-xs font-bold text-white">
                          {npc.name}{' '}
                          <span className="font-normal text-slate-400">({npc.age})</span>
                        </h3>
                      </div>
                      <div className="text-[11px] text-sky-300">{npc.profession}</div>
                    </div>

                    <span className="flex items-center gap-1 rounded-full bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-200">
                      <Heart className="h-2.5 w-2.5 fill-rose-400 text-rose-400" />
                      {rel.affinity}
                    </span>
                  </div>

                  <div className="mt-1 text-[10px] text-slate-300">
                    Status: <strong className="text-white">{RELATIONSHIP_STAGE_LABELS[rel.stage]}</strong>
                  </div>

                  {/* Current Live Location */}
                  <div className="mt-2 rounded-xl border border-sky-400/20 bg-sky-500/10 px-2.5 py-1.5 text-[10px]">
                    <div className="flex items-center gap-1 font-semibold text-sky-200">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{currentLoc?.name ?? currentBlock.locationId}</span>
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-slate-300">
                      {currentBlock.activityLabel}
                    </div>
                  </div>

                  {/* Daily Routine Summary */}
                  <div className="mt-2 space-y-0.5 text-[10px] text-slate-400">
                    <div className="flex items-center gap-1 font-semibold tracking-wide text-slate-300 uppercase">
                      <Clock className="h-2.5 w-2.5" /> Rotina
                    </div>
                    {npc.schedule
                      .filter((b) => b.startHour >= 6)
                      .slice(0, 3)
                      .map((b) => {
                        const locName =
                          CITY_LOCATIONS.find((l) => l.id === b.locationId)?.name ?? b.locationId;
                        return (
                          <div key={`${npc.id}_${b.startHour}`} className="flex justify-between gap-2">
                            <span className="font-mono text-slate-300">
                              {String(b.startHour).padStart(2, '0')}h–{String(b.endHour).padStart(2, '0')}h
                            </span>
                            <span className="truncate text-right">{locName}</span>
                          </div>
                        );
                      })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onGoToLocation(currentBlock.locationId);
                  }}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-sky-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/30"
                >
                  <Navigation className="h-3 w-3" />
                  Ir até Local
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
