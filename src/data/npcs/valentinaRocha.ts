import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const valentinaRocha: NPCDefinition = {
  id: 'npc_valentina_rocha',
  name: 'Valentina Rocha',
  age: 34,
  gender: 'female',
  profession: 'Empresária (Dona de Restaurante)',
  bio: 'Fundadora e proprietária do renomado Restaurante Aurora. Magnética, decidida, generosa e dona de uma presença inesquecível.',
  personalityTraits: ['Magnética', 'Decidida', 'Generosa', 'Sofisticada'],
  accentColor: '#e11d48',
  appearance: sanitizeAppearance({
    gender: 'female',
    skinTone: '#c89268',
    morphTargets: { height: 0.25, weight: -0.05, muscle: 0.25, curves: 0.6, faceWidth: -0.05, jawWidth: -0.05, cheekbones: 0.45, noseLength: 0.0, noseWidth: -0.1, mouthWidth: 0.1, lipFullness: 0.5, browHeight: 0.1, browArch: 0.4 },
    eyeShape: 'upturned',
    eyeColor: '#2e1d14',
    hairStyle: 'long_straight',
    hairLength: 0.9,
    hairColor: '#141418',
    facialMarks: { freckles: 0, beautyMark: true, scarId: null },
    makeup: { lipstickColor: '#b91c1c', lipstickOpacity: 0.85, blushOpacity: 0.3, eyelinerOpacity: 0.7 },
    outfit: { topId: 'top_blazer', topColor: '#881337', bottomId: 'bottom_skirt', bottomColor: '#18181b', shoesId: 'shoes_heels', shoesColor: '#18181b', accessoryId: 'acc_necklace', accessoryColor: '#eab308' },
  }),
  favoriteTags: ['luxury', 'food', 'fashion'],
  dislikedTags: ['tech'],
  favoriteItemIds: ['item_reserve_wine', 'item_luxury_perfume'],
  dislikedItemIds: ['item_smartwatch_band'],
  favoriteDateLocationId: 'bistro_aurora',
  schedule: [
    { startHour: 0, endHour: 8, locationId: 'bistro_aurora', activityLabel: 'Fechando o caixa e descansando' },
    { startHour: 8, endHour: 12, locationId: 'solaria_mall', activityLabel: 'Reuniões com fornecedores e compras' },
    { startHour: 12, endHour: 16, locationId: 'pulse_gym', activityLabel: 'Treino de pilates e bem-estar' },
    { startHour: 16, endHour: 24, locationId: 'bistro_aurora', activityLabel: 'Recebendo convidados VIP no Restaurante Aurora' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'Bem-vindo(a)! Sou Valentina Rocha. Construí o Aurora do zero porque acredito que a vida merece ser celebrada com excelência.',
      choices: [
        { id: 'val_a1', text: 'O restaurante é espetacular — dá pra sentir sua paixão em cada detalhe.', affinityDelta: 12, response: 'Valentina abre um sorriso encantador: "Obrigada! Adoro pessoas que enxergam além do óbvio."' },
        { id: 'val_a2', text: 'Você tem uma presença impressionante, Valentina.', affinityDelta: 10, response: 'E você não tem medo de dizer o que pensa. Gosto disso.' },
        { id: 'val_a3', text: 'Prefiro lugares mais simples.', affinityDelta: -3, response: 'Simplicidade tem seu charme, mas nunca subestime uma noite inesquecível.' },
      ],
    },
    friend: {
      greeting: 'Senta aqui comigo um minuto — hoje a taça é por minha conta. Você traz uma energia maravilhosa.',
      choices: [
        { id: 'val_f1', text: 'Adoro ouvir suas histórias de como construiu tudo isso.', affinityDelta: 13, moodDelta: 8, response: 'Não foi fácil, mas faria tudo de novo. E é muito bom poder dividir isso com você.' },
        { id: 'val_f2', text: 'Quando você tira folga pra se divertir também?', affinityDelta: 10, response: 'Quando você me convidar para sair do restaurante!' },
      ],
    },
    crush: {
      greeting: 'Já recebi celebridades e milionários aqui... mas só o seu nome na minha agenda me faz sorrir desse jeito.',
      choices: [
        { id: 'val_c1', text: 'Então fecha a agenda de hoje à noite só pra nós dois.', affinityDelta: 16, moodDelta: 12, response: 'Valentina sorri sedutora: "Fechado. Só você, eu e a vista da baía."' },
        { id: 'val_c2', text: 'Você me fascina desde o primeiro dia, Valentina.', affinityDelta: 12, response: 'O sentimento é completamente recíproco.' },
      ],
    },
    dating: {
      greeting: 'Boa noite, meu amor! O Aurora inteiro brilha mais quando você entra pela porta.',
      choices: [
        { id: 'val_d1', text: 'Você é o maior tesouro de Solaria Bay.', affinityDelta: 14, moodDelta: 16, response: 'E você é o dono(a) do meu coração.' },
        { id: 'val_d2', text: 'Vamos celebrar na minha cobertura sob as estrelas hoje!', affinityDelta: 13, moodDelta: 14, response: 'Já vou levar o melhor espumante da adega!' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_valentina_anniversary',
    title: 'Aniversário de 5 Anos do Aurora',
    requiredStage: 'friend',
    locationId: 'bistro_aurora',
    introText: 'Na noite de gala de 5 anos do Restaurante Aurora, Valentina faz um discurso emocionante e, na hora do brinde principal, ergue a taça olhando diretamente para você.',
    choices: [
      { id: 'evt_val_1', text: 'Subir ao lado dela e brindar ao futuro brilhante dela', affinityDelta: 18, moodDelta: 18, response: 'Valentina sussurra no seu ouvido: "Não quero celebrar mais nenhuma conquista sem você do meu lado."' },
      { id: 'evt_val_2', text: 'Convidá-la para uma dança lenta no salão iluminado', affinityDelta: 16, moodDelta: 18, response: 'Ela apoia o rosto no seu ombro: "A melhor noite do ano."' },
    ],
  },
  personalQuest: {
    id: 'quest_valentina_cellar',
    title: 'A Adega de Ouro do Aurora',
    minStage: 'friend',
    steps: [
      { description: 'Leve uma Caixa de Trufas Belgas (Café ou Restaurante) para Valentina harmonizar com os novos vinhos da adega.', requiredItemId: 'item_gourmet_truffles', promptText: 'Entregar as Trufas Belgas para a degustação da adega', completionResponse: 'Perfeito!! A combinação ficou digna de estrela Michelin!', affinityReward: 15, moneyReward: 580 },
      { description: 'Converse com Valentina novamente para celebrar a inauguração da adega.', promptText: 'Celebrar a inauguração da Adega de Ouro', completionResponse: 'Um sucesso absoluto! Obrigada por ser meu braço direito e minha inspiração.', affinityReward: 20, moneyReward: 1150 },
    ],
  },
};
