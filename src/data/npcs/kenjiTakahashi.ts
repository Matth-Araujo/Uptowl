import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const kenjiTakahashi: NPCDefinition = {
  id: 'npc_kenji_takahashi',
  name: 'Kenji Takahashi',
  age: 24,
  gender: 'male',
  profession: 'Barista & Ilustrador',
  bio: 'Barista talentoso no Café Solaria e ilustrador de quadrinhos nas horas vagas. Calmo, observador, gentil e com um humor sutil.',
  personalityTraits: ['Calmo', 'Observador', 'Gentil', 'Sonhador'],
  accentColor: '#f59e0b',
  appearance: sanitizeAppearance({
    gender: 'male',
    skinTone: '#f2cfb8',
    morphTargets: { height: -0.05, weight: -0.15, muscle: 0.2, curves: 0.0, faceWidth: -0.05, jawWidth: -0.05, cheekbones: 0.2, noseLength: -0.05, noseWidth: -0.05, mouthWidth: 0.0, lipFullness: 0.15, browHeight: 0.05, browArch: 0.1 },
    eyeShape: 'narrow',
    eyeColor: '#2e1d14',
    hairStyle: 'bob',
    hairLength: 0.55,
    hairColor: '#141418',
    facialMarks: { freckles: 0, beautyMark: true, scarId: null },
    makeup: { lipstickColor: null, lipstickOpacity: 0, blushOpacity: 0, eyelinerOpacity: 0 },
    outfit: { topId: 'top_hoodie', topColor: '#4d6b3c', bottomId: 'bottom_slim_jeans', bottomColor: '#18181b', shoesId: 'shoes_sneakers', shoesColor: '#f8fafc', accessoryId: 'acc_glasses', accessoryColor: '#18181b' },
  }),
  favoriteTags: ['coffee', 'art', 'music'],
  dislikedTags: ['fitness'],
  favoriteItemIds: ['item_artisan_espresso', 'item_art_book', 'item_rare_vinyl'],
  dislikedItemIds: ['item_protein_shake'],
  favoriteDateLocationId: 'cafe_solaria',
  schedule: [
    { startHour: 0, endHour: 7, locationId: 'cafe_solaria', activityLabel: 'Desenhando mangás de madrugada' },
    { startHour: 7, endHour: 15, locationId: 'cafe_solaria', activityLabel: 'Preparando latte art no Café Solaria' },
    { startHour: 15, endHour: 19, locationId: 'central_park', activityLabel: 'Ilustrando árvores e pessoas no Parque' },
    { startHour: 19, endHour: 24, locationId: 'solaria_mall', activityLabel: 'Garimpando livros e discos no Shopping' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'Oi! Posso fazer um desenho de coração na espuma do seu café — ou um dragão, você escolhe. Sou o Kenji.',
      choices: [
        { id: 'ken_a1', text: 'Quero o dragão! Você desenha fora do café também?', affinityDelta: 12, response: 'Kenji abre um sorriso tímido: "Sim! Estou criando minha primeira graphic novel sobre Solaria Bay."' },
        { id: 'ken_a2', text: 'Esse café tem uma energia muito boa por sua causa.', affinityDelta: 9, response: 'Obrigado! Gosto de deixar o lugar calmo pra quem precisa respirar.' },
        { id: 'ken_a3', text: 'Só quero cafeína pura, sem arte.', affinityDelta: -3, response: 'Haha, justo! Um espresso duplo saindo já.' },
      ],
    },
    friend: {
      greeting: 'Guardei a mesa perto da janela pra você! Estava testando uma torra nova que tem notas de caramelo.',
      choices: [
        { id: 'ken_f1', text: 'Posso ver as páginas novas da sua história em quadrinhos?', affinityDelta: 13, moodDelta: 8, response: 'Claro! Só não repara... o protagonista acabou ficando com um sorriso bem parecido com o seu.' },
        { id: 'ken_f2', text: 'Você sempre traz paz pro meu dia, Kenji.', affinityDelta: 11, response: 'Fico muito feliz em ouvir isso. Você também virou minha parte favorita da rotina.' },
      ],
    },
    crush: {
      greeting: 'Toda vez que o sininho da porta toca eu olho torcendo pra ser você... meio clichê, né?',
      choices: [
        { id: 'ken_c1', text: 'É o clichê mais fofo do mundo, e eu também venho só pra te ver.', affinityDelta: 16, moodDelta: 12, response: 'Kenji ajusta os óculos completamente corado: "Você acabou de melhorar minha semana inteira."' },
        { id: 'ken_c2', text: 'Vamos sair do café hoje e passear juntos pela orla?', affinityDelta: 12, response: 'Por você eu tiro o avental agora mesmo!' },
      ],
    },
    dating: {
      greeting: 'Oi, meu amor! Fiz um café especial e um desenho nosso tomando sol no parque.',
      choices: [
        { id: 'ken_d1', text: 'Quero emoldurar cada desenho seu!', affinityDelta: 14, moodDelta: 16, response: 'E eu quero desenhar mil memórias novas com você.' },
        { id: 'ken_d2', text: 'Vem ficar abraçadinho comigo ouvindo vinil hoje.', affinityDelta: 13, moodDelta: 15, response: 'Meu plano perfeito de todos os tempos.' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_kenji_sketchbook',
    title: 'Tarde de Ilustração Sob as Árvores',
    requiredStage: 'friend',
    locationId: 'central_park',
    introText: 'No gramado do Parque Central, Kenji mostra seu caderno secreto cheio de ilustrações delicadas dos momentos em que vocês conversaram.',
    choices: [
      { id: 'evt_ken_1', text: 'Elogiar a sensibilidade dele e encostar a cabeça no ombro dele', affinityDelta: 18, moodDelta: 18, response: 'Kenji sorri suavemente: "Nunca achei que alguém fosse me entender tão fácil assim."' },
      { id: 'evt_ken_2', text: 'Pedir para desenhar ele de volta rindo do resultado', affinityDelta: 15, moodDelta: 16, response: 'Ele ri genuinamente: "Ficou uma obra-prima! Vou guardar pra sempre."' },
    ],
  },
  personalQuest: {
    id: 'quest_kenji_zine',
    title: 'A Primeira Graphic Novel de Kenji',
    minStage: 'friend',
    steps: [
      { description: 'Leve um Livro de Arte & Arquitetura (Shopping Plaza) para Kenji usar como referência de cenários.', requiredItemId: 'item_art_book', promptText: 'Entregar o Livro de Arte para inspirar os cenários', completionResponse: 'Nossa, essas perspectivas de cidade são perfeitas! Agora consigo finalizar o capítulo final!', affinityReward: 15, moneyReward: 380 },
      { description: 'Converse com Kenji novamente para celebrar o lançamento independente do livro.', promptText: 'Celebrar o lançamento da graphic novel', completionResponse: 'Esgotou a primeira tiragem inteira!! E a dedicatória na primeira página é pra você.', affinityReward: 20, moneyReward: 750 },
    ],
  },
};
