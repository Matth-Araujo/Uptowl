import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const claraVasconcelos: NPCDefinition = {
  id: 'npc_clara_vasconcelos',
  name: 'Clara Vasconcelos',
  age: 36,
  gender: 'female',
  profession: 'Curadora de Arte & Escritora',
  bio: 'Escritora premiada e curadora de galerias. Culta, misteriosa, empática e apaixonada por conversas profundas de madrugada.',
  personalityTraits: ['Culta', 'Misteriosa', 'Empática', 'Poética'],
  accentColor: '#10b981',
  appearance: sanitizeAppearance({
    gender: 'female',
    skinTone: '#f8e2d4',
    morphTargets: { height: 0.15, weight: -0.1, muscle: 0.15, curves: 0.48, faceWidth: -0.1, jawWidth: -0.15, cheekbones: 0.4, noseLength: 0.05, noseWidth: -0.15, mouthWidth: 0.05, lipFullness: 0.35, browHeight: 0.1, browArch: 0.35 },
    eyeShape: 'almond',
    eyeColor: '#15803d',
    hairStyle: 'medium_wave',
    hairLength: 0.85,
    hairColor: '#75291c',
    facialMarks: { freckles: 0.3, beautyMark: true, scarId: null },
    makeup: { lipstickColor: '#6b1230', lipstickOpacity: 0.72, blushOpacity: 0.2, eyelinerOpacity: 0.5 },
    outfit: { topId: 'top_blazer', topColor: '#059669', bottomId: 'bottom_skirt', bottomColor: '#18181b', shoesId: 'shoes_boots', shoesColor: '#5c4033', accessoryId: 'acc_glasses', accessoryColor: '#eab308' },
  }),
  favoriteTags: ['art', 'coffee', 'luxury'],
  dislikedTags: ['fitness'],
  favoriteItemIds: ['item_art_book', 'item_reserve_wine'],
  dislikedItemIds: ['item_protein_shake'],
  favoriteDateLocationId: 'cafe_solaria',
  schedule: [
    { startHour: 0, endHour: 8, locationId: 'cafe_solaria', activityLabel: 'Escrevendo capítulos de madrugada' },
    { startHour: 8, endHour: 13, locationId: 'cafe_solaria', activityLabel: 'Escrevendo seu novo romance no Café Solaria' },
    { startHour: 13, endHour: 19, locationId: 'solaria_mall', activityLabel: 'Curadoria de exposições na Galeria Plaza' },
    { startHour: 19, endHour: 24, locationId: 'bistro_aurora', activityLabel: 'Taça de vinho e conversas profundas' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'Você tem o olhar de quem guarda boas histórias... Sou Clara Vasconcelos. Que livro está vivendo agora?',
      choices: [
        { id: 'cla_a1', text: 'Um capítulo novo em Solaria Bay — e você acabou de entrar na trama.', affinityDelta: 12, response: 'Clara sorri intrigada: "Uma abertura promissora. Quero muito ler as próximas páginas."' },
        { id: 'cla_a2', text: 'Adoro literatura e arte. Sobre o que você escreve?', affinityDelta: 10, response: 'Sobre encontros improváveis em cidades luminosas. A vida real sempre supera a ficção.' },
        { id: 'cla_a3', text: 'Quase nunca leio livros.', affinityDelta: -4, response: 'Sem pressa — algumas histórias são melhores vividas do que lidas.' },
      ],
    },
    friend: {
      greeting: 'Sente-se comigo. O mundo lá fora anda barulhento demais, mas sua voz sempre me traz calma.',
      choices: [
        { id: 'cla_f1', text: 'Eu poderia passar a madrugada inteira conversando com você, Clara.', affinityDelta: 14, moodDelta: 8, response: 'Clara sorri com ternura: "E eu não notaria o amanhecer chegar."' },
        { id: 'cla_f2', text: 'Como está andando o seu novo livro?', affinityDelta: 10, response: 'Flui melhor a cada vez que nos encontramos. Você destravou minha inspiração.' },
      ],
    },
    crush: {
      greeting: 'Passei anos escrevendo sobre o amor em terceira pessoa... até você me fazer sentir tudo em primeira pessoa.',
      choices: [
        { id: 'cla_c1', text: 'Então vamos escrever essa história a quatro mãos, Clara.', affinityDelta: 16, moodDelta: 14, response: 'Clara segura sua mão suavemente: "Meu livro favorito nunca teve um início tão bonito."' },
        { id: 'cla_c2', text: 'Seu olhar verde me hipnotiza toda vez.', affinityDelta: 12, response: 'E o seu sorriso me desarma completamente.' },
      ],
    },
    dating: {
      greeting: 'Boa noite, meu amor. Separei um poema e uma garrafa de vinho para lermos juntos.',
      choices: [
        { id: 'cla_d1', text: 'Contigo cada dia parece poesia viva.', affinityDelta: 14, moodDelta: 16, response: 'Clara encosta a testa na sua: "Meu capítulo mais feliz."' },
        { id: 'cla_d2', text: 'Vamos ver a chuva cair pela janela da cobertura hoje.', affinityDelta: 13, moodDelta: 15, response: 'Chuva, luz baixa e você — cenário perfeito.' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_clara_book_launch',
    title: 'Noite de Autógrafos Privada',
    requiredStage: 'friend',
    locationId: 'cafe_solaria',
    introText: 'Após a sessão de autógrafos no Café Solaria, Clara entrega a você a primeira edição autografada do seu novo romance com uma dedicatória manuscrita cheia de afeto.',
    choices: [
      { id: 'evt_cla_1', text: 'Ler a dedicatória em voz baixa e abraçá-la demoradamente', affinityDelta: 18, moodDelta: 18, response: 'Clara sussurra emocionada: "Cada palavra ali é verdadeira."' },
      { id: 'evt_cla_2', text: 'Brindar com café quente celebrando o talento dela', affinityDelta: 15, moodDelta: 16, response: 'Ela sorri profundamente: "Obrigada por enxergar a minha alma."' },
    ],
  },
  personalQuest: {
    id: 'quest_clara_exhibition',
    title: 'Mostra Noturna de Solaria',
    minStage: 'friend',
    steps: [
      { description: 'Leve um Vinho Reserva Aurora (Restaurante Aurora) para o coquetel de abertura da curadoria de Clara.', requiredItemId: 'item_reserve_wine', promptText: 'Entregar o Vinho Reserva para o coquetel da mostra', completionResponse: 'Elegância absoluta! Os colecionadores vão ficar encantados com a recepção.', affinityReward: 15, moneyReward: 560 },
      { description: 'Converse com Clara novamente para celebrar o encerramento da mostra.', promptText: 'Celebrar o sucesso da Mostra Noturna', completionResponse: 'Foi a mostra mais visitada do ano!! Obrigada por tornar tudo tão especial.', affinityReward: 20, moneyReward: 1080 },
    ],
  },
};
