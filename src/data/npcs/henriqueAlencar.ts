import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const henriqueAlencar: NPCDefinition = {
  id: 'npc_henrique_alencar',
  name: 'Henrique Alencar',
  age: 35,
  gender: 'male',
  profession: 'Empresário / Investidor',
  bio: 'Investidor visionário por trás de grandes empreendimentos em Solaria Bay. Reservado no começo, mas intensamente protetor quando confia.',
  personalityTraits: ['Ambicioso', 'Articulado', 'Reservado', 'Protetor'],
  accentColor: '#0ea5e9',
  appearance: sanitizeAppearance({
    gender: 'male',
    skinTone: '#e9be9e',
    morphTargets: { height: 0.45, weight: 0.0, muscle: 0.4, curves: 0.0, faceWidth: 0.0, jawWidth: 0.45, cheekbones: 0.35, noseLength: 0.1, noseWidth: -0.05, mouthWidth: 0.05, lipFullness: 0.1, browHeight: -0.1, browArch: 0.15 },
    eyeShape: 'narrow',
    eyeColor: '#64748b',
    hairStyle: 'undercut',
    hairLength: 0.35,
    hairColor: '#3a261b',
    facialMarks: { freckles: 0, beautyMark: false, scarId: null },
    makeup: { lipstickColor: null, lipstickOpacity: 0, blushOpacity: 0, eyelinerOpacity: 0 },
    outfit: { topId: 'top_blazer', topColor: '#1e3a8a', bottomId: 'bottom_tailored', bottomColor: '#18181b', shoesId: 'shoes_loafers', shoesColor: '#18181b', accessoryId: 'acc_sunglasses', accessoryColor: '#18181b' },
  }),
  favoriteTags: ['luxury', 'coffee', 'tech'],
  dislikedTags: ['nature'],
  favoriteItemIds: ['item_reserve_wine', 'item_luxury_perfume'],
  dislikedItemIds: ['item_flower_bouquet'],
  favoriteDateLocationId: 'bistro_aurora',
  schedule: [
    { startHour: 0, endHour: 7, locationId: 'penthouse_tower', activityLabel: 'Descansando em sua cobertura' },
    { startHour: 7, endHour: 10, locationId: 'cafe_solaria', activityLabel: 'Lendo relatórios financeiros com espresso' },
    { startHour: 10, endHour: 17, locationId: 'solaria_mall', activityLabel: 'Reuniões de negócios no distrito central' },
    { startHour: 17, endHour: 20, locationId: 'pulse_gym', activityLabel: 'Treino executivo no fim da tarde' },
    { startHour: 20, endHour: 24, locationId: 'bistro_aurora', activityLabel: 'Jantar e vinhos no Restaurante Aurora' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'Prazer, Henrique Alencar. Em Solaria Bay, tempo vale ouro — mas algo me diz que conversar com você vale o investimento.',
      choices: [
        { id: 'hen_a1', text: 'Gosto de pessoas com visão clara. No que está investindo agora?', affinityDelta: 11, response: 'Estou revitalizando a orla e apoiando startups locais. Gosto de quem faz perguntas inteligentes.' },
        { id: 'hen_a2', text: 'Você consegue desligar do trabalho em algum momento?', affinityDelta: 7, response: 'Raramente... mas talvez eu só precise da companhia certa para tentar.' },
        { id: 'hen_a3', text: 'Dinheiro não é tudo na vida, sabia?', affinityDelta: -4, response: 'Concordo, mas sem estratégia sonhos ficam no papel.' },
      ],
    },
    friend: {
      greeting: 'Você é uma das poucas pessoas nesta cidade que não se aproxima de mim só por interesse. Isso significa muito.',
      choices: [
        { id: 'hen_f1', text: 'Me importo com o Henrique de verdade, não com o seu cargo.', affinityDelta: 14, moodDelta: 8, response: 'Henrique relaxa os ombros e sorri: "Ouvir isso baixa todas as minhas defesas."' },
        { id: 'hen_f2', text: 'Qual foi o maior risco que você já correu?', affinityDelta: 10, response: 'Apostar tudo o que eu tinha em Solaria Bay dez anos atrás. E, pelo visto, valeu a pena.' },
      ],
    },
    crush: {
      greeting: 'Cancelei duas reuniões só na esperança de esbarrar com você hoje. Não estou me reconhecendo.',
      choices: [
        { id: 'hen_c1', text: 'Acho que esse é o melhor retorno sobre investimento que você já teve.', affinityDelta: 15, moodDelta: 12, response: 'Sem dúvida alguma. Deixa eu te levar para jantar hoje à noite.' },
        { id: 'hen_c2', text: 'Você fica ainda mais charmoso quando abaixa a guarda.', affinityDelta: 12, response: 'Só você consegue esse efeito em mim.' },
      ],
    },
    dating: {
      greeting: 'Meu porto seguro no meio desse caos corporativo. Como foi o seu dia, meu bem?',
      choices: [
        { id: 'hen_d1', text: 'Ficou perfeito agora que estou com você.', affinityDelta: 13, moodDelta: 15, response: 'Henrique beija sua mão com carinho: "Essa noite é inteira nossa."' },
        { id: 'hen_d2', text: 'Vamos dar uma volta de carro pela baía só nós dois?', affinityDelta: 12, moodDelta: 14, response: 'Sem celular, sem reuniões — só nós dois e o horizonte.' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_henrique_bay_toast',
    title: 'Brinde Privado no Restaurante Aurora',
    requiredStage: 'friend',
    locationId: 'bistro_aurora',
    introText: 'Henrique fecha a varanda privativa do Aurora ao anoitecer e confessa que, apesar do sucesso, nunca havia encontrado alguém com quem quisesse dividir o futuro.',
    choices: [
      { id: 'evt_hen_1', text: 'Dizer que ele não precisa carregar o mundo sozinho', affinityDelta: 18, moodDelta: 16, response: 'Ele segura suas mãos firme: "Com você do meu lado, eu realmente acredito nisso."' },
      { id: 'evt_hen_2', text: 'Brindar a um novo capítulo juntos em Solaria Bay', affinityDelta: 15, moodDelta: 15, response: 'Henrique sorri de verdade: "Ao nosso capítulo."' },
    ],
  },
  personalQuest: {
    id: 'quest_henrique_gala',
    title: 'O Fundo Cultural Solaria',
    minStage: 'friend',
    steps: [
      { description: 'Leve um Vinho Reserva Aurora para Henrique presentear os parceiros do fundo cultural.', requiredItemId: 'item_reserve_wine', promptText: 'Entregar o Vinho Reserva para a reunião do fundo', completionResponse: 'Excelente escolha! Os parceiros vão fechar o acordo ainda hoje.', affinityReward: 15, moneyReward: 650 },
      { description: 'Converse com Henrique novamente para celebrar a aprovação do projeto.', promptText: 'Celebrar o lançamento do Fundo Cultural', completionResponse: 'Aprovado por unanimidade! E fiz questão de te colocar como convidado(a) de honra.', affinityReward: 20, moneyReward: 1200 },
    ],
  },
};
