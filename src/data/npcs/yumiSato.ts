import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const yumiSato: NPCDefinition = {
  id: 'npc_yumi_sato',
  name: 'Yumi Sato',
  age: 25,
  gender: 'female',
  profession: 'Designer de Moda',
  bio: 'Estilista vanguardista da boutique do Shopping Solaria Plaza. Criativa, sofisticada, exigente consigo mesma e surpreendentemente doce com quem ama.',
  personalityTraits: ['Sofisticada', 'Criativa', 'Perfeccionista', 'Doce'],
  accentColor: '#f472b6',
  appearance: sanitizeAppearance({
    gender: 'female',
    skinTone: '#f8e2d4',
    morphTargets: { height: -0.1, weight: -0.2, muscle: 0.15, curves: 0.35, faceWidth: -0.1, jawWidth: -0.2, cheekbones: 0.35, noseLength: -0.05, noseWidth: -0.15, mouthWidth: 0.0, lipFullness: 0.3, browHeight: 0.1, browArch: 0.3 },
    eyeShape: 'upturned',
    eyeColor: '#2e1d14',
    hairStyle: 'bob',
    hairLength: 0.55,
    hairColor: '#6d28d9',
    facialMarks: { freckles: 0, beautyMark: true, scarId: null },
    makeup: { lipstickColor: '#be185d', lipstickOpacity: 0.7, blushOpacity: 0.3, eyelinerOpacity: 0.75 },
    outfit: { topId: 'top_crop', topColor: '#18181b', bottomId: 'bottom_skirt', bottomColor: '#f8fafc', shoesId: 'shoes_heels', shoesColor: '#18181b', accessoryId: 'acc_earrings', accessoryColor: '#f472b6' },
  }),
  favoriteTags: ['fashion', 'luxury', 'art'],
  dislikedTags: ['fitness'],
  favoriteItemIds: ['item_luxury_perfume', 'item_art_book'],
  dislikedItemIds: ['item_protein_shake'],
  favoriteDateLocationId: 'solaria_mall',
  schedule: [
    { startHour: 0, endHour: 9, locationId: 'solaria_mall', activityLabel: 'Costurando protótipos no ateliê' },
    { startHour: 9, endHour: 16, locationId: 'solaria_mall', activityLabel: 'Criando coleções na Boutique do Plaza' },
    { startHour: 16, endHour: 20, locationId: 'cafe_solaria', activityLabel: 'Desenhando croquis de moda no Café' },
    { startHour: 20, endHour: 24, locationId: 'neon_club', activityLabel: 'Observando tendências na Balada Eclipse' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'Uau, gostei da sua paleta de cores! Sou Yumi Sato — se precisar de estilo de passarela em Solaria Bay, fale comigo.',
      choices: [
        { id: 'yum_a1', text: 'Seu estilo é incrível! Está criando alguma coleção nova?', affinityDelta: 12, response: 'Obrigada!! Estou preparando uma linha futurista inspirada nas luzes noturnas da cidade.' },
        { id: 'yum_a2', text: 'Adoro moda, mas conforto vem primeiro pra mim.', affinityDelta: 8, response: 'E dá pra unir os dois perfeitamente! Esse é o segredo do bom design.' },
        { id: 'yum_a3', text: 'Acho moda fútil demais.', affinityDelta: -5, response: 'Moda é arte vestível! Mas tudo bem, cada um se expressa de um jeito.' },
      ],
    },
    friend: {
      greeting: 'Você chegou na hora certa! Estava insegura sobre o caimento desse casaco e confio demais no seu olhar.',
      choices: [
        { id: 'yum_f1', text: 'Você se cobra demais, Yumi — seu talento é óbvio!', affinityDelta: 14, moodDelta: 8, response: 'Yumi sorri aliviada: "Obrigada por sempre me lembrar de respirar e acreditar no meu trabalho."' },
        { id: 'yum_f2', text: 'Esse corte ficou digno de capa de revista!', affinityDelta: 11, response: 'Sério?! Agora sim vou colocar essa peça como destaque do desfile!' },
      ],
    },
    crush: {
      greeting: 'Criei uma peça exclusiva sob medida pensando em você... só estava sem coragem de admitir.',
      choices: [
        { id: 'yum_c1', text: 'Vou usar no nosso próximo encontro — só eu e você.', affinityDelta: 16, moodDelta: 12, response: 'Yumi cora com um sorriso doce: "Já quero ver você usando!"' },
        { id: 'yum_c2', text: 'Você é tão apaixonante quanto a arte que cria.', affinityDelta: 12, response: 'Você sempre sabe como acelerar meu coração.' },
      ],
    },
    dating: {
      greeting: 'Oi, meu amor! A gente é oficialmente o casal mais estiloso de Solaria Bay.',
      choices: [
        { id: 'yum_d1', text: 'E o mais apaixonado também!', affinityDelta: 14, moodDelta: 16, response: 'Yumi te dá um beijo rápido na bochecha: "Com toda certeza!"' },
        { id: 'yum_d2', text: 'Vamos passear pelo shopping e tomar um café juntos?', affinityDelta: 12, moodDelta: 14, response: 'Programa perfeito com você!' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_yumi_runway',
    title: 'Bastidores do Desfile Solaria Fashion',
    requiredStage: 'friend',
    locationId: 'solaria_mall',
    introText: 'Minutos antes do seu primeiro desfile no átrio do Shopping Plaza, Yumi está nervosa nos bastidores e pede sua companhia para acalmar as mãos trêmulas.',
    choices: [
      { id: 'evt_yum_1', text: 'Segurar as mãos dela e dizer que a coleção vai encantar todos', affinityDelta: 18, moodDelta: 18, response: 'Ela respira fundo sorrindo: "Com você na primeira fila eu não tenho medo de nada."' },
      { id: 'evt_yum_2', text: 'Ajudar no último ajuste de passarela e aplaudir de pé', affinityDelta: 16, moodDelta: 16, response: 'O desfile é ovacionado e Yumi corre direto para os seus braços!' },
    ],
  },
  personalQuest: {
    id: 'quest_yumi_capsule',
    title: 'Coleção Cápsula Solaria',
    minStage: 'friend',
    steps: [
      { description: 'Leve um Perfume Solaria Noir (Shopping Plaza) para Yumi compor a experiência sensorial do desfile.', requiredItemId: 'item_luxury_perfume', promptText: 'Entregar o Perfume Solaria Noir para o lançamento', completionResponse: 'Genial!! A assinatura olfativa vai deixar o público hipnotizado!', affinityReward: 15, moneyReward: 500 },
      { description: 'Converse com Yumi novamente para celebrar o sucesso da coleção.', promptText: 'Celebrar o sucesso da Coleção Cápsula', completionResponse: 'Vendeu tudo em 24 horas!! E fiz uma peça única só pra você.', affinityReward: 20, moneyReward: 920 },
    ],
  },
};
