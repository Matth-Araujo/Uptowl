import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const liamCarter: NPCDefinition = {
  id: 'npc_liam_carter',
  name: 'Liam Carter',
  age: 30,
  gender: 'male',
  profession: 'Arquiteto & Designer de Interiores',
  bio: 'Arquiteto apaixonado por design escandinavo, luz natural e espaços acolhedores. Criativo, detalhista, gentil e apaixonado por estética.',
  personalityTraits: ['Criativo', 'Detalhista', 'Gentil', 'Sofisticado'],
  accentColor: '#34d399',
  appearance: sanitizeAppearance({
    gender: 'male',
    skinTone: '#f8e2d4',
    morphTargets: { height: 0.25, weight: -0.05, muscle: 0.3, curves: 0.0, faceWidth: -0.05, jawWidth: 0.2, cheekbones: 0.3, noseLength: 0.05, noseWidth: -0.1, mouthWidth: 0.05, lipFullness: 0.15, browHeight: 0.05, browArch: 0.15 },
    eyeShape: 'almond',
    eyeColor: '#15803d',
    hairStyle: 'short_textured',
    hairLength: 0.5,
    hairColor: '#a84323',
    facialMarks: { freckles: 0.6, beautyMark: false, scarId: null },
    makeup: { lipstickColor: null, lipstickOpacity: 0, blushOpacity: 0, eyelinerOpacity: 0 },
    outfit: { topId: 'top_hoodie', topColor: '#e7e5e4', bottomId: 'bottom_tailored', bottomColor: '#b47b49', shoesId: 'shoes_loafers', shoesColor: '#5c4033', accessoryId: 'acc_glasses', accessoryColor: '#18181b' },
  }),
  favoriteTags: ['art', 'coffee', 'luxury'],
  dislikedTags: ['music'],
  favoriteItemIds: ['item_art_book', 'item_artisan_espresso'],
  dislikedItemIds: ['item_vip_pass'],
  favoriteDateLocationId: 'cafe_solaria',
  schedule: [
    { startHour: 0, endHour: 8, locationId: 'penthouse_tower', activityLabel: 'Projetando plantas em sua prancheta' },
    { startHour: 8, endHour: 15, locationId: 'solaria_mall', activityLabel: 'Curadoria de móveis no Showroom Plaza' },
    { startHour: 15, endHour: 19, locationId: 'cafe_solaria', activityLabel: 'Desenhando croquis com espresso' },
    { startHour: 19, endHour: 24, locationId: 'bistro_aurora', activityLabel: 'Jantar tranquilo apreciando o design do salão' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'Olá! Reparei que você tem um ótimo senso estético. Sou Liam Carter, arquiteto — adoro a luz dessa cidade.',
      choices: [
        { id: 'liam_a1', text: 'Estou decorando minha cobertura na Torre Solaria!', affinityDelta: 12, response: 'Sério?! Aquelas janelas piso-teto são um sonho de qualquer arquiteto! Adoraria conhecer.' },
        { id: 'liam_a2', text: 'Qual estilo de decoração você mais recomenda?', affinityDelta: 9, response: 'Madeira clara, tecidos macios e deixar a luz natural ser a protagonista.' },
        { id: 'liam_a3', text: 'Pra mim qualquer parede branca serve.', affinityDelta: -4, response: 'Haha, minimalismo extremo! Mas um toque de calor muda o humor de qualquer casa.' },
      ],
    },
    friend: {
      greeting: 'Que bom te encontrar! Trouxe umas amostras de acabamento que achei a cara da sua cobertura.',
      choices: [
        { id: 'liam_f1', text: 'Você é tão atencioso, Liam. Adoro conversar contigo.', affinityDelta: 13, moodDelta: 8, response: 'Liam sorri com as sardas corando: "É fácil ser atencioso com alguém tão especial."' },
        { id: 'liam_f2', text: 'O que você mais ama em desenhar casas?', affinityDelta: 10, response: 'Criar lugares onde as pessoas realmente sintam vontade de voltar no fim do dia.' },
      ],
    },
    crush: {
      greeting: 'Passei a semana desenhando a casa dos meus sonhos... e percebi que ela só faz sentido se você estiver nela.',
      choices: [
        { id: 'liam_c1', text: 'Acho que podemos construir esse lugar juntos, Liam.', affinityDelta: 16, moodDelta: 12, response: 'Você acabou de fazer o projeto mais bonito do meu coração.' },
        { id: 'liam_c2', text: 'Você é doce de um jeito raro hoje em dia.', affinityDelta: 12, response: 'E você me faz querer ser ainda melhor.' },
      ],
    },
    dating: {
      greeting: 'Oi, meu lar favorito! Vamos tomar um café quentinho e planejar nosso fim de semana?',
      choices: [
        { id: 'liam_d1', text: 'Qualquer espaço vira lar quando você está perto.', affinityDelta: 14, moodDelta: 16, response: 'Liam te abraça ternamente: "Palavras perfeitas."' },
        { id: 'liam_d2', text: 'Vem me ajudar a escolher móveis novos pra nossa cobertura!', affinityDelta: 13, moodDelta: 14, response: 'Já estou com a trena e o coração prontos!' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_liam_blueprint',
    title: 'Croqui da Cobertura dos Sonhos',
    requiredStage: 'friend',
    locationId: 'cafe_solaria',
    introText: 'No Café Solaria, Liam desenha em um caderno aquarelado uma versão acolhedora da cobertura de vocês dois com plantas na varanda e luz dourada entrando pelas janelas.',
    choices: [
      { id: 'evt_liam_1', text: 'Segurar a mão dele sobre o desenho e dizer que amou', affinityDelta: 18, moodDelta: 18, response: 'Liam sorri encantado: "Guardo esse desenho como uma promessa nossa."' },
      { id: 'evt_liam_2', text: 'Desenhar dois cafés fumegantes na varanda do croqui', affinityDelta: 15, moodDelta: 16, response: 'Ele ri feliz: "O detalhe que faltava pra ficar perfeito."' },
    ],
  },
  personalQuest: {
    id: 'quest_liam_design_award',
    title: 'Prêmio Solaria de Arquitetura',
    minStage: 'friend',
    steps: [
      { description: 'Leve um Livro de Arte & Arquitetura (Shopping Plaza) para Liam finalizar a apresentação do concurso.', requiredItemId: 'item_art_book', promptText: 'Entregar o Livro de Arte & Arquitetura para Liam', completionResponse: 'Incrível!! Essa referência fechou o conceito com chave de ouro!', affinityReward: 15, moneyReward: 480 },
      { description: 'Converse com Liam novamente para saber o resultado da premiação.', promptText: 'Celebrar o resultado do Prêmio de Arquitetura', completionResponse: 'Ganhamos o prêmio de Melhor Design Residencial!! Obrigado por torcer por mim.', affinityReward: 20, moneyReward: 950 },
    ],
  },
};
