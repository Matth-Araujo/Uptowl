import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const arthurValenca: NPCDefinition = {
  id: 'npc_arthur_valenca',
  name: 'Arthur Valença',
  age: 38,
  gender: 'male',
  profession: 'Advogado Criminalista',
  bio: 'Advogado renomado de postura impecável e mente afiada. Estrategista, elegante, sedutor e apaixonado por debates inteligentes.',
  personalityTraits: ['Estrategista', 'Elegante', 'Sedutor', 'Perspicaz'],
  accentColor: '#64748b',
  appearance: sanitizeAppearance({
    gender: 'male',
    skinTone: '#dfb08c',
    morphTargets: { height: 0.4, weight: 0.0, muscle: 0.35, curves: 0.0, faceWidth: 0.05, jawWidth: 0.4, cheekbones: 0.35, noseLength: 0.1, noseWidth: 0.0, mouthWidth: 0.05, lipFullness: 0.1, browHeight: -0.1, browArch: 0.2 },
    eyeShape: 'hooded',
    eyeColor: '#1d4ed8',
    hairStyle: 'undercut',
    hairLength: 0.4,
    hairColor: '#94a3b8',
    facialMarks: { freckles: 0, beautyMark: false, scarId: null },
    makeup: { lipstickColor: null, lipstickOpacity: 0, blushOpacity: 0, eyelinerOpacity: 0 },
    outfit: { topId: 'top_blazer', topColor: '#334155', bottomId: 'bottom_tailored', bottomColor: '#18181b', shoesId: 'shoes_loafers', shoesColor: '#18181b', accessoryId: 'acc_glasses', accessoryColor: '#eab308' },
  }),
  favoriteTags: ['luxury', 'coffee', 'art'],
  dislikedTags: ['fitness'],
  favoriteItemIds: ['item_reserve_wine', 'item_art_book'],
  dislikedItemIds: ['item_protein_shake'],
  favoriteDateLocationId: 'bistro_aurora',
  schedule: [
    { startHour: 0, endHour: 8, locationId: 'penthouse_tower', activityLabel: 'Estudando processos em casa' },
    { startHour: 8, endHour: 12, locationId: 'solaria_mall', activityLabel: 'Reuniões jurídicas no centro' },
    { startHour: 12, endHour: 15, locationId: 'bistro_aurora', activityLabel: 'Almoço executivo no Aurora' },
    { startHour: 15, endHour: 19, locationId: 'cafe_solaria', activityLabel: 'Espresso e leitura de autos no Café' },
    { startHour: 19, endHour: 24, locationId: 'bistro_aurora', activityLabel: 'Vinho e conversa elegante à noite' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'Arthur Valença, ao seu dispor. Raro encontrar alguém com presença tão marcante — diga-me, você prefere razão ou paixão?',
      choices: [
        { id: 'art_a1', text: 'Paixão guiada por estratégia. E você, doutor?', affinityDelta: 12, response: 'Arthur levanta a sobrancelha admirado: "Uma resposta digna do tribunal. Gostei muito de você."' },
        { id: 'art_a2', text: 'Depende de quem está sentado à minha frente.', affinityDelta: 10, response: 'Touché. Já vejo que nossas conversas serão fascinantes.' },
        { id: 'art_a3', text: 'Não gosto de jogos mentais.', affinityDelta: -4, response: 'Não é jogo — é apenas a arte de conhecer alguém a fundo.' },
      ],
    },
    friend: {
      greeting: 'Estava justamente pensando em você. Poucas pessoas conseguem acompanhar meu ritmo de raciocínio — e me fazer rir no processo.',
      choices: [
        { id: 'art_f1', text: 'Você adora provocar, mas no fundo tem um coração enorme.', affinityDelta: 14, moodDelta: 8, response: 'Cuidado... espalhar esse segredo pode arruinar minha fama de implacável.' },
        { id: 'art_f2', text: 'Qual foi a causa mais difícil que você já defendeu?', affinityDelta: 10, response: 'A de um inocente contra um gigante corporativo. Vencer pela justiça não tem preço.' },
      ],
    },
    crush: {
      greeting: 'Confesso algo inédito: perdi completamente a linha de argumentação só de pensar no nosso último encontro.',
      choices: [
        { id: 'art_c1', text: 'Declaro você culpado de me conquistar, Arthur.', affinityDelta: 16, moodDelta: 12, response: 'Arthur ri baixo, encantado: "Aceito a sentença — se puder cumpri-la ao seu lado."' },
        { id: 'art_c2', text: 'Quero um jantar à luz de velas com você hoje.', affinityDelta: 12, response: 'Considere a mesa reservada e o melhor vinho aberto.' },
      ],
    },
    dating: {
      greeting: 'Boa noite, meu amor. Em qualquer tribunal do mundo, escolher você continuaria sendo minha melhor decisão.',
      choices: [
        { id: 'art_d1', text: 'Você sabe exatamente como me deixar sem palavras.', affinityDelta: 14, moodDelta: 16, response: 'E olha que eu ainda estou só começando.' },
        { id: 'art_d2', text: 'Vem relaxar na minha cobertura com vista pra cidade.', affinityDelta: 13, moodDelta: 14, response: 'Sua cobertura, uma taça de vinho e você — não existe lugar melhor.' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_arthur_verdict',
    title: 'Jantar Após o Veredito',
    requiredStage: 'friend',
    locationId: 'bistro_aurora',
    introText: 'Após encerrar um julgamento midiático, Arthur pede que você o encontre no Restaurante Aurora para comemorar longe dos holofotes.',
    choices: [
      { id: 'evt_art_1', text: 'Elogiar a integridade dele e brindar juntos', affinityDelta: 18, moodDelta: 16, response: 'Arthur sorri profundamente: "Com você eu me lembro por que escolhi essa profissão."' },
      { id: 'evt_art_2', text: 'Fazer um brinde provocador ao charme dele', affinityDelta: 15, moodDelta: 16, response: 'Ele dá uma risada elegante: "Você realmente sabe lidar comigo."' },
    ],
  },
  personalQuest: {
    id: 'quest_arthur_pro_bono',
    title: 'Defesa Pro Bono da Comunidade',
    minStage: 'friend',
    steps: [
      { description: 'Leve uma Caixa de Trufas Belgas (Café ou Restaurante) para Arthur agradecer à equipe que virou a noite no caso.', requiredItemId: 'item_gourmet_truffles', promptText: 'Entregar as Trufas Belgas para a equipe do escritório', completionResponse: 'Gestos elegantes movem montanhas. A equipe vai adorar!', affinityReward: 15, moneyReward: 500 },
      { description: 'Fale com Arthur novamente para saber o veredito final.', promptText: 'Ouvir o resultado do caso comunitário', completionResponse: 'Ganhamos a causa e salvamos o centro cultural do bairro! Obrigado por me inspirar.', affinityReward: 20, moneyReward: 1100 },
    ],
  },
};
