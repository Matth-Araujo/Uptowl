import {
  CalendarHeart,
  CheckCircle2,
  Gift,
  Heart,
  Home,
  MessageCircle,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { getCatalogItem } from '@/data/items';
import { CITY_LOCATIONS, type LocationId } from '@/data/locations';
import { getNPCById } from '@/data/npcs';
import {
  canAskToDateOfficially,
  canTriggerSpecialEvent,
  createInitialRelationship,
  isStageAtLeast,
  MAX_GIFTS_PER_DAY,
  RELATIONSHIP_STAGE_LABELS,
} from '@/simulation/relationship';
import { useGameStore } from '@/store/useGameStore';
import type { NPCDialogueChoice } from '@/types/npc';

type SocialTab = 'talk' | 'gift' | 'date' | 'quest';

const DATE_SPOTS: readonly LocationId[] = [
  'cafe_solaria',
  'bistro_aurora',
  'central_park',
  'coastal_boardwalk',
  'neon_club',
  'solaria_mall',
];

export function DialogueModalUI() {
  const activeNpcId = useGameStore((s) => s.activeDialogueNpcId);
  const relationships = useGameStore((s) => s.relationships);
  const inventory = useGameStore((s) => s.inventory);
  const penthouseGuestNpcId = useGameStore((s) => s.penthouseGuestNpcId);

  const closeDialogue = useGameStore((s) => s.closeNpcDialogue);
  const chooseNpcDialogue = useGameStore((s) => s.chooseNpcDialogue);
  const giveGiftToNpc = useGameStore((s) => s.giveGiftToNpc);
  const inviteNpcOnDate = useGameStore((s) => s.inviteNpcOnDate);
  const inviteNpcToPenthouse = useGameStore((s) => s.inviteNpcToPenthouse);
  const dismissPenthouseGuest = useGameStore((s) => s.dismissPenthouseGuest);
  const confessRomanceToNpc = useGameStore((s) => s.confessRomanceToNpc);
  const completeSpecialEventChoice = useGameStore((s) => s.completeSpecialEventChoice);
  const advanceNpcQuest = useGameStore((s) => s.advanceNpcQuest);

  const [tab, setTab] = useState<SocialTab>('talk');
  const [lastReply, setLastReply] = useState<string | null>(null);
  const [lastDelta, setLastDelta] = useState<number | null>(null);
  const [viewingSpecialEvent, setViewingSpecialEvent] = useState(false);

  if (!activeNpcId) return null;
  const npc = getNPCById(activeNpcId);
  if (!npc) return null;

  const rel = relationships[npc.id] ?? createInitialRelationship(npc.id);
  const dialogueNode = npc.dialogues[rel.stage];
  const canEvent = canTriggerSpecialEvent(npc, rel);
  const canConfess = canAskToDateOfficially(rel);

  const questUnlocked = isStageAtLeast(rel.stage, npc.personalQuest.minStage);
  const questCompleted = rel.questStep >= npc.personalQuest.steps.length;
  const activeQuestStep = !questCompleted ? npc.personalQuest.steps[rel.questStep] : undefined;

  const handleClose = () => {
    setLastReply(null);
    setLastDelta(null);
    setViewingSpecialEvent(false);
    setTab('talk');
    closeDialogue();
  };

  const handleChoice = (choice: NPCDialogueChoice) => {
    chooseNpcDialogue(npc.id, choice);
    setLastReply(choice.response);
    setLastDelta(choice.affinityDelta);
  };

  const handleSpecialChoice = (choice: NPCDialogueChoice) => {
    completeSpecialEventChoice(npc.id, choice);
    setLastReply(choice.response);
    setLastDelta(choice.affinityDelta);
    setViewingSpecialEvent(false);
  };

  const handleGiveGift = (itemId: string) => {
    const res = giveGiftToNpc(npc.id, itemId);
    if (res) {
      setLastReply(res.reactionText);
      setLastDelta(res.affinityDelta);
    }
  };

  const handleInviteDate = (locationId: LocationId) => {
    const res = inviteNpcOnDate(npc.id, locationId);
    if (res) {
      setLastReply(res.narrative);
      setLastDelta(res.affinityDelta);
    }
  };

  const handleInvitePenthouse = () => {
    const res = inviteNpcToPenthouse(npc.id);
    if (res && !res.accepted) {
      setLastReply(res.narrative);
      setLastDelta(0);
    } else if (res?.accepted) {
      setLastReply(null);
      setLastDelta(null);
      setTab('talk');
    }
  };

  const handleConfess = () => {
    const msg = confessRomanceToNpc(npc.id);
    if (msg) {
      setLastReply(msg);
      setLastDelta(12);
    }
  };

  const handleQuestAction = () => {
    const res = advanceNpcQuest(npc.id);
    if (res) {
      setLastReply(res.message);
      setLastDelta(res.affinityReward ?? null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md">
      <div className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-slate-900/95 text-slate-100 shadow-2xl">
        {/* Header with NPC Profile & Affinity Bar */}
        <div className="border-b border-white/10 p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: npc.accentColor }}
                />
                <h2 className="text-xl font-bold text-white">
                  {npc.name}{' '}
                  <span className="text-sm font-normal text-slate-400">({npc.age} anos)</span>
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    rel.stage === 'dating'
                      ? 'bg-rose-500/25 text-rose-200'
                      : rel.stage === 'crush'
                        ? 'bg-pink-500/20 text-pink-200'
                        : rel.stage === 'friend'
                          ? 'bg-sky-500/20 text-sky-200'
                          : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {RELATIONSHIP_STAGE_LABELS[rel.stage]}
                </span>
              </div>
              <p className="mt-0.5 text-xs font-medium text-sky-300">{npc.profession}</p>
              <p className="mt-1 text-xs text-slate-400">{npc.bio}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {npc.personalityTraits.map((trait) => (
                  <span
                    key={trait}
                    className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-slate-200"
                  >
                    {trait}
                  </span>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl bg-white/10 p-2 text-slate-200 transition hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Affinity Progress */}
          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-rose-300">
                <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
                Afinidade
              </span>
              <span className="font-mono font-bold text-white">{rel.affinity} / 100</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 via-pink-400 to-rose-500 transition-all duration-300"
                style={{ width: `${rel.affinity}%` }}
              />
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-4 gap-1 border-b border-white/10 bg-slate-950/40 p-2.5">
          {(
            [
              ['talk', 'Conversar', <MessageCircle key="t" className="h-3.5 w-3.5" />],
              ['gift', 'Presente', <Gift key="g" className="h-3.5 w-3.5" />],
              ['date', 'Encontros', <CalendarHeart key="d" className="h-3.5 w-3.5" />],
              ['quest', 'Missão & Evento', <Star key="q" className="h-3.5 w-3.5" />],
            ] as const
          ).map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setViewingSpecialEvent(false);
              }}
              className={`relative flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition ${
                tab === id
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {icon}
              <span>{label}</span>
              {id === 'quest' && canEvent && (
                <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-amber-400" />
              )}
            </button>
          ))}
        </div>

        {/* Reply / Speech Bubble Banner */}
        <div className="border-b border-white/10 bg-slate-950/55 px-5 py-3.5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm leading-relaxed text-slate-100">
              {viewingSpecialEvent
                ? npc.specialEvent.introText
                : lastReply ?? dialogueNode.greeting}
            </p>
            {lastDelta !== null && (
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                  lastDelta >= 0
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {lastDelta >= 0 ? `+${lastDelta}` : lastDelta} ❤
              </span>
            )}
          </div>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {viewingSpecialEvent ? (
            <div className="space-y-2.5">
              <div className="text-xs font-bold tracking-wider text-amber-300 uppercase">
                Evento Especial: {npc.specialEvent.title}
              </div>
              {npc.specialEvent.choices.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleSpecialChoice(ch)}
                  className="flex w-full items-center justify-between rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-left text-xs font-medium text-white transition hover:bg-amber-500/20"
                >
                  <span>{ch.text}</span>
                  <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
                </button>
              ))}
            </div>
          ) : tab === 'talk' ? (
            <div className="space-y-2.5">
              {dialogueNode.choices.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleChoice(ch)}
                  className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left text-xs font-medium text-slate-100 transition hover:border-sky-400/50 hover:bg-white/10"
                >
                  <span>{ch.text}</span>
                  <MessageCircle className="h-4 w-4 shrink-0 text-sky-400" />
                </button>
              ))}

              {penthouseGuestNpcId === npc.id ? (
                <button
                  type="button"
                  onClick={() => {
                    dismissPenthouseGuest();
                    handleClose();
                  }}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-500/40 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
                >
                  <Home className="h-4 w-4 text-slate-300" />
                  Encerrar visita na cobertura
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleInvitePenthouse}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-sky-400/40 bg-sky-500/20 px-4 py-2.5 text-xs font-bold text-sky-100 transition hover:bg-sky-500/30"
                >
                  <Home className="h-4 w-4 text-sky-300" />
                  Convidar {npc.name} para a Cobertura (afinidade ≥ 35)
                </button>
              )}
              {canConfess && (
                <button
                  type="button"
                  onClick={handleConfess}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-500 px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
                >
                  <Heart className="h-4 w-4 fill-white" />
                  Pedir {npc.name} em Namoro!
                </button>
              )}
            </div>
          ) : tab === 'gift' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Escolha um item da sua mochila para presentear:</span>
                <span>
                  Hoje: {rel.giftsGivenToday}/{MAX_GIFTS_PER_DAY}
                </span>
              </div>
              {inventory.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 p-5 text-center text-xs text-slate-400">
                  Sua mochila está vazia! Visite o <strong>Shopping Solaria Plaza</strong>,{' '}
                  <strong>Café Solaria</strong> ou <strong>Restaurante Aurora</strong> para comprar
                  presentes.
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {inventory.map((entry) => {
                    const item = getCatalogItem(entry.itemId);
                    if (!item) return null;
                    return (
                      <button
                        key={entry.itemId}
                        type="button"
                        disabled={rel.giftsGivenToday >= MAX_GIFTS_PER_DAY}
                        onClick={() => handleGiveGift(item.id)}
                        className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-left transition hover:border-pink-400/40 hover:bg-white/10 disabled:opacity-45"
                      >
                        <div>
                          <div className="text-xs font-bold text-white">
                            {item.name}{' '}
                            <span className="font-mono text-[10px] text-sky-300">
                              x{entry.quantity}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {item.tags.map((t) => `#${t}`).join(' ')}
                          </div>
                        </div>
                        <Gift className="h-4 w-4 text-pink-400" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : tab === 'date' ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Convide <strong>{npc.name}</strong> para um encontro (duração: 90 min). Acertar o
                local favorito rende bônus de afinidade e humor!
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {DATE_SPOTS.map((locId) => {
                  const loc = CITY_LOCATIONS.find((l) => l.id === locId);
                  if (!loc) return null;
                  const isFav = npc.favoriteDateLocationId === locId && rel.affinity >= 35;
                  return (
                    <button
                      key={locId}
                      type="button"
                      onClick={() => handleInviteDate(locId)}
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3.5 py-3 text-left transition hover:border-rose-400/45 hover:bg-white/10"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{loc.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {loc.district} {isFav ? '· ★ Local Favorito' : ''}
                        </div>
                      </div>
                      <CalendarHeart className="h-4 w-4 text-rose-400" />
                    </button>
                  );
                })}
              </div>
              {penthouseGuestNpcId === npc.id ? (
                <button
                  type="button"
                  onClick={() => {
                    dismissPenthouseGuest();
                    handleClose();
                  }}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-500/40 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
                >
                  <Home className="h-4 w-4 text-slate-300" />
                  Encerrar visita na cobertura
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleInvitePenthouse}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-sky-400/40 bg-sky-500/20 px-4 py-2.5 text-xs font-bold text-sky-100 transition hover:bg-sky-500/30"
                >
                  <Home className="h-4 w-4 text-sky-300" />
                  Convidar {npc.name} para a Cobertura (afinidade ≥ 35)
                </button>
              )}
              {canConfess && (
                <button
                  type="button"
                  onClick={handleConfess}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-500 px-4 py-2.5 text-xs font-bold text-white"
                >
                  <Heart className="h-4 w-4 fill-white" />
                  Pedir {npc.name} em Namoro!
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Special Event Card */}
              <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                      Evento Especial
                    </div>
                    <div className="text-sm font-bold text-white">{npc.specialEvent.title}</div>
                  </div>
                  {rel.completedEvents.includes(npc.specialEvent.id) ? (
                    <span className="flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Concluído
                    </span>
                  ) : canEvent ? (
                    <button
                      type="button"
                      onClick={() => setViewingSpecialEvent(true)}
                      className="rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                    >
                      Viver Evento
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      Requer: {RELATIONSHIP_STAGE_LABELS[npc.specialEvent.requiredStage]}
                    </span>
                  )}
                </div>
              </div>

              {/* Personal Quest Card */}
              <div className="rounded-2xl border border-sky-400/25 bg-sky-500/10 p-4">
                <div className="text-[10px] font-bold tracking-wider text-sky-300 uppercase">
                  Missão Pessoal
                </div>
                <div className="text-sm font-bold text-white">{npc.personalQuest.title}</div>

                {!questUnlocked ? (
                  <p className="mt-2 text-xs text-slate-400">
                    Alcance o nível{' '}
                    <strong>{RELATIONSHIP_STAGE_LABELS[npc.personalQuest.minStage]}</strong> para
                    desbloquear esta história pessoal.
                  </p>
                ) : questCompleted ? (
                  <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Missão pessoal concluída! Vocês criaram uma memória inesquecível.
                  </div>
                ) : activeQuestStep ? (
                  <div className="mt-2 space-y-2.5">
                    <p className="text-xs text-slate-200">
                      <strong>
                        Etapa {rel.questStep + 1}/{npc.personalQuest.steps.length}:
                      </strong>{' '}
                      {activeQuestStep.description}
                    </p>
                    <button
                      type="button"
                      onClick={handleQuestAction}
                      className="flex w-full items-center justify-between rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
                    >
                      <span>{activeQuestStep.promptText}</span>
                      <span>
                        +R$ {activeQuestStep.moneyReward} · +{activeQuestStep.affinityReward} ❤
                      </span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
