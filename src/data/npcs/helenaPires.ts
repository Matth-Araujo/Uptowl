import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const helenaPires: NPCDefinition = {
  id: 'npc_helena_pires',
  name: 'Helena Pires',
  age: 26,
  gender: 'female',
  profession: 'Jornalista Investigativa',
  bio: 'Repórter curiosa e destemida do portal Solaria Hoje. Rápida no raciocínio, idealista, cativante e sempre no rastro de uma grande matéria.',
  personalityTraits: ['Curiosa', 'Corajosa', 'Rápida', 'Idealista'],
  accentColor: '#38bdf8',
  appearance: sanitizeAppearance({
    gender: 'female',
    skinTone: '#d49d76',
    morphTargets: { height: 0.05, weight: -0.05, muscle: 0.25, curves: 0.45, faceWidth: -0.05, jawWidth: -0.1, cheekbones: 0.3, noseLength: 0.0, noseWidth: -0.05, mouthWidth: 0.08, lipFullness: 0.35, browHeight: 0.08, browArch: 0.25 },
    eyeShape: 'almond',
    eyeColor: '#6f7339',
    hairStyle: 'bob',
    hairLength: 0.65,
    hairColor: '#3a261b',
    facialMarks: { freckles: 0.2, beautyMark: true, scarId: null },
    makeup: { lipstickColor: '#e15b64', lipstickOpacity: 0.55, blushOpacity: 0.25, eyelinerOpacity: 0.45 },
    outfit: { topId: 'top_blazer', topColor: '#b47b49', bottomId: 'bottom_slim_jeans', bottomColor: '#1e3a8a', shoesId: 'shoes_boots', shoesColor: '#5c4033', accessoryId: null, accessoryColor: '#18181b' },
  }),
  favoriteTags: ['coffee', 'art', 'nature'],
  dislikedTags: ['luxury'],
  favoriteItemIds: ['item_artisan_espresso', 'item_polaroid_pack'],
  dislikedItemIds: ['item_luxury_perfume'],
  favoriteDateLocationId: 'cafe_solaria',
  schedule: [
    { startHour: 0, endHour: 7, locationId: 'cafe_solaria', activityLabel: 'Fechando edição da manhã com café' },
    { startHour: 7, endHour: 12, locationId: 'cafe_solaria', activityLabel: 'Entrevistando fontes no Café Solaria' },
    { startHour: 12, endHour: 17, locationId: 'central_park', activityLabel: 'Apurando matérias culturais no Parque' },
    { startHour: 17, endHour: 21, locationId: 'bistro_aurora', activityLabel: 'Jantar e pautas na Orla Sul' },
    { startHour: 21, endHour: 24, locationId: 'neon_club', activityLabel: 'Cobrindo a cena noturna da Balada Eclipse' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'Ei! Off the record: o que está achando de Solaria Bay até agora? Sou Helena Pires, jornalista.',
      choices: [
        { id: 'hel_a1', text: 'Estou amando! E adoraria ler suas matérias sobre a cidade.', affinityDelta: 12, response: 'Helena sorri animada: "Oba, mais um leitor fiel! Essa cidade tem segredos e histórias incríveis em cada rua."' },
        { id: 'hel_a2', text: 'Você nunca larga o bloquinho de anotações, né?', affinityDelta: 9, response: 'Nunca! As melhores histórias aparecem quando a gente menos espera — tipo agora.' },
        { id: 'hel_a3', text: 'Prefiro ficar longe de repórteres.', affinityDelta: -4, response: 'Prometo que estou de folga agora — zero entrevistas, só conversa boa!' },
      ],
    },
    friend: {
      greeting: 'Olha a minha fonte favorita de boas risadas! Precisava mesmo dar uma pausa nos prazos da redação.',
      choices: [
        { id: 'hel_f1', text: 'Admiro demais a sua coragem buscando sempre a verdade, Helena.', affinityDelta: 14, moodDelta: 8, response: 'Helena se ilumina: "Às vezes o jornalismo cansa, mas ouvir isso de você renova tudo!"' },
        { id: 'hel_f2', text: 'Qual é a grande pauta que você está investigando agora?', affinityDelta: 10, response: 'Uma série especial sobre artistas e empreendedores que transformaram Solaria Bay!' },
      ],
    },
    crush: {
      greeting: 'Furo de reportagem exclusivo: acho que estou completamente apaixonada por você.',
      choices: [
        { id: 'hel_c1', text: 'Pode publicar na capa de amanhã que o sentimento é mútuo!', affinityDelta: 16, moodDelta: 14, response: 'Helena ri apaixonada: "Melhor manchete da minha carreira inteira!"' },
        { id: 'hel_c2', text: 'Com você a vida nunca é entediante, Helena.', affinityDelta: 12, response: 'E eu quero viver todas as próximas aventuras ao seu lado.' },
      ],
    },
    dating: {
      greeting: 'Oi, meu amor!! Pronta pra mais um dia de café, risadas e descobertas juntos?',
      choices: [
        { id: 'hel_d1', text: 'Você é a melhor história que já aconteceu na minha vida.', affinityDelta: 14, moodDelta: 16, response: 'Helena te abraça apertado: "E a nossa história está só no começo!"' },
        { id: 'hel_d2', text: 'Vamos explorar a orla hoje sem pensar em trabalho!', affinityDelta: 13, moodDelta: 15, response: 'Celular no silencioso e coração todo seu!' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_helena_frontpage',
    title: 'Café da Manhã da Primeira Capa',
    requiredStage: 'friend',
    locationId: 'cafe_solaria',
    introText: 'De manhã cedo, Helena chega correndo no Café Solaria com o jornal recém-impresso mostrando sua grande reportagem na capa — e agradece por você ter estado ao lado dela durante toda a apuração.',
    choices: [
      { id: 'evt_hel_1', text: 'Erguer a xícara celebrando a jornalista brilhante que ela é', affinityDelta: 18, moodDelta: 18, response: 'Helena sorri radiante segurando sua mão: "Você foi meu porto seguro em cada prazo!"' },
      { id: 'evt_hel_2', text: 'Brincar pedindo um autógrafo na primeira página', affinityDelta: 15, moodDelta: 18, response: 'Ela assina com um coração desenhado ao lado: "Para a minha pessoa favorita de Solaria Bay."' },
    ],
  },
  personalQuest: {
    id: 'quest_helena_special_report',
    title: 'Reportagem Especial: Alma de Solaria',
    minStage: 'friend',
    steps: [
      { description: 'Leve um Filme Fotográfico Instantâneo (Parque, Calçadão ou Shopping) para ilustrar a reportagem especial de Helena.', requiredItemId: 'item_polaroid_pack', promptText: 'Entregar o Filme Fotográfico para a matéria', completionResponse: 'Perfeito!! As fotos reais dos moradores vão dar emoção pura à matéria!', affinityReward: 15, moneyReward: 400 },
      { description: 'Converse com Helena novamente para comemorar o prêmio de jornalismo.', promptText: 'Comemorar o Prêmio de Jornalismo de Helena', completionResponse: 'Ganhamos o prêmio de Melhor Reportagem Especial!! Obrigada por estar sempre comigo!', affinityReward: 20, moneyReward: 860 },
    ],
  },
};
