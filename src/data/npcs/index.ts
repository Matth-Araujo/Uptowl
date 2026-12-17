import { arthurValenca } from '@/data/npcs/arthurValenca';
import { beatrizCosta } from '@/data/npcs/beatrizCosta';
import { camilaDuarte } from '@/data/npcs/camilaDuarte';
import { cauaRibeiro } from '@/data/npcs/cauaRibeiro';
import { claraVasconcelos } from '@/data/npcs/claraVasconcelos';
import { diegoSantana } from '@/data/npcs/diegoSantana';
import { gabrielNogueira } from '@/data/npcs/gabrielNogueira';
import { helenaPires } from '@/data/npcs/helenaPires';
import { henriqueAlencar } from '@/data/npcs/henriqueAlencar';
import { isabelaPrado } from '@/data/npcs/isabelaPrado';
import { kenjiTakahashi } from '@/data/npcs/kenjiTakahashi';
import { liamCarter } from '@/data/npcs/liamCarter';
import { lucasMoretti } from '@/data/npcs/lucasMoretti';
import { mateusOliveira } from '@/data/npcs/mateusOliveira';
import { mayaFerreira } from '@/data/npcs/mayaFerreira';
import { nadiaHaddad } from '@/data/npcs/nadiaHaddad';
import { rafaelSilva } from '@/data/npcs/rafaelSilva';
import { sofiaMendes } from '@/data/npcs/sofiaMendes';
import { valentinaRocha } from '@/data/npcs/valentinaRocha';
import { yumiSato } from '@/data/npcs/yumiSato';
import type { NPCDefinition } from '@/types/npc';

/**
 * Registry of all 20 romanceable adult NPCs (10 men + 10 women).
 * Each NPC lives in its own isolated file under src/data/npcs/ for easy expansion.
 */
export const ALL_NPCS: readonly NPCDefinition[] = [
  // 10 Men
  lucasMoretti,
  rafaelSilva,
  henriqueAlencar,
  kenjiTakahashi,
  diegoSantana,
  gabrielNogueira,
  mateusOliveira,
  arthurValenca,
  cauaRibeiro,
  liamCarter,
  // 10 Women
  sofiaMendes,
  camilaDuarte,
  yumiSato,
  beatrizCosta,
  valentinaRocha,
  mayaFerreira,
  isabelaPrado,
  claraVasconcelos,
  nadiaHaddad,
  helenaPires,
] as const;

export const NPC_MAP = new Map<string, NPCDefinition>(ALL_NPCS.map((n) => [n.id, n]));

export function getNPCById(id: string): NPCDefinition | undefined {
  return NPC_MAP.get(id);
}
