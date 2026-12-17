import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const mateusOliveira: NPCDefinition = {
  id: 'npc_mateus_oliveira',
  name: 'Mateus "Teo" Oliveira',
  age: 25,
  gender: 'male',
  profession: 'Músico / DJ',
  bio: 'DJ residente da Balada Eclipse Neon e produtor musical. Carismático, espontâneo, intenso e apaixonado pela vida noturna.',
  personalityTraits: ['Carismático', 'Espontâneo', 'Intenso', 'Criativo'],
  accentColor: '#ec4899',
  appearance: sanitizeAppearance({
    gender: 'male',
    skinTone: '#bd8358',
    morphTargets: { height: 0.15, weight: -0.05, muscle: 0.35, curves: 0.05, faceWidth: 0.0, jawWidth: 0.15, cheekbones: 0.25, noseLength: 0.0, noseWidth: 0.05, mouthWidth: 0.1, lipFullness: 0.3, browHeight: 0.05, browArch: 0.2 },
    eyeShape: 'round',
    eyeColor: '#63412c',
    hairStyle: 'curly_afro',
    hairLength: 0.65,
    hairColor: '#231f20',
    facialMarks: { freckles: 0.1, beautyMark: false, scarId: null },
    makeup: { lipstickColor: null, lipstickOpacity: 0, blushOpacity: 0, eyelinerOpacity: 0.2 },
    outfit: { topId: 'top_jacket', topColor: '#6d28d9', bottomId: 'bottom_joggers', bottomColor: '#18181b', shoesId: 'shoes_sneakers', shoesColor: '#ec4899', accessoryId: 'acc_necklace', accessoryColor: '#eab308' },
  }),
  favoriteTags: ['music', 'art', 'fashion'],
  dislikedTags: ['fitness'],
  favoriteItemIds: ['item_rare_vinyl', 'item_vip_pass'],
  dislikedItemIds: ['item_protein_shake'],
  favoriteDateLocationId: 'neon_club',
  schedule: [
    { startHour: 0, endHour: 10, locationId: 'neon_club', activityLabel: 'Finalizando set e dormindo tarde' },
    { startHour: 10, endHour: 14, locationId: 'cafe_solaria', activityLabel: 'Acordando com brunch e fones no ouvido' },
    { startHour: 14, endHour: 19, locationId: 'solaria_mall', activityLabel: 'Procurando vinis e peças streetwear' },
    { startHour: 19, endHour: 24, locationId: 'neon_club', activityLabel: 'Comandando a pista na Balada Eclipse Neon' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'Salve!! Curte um som eletrônico de respeito? Sou o Teo — hoje à noite a pista da Eclipse vai tremer!',
      choices: [
        { id: 'teo_a1', text: 'Amo música! Que estilo você toca nos seus sets?', affinityDelta: 12, response: 'House melódico, synthwave e uns grooves brasileiros! Te coloco na lista VIP!' },
        { id: 'teo_a2', text: 'Você tem uma energia contagiante, Teo.', affinityDelta: 9, response: 'Valeu! A vida é curta demais pra viver no volume baixo.' },
        { id: 'teo_a3', text: 'Prefiro silêncio absoluto.', affinityDelta: -4, response: 'Eita! Calma que eu também sei tocar umas faixas chill lo-fi.' },
      ],
    },
    friend: {
      greeting: 'Aê! Estava mixando uma batida nova agora há pouco — você tem que ouvir antes de todo mundo.',
      choices: [
        { id: 'teo_f1', text: 'Adoraria! Me empresta um lado do fone.', affinityDelta: 13, moodDelta: 10, response: 'Teo divide o fone contigo sorrindo: "Essa melodia saiu depois que a gente conversou!"' },
        { id: 'teo_f2', text: 'Você sonha em tocar em festivais grandes?', affinityDelta: 10, response: 'Demais! Mas começar iluminando as noites de Solaria Bay já é incrível.' },
      ],
    },
    crush: {
      greeting: 'Da cabine do DJ eu vejo centenas de pessoas... mas quando você entra na pista, eu só consigo olhar pra você.',
      choices: [
        { id: 'teo_c1', text: 'Então desce da cabine e vem dançar comigo!', affinityDelta: 16, moodDelta: 14, response: 'Deixo a faixa rodando no loop e vou correndo te encontrar!' },
        { id: 'teo_c2', text: 'Você faz o meu coração bater no ritmo da sua música.', affinityDelta: 13, response: 'Teo ri encantado: "Melhor letra que eu já ouvi na vida."' },
      ],
    },
    dating: {
      greeting: 'Oi, estrela da minha vida! Dediquei a faixa de abertura de hoje inteirinha pra você.',
      choices: [
        { id: 'teo_d1', text: 'A gente faz a melhor festa em qualquer lugar juntos!', affinityDelta: 14, moodDelta: 18, response: 'Seja na pista lotada ou na sala da cobertura, contigo é sempre mágico.' },
        { id: 'teo_d2', text: 'Quero aprender a mixar com você hoje!', affinityDelta: 12, moodDelta: 14, response: 'Aula particular com muitos beijos inclusos!' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_teo_rooftop_set',
    title: 'After Privado no Rooftop da Eclipse',
    requiredStage: 'friend',
    locationId: 'neon_club',
    introText: 'Quando a balada fecha, Teo liga uma caixa portátil no terraço sob as luzes neon e toca uma faixa acústica que compôs em segredo.',
    choices: [
      { id: 'evt_teo_1', text: 'Dançar bem colado com ele sob as luzes neon', affinityDelta: 18, moodDelta: 20, response: 'Teo encosta a testa na sua: "Esse silêncio com você vale mais que qualquer multidão."' },
      { id: 'evt_teo_2', text: 'Aplaudir e dizer que ele precisa lançar essa música', affinityDelta: 15, moodDelta: 16, response: 'Ele sorri emocionado: "Só vou lançar se você for a capa do álbum."' },
    ],
  },
  personalQuest: {
    id: 'quest_teo_debut_ep',
    title: 'O EP de Estreia do Teo',
    minStage: 'friend',
    steps: [
      { description: 'Leve um Disco de Vinil Edição Limitada (Shopping ou Balada) para Teo samplear no novo EP.', requiredItemId: 'item_rare_vinyl', promptText: 'Entregar o Disco de Vinil raro para o sample', completionResponse: 'MANO!! Esse groove é ouro puro! O EP vai ficar histórico!', affinityReward: 15, moneyReward: 420 },
      { description: 'Converse com Teo novamente para celebrar o lançamento do EP.', promptText: 'Celebrar o lançamento do EP nas paradas', completionResponse: 'Top 1 em Solaria Bay!! Vamos comemorar a noite inteira!', affinityReward: 20, moneyReward: 880 },
    ],
  },
};
