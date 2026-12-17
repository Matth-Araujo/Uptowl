import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const isabelaPrado: NPCDefinition = {
  id: 'npc_isabela_prado',
  name: 'Isabela "Isa" Prado',
  age: 29,
  gender: 'female',
  profession: 'Personal Trainer & Atleta',
  bio: 'Atleta de triatlo e treinadora focada na Academia Pulse. Competitiva, divertida, direta e transbordando vitalidade.',
  personalityTraits: ['Competitiva', 'Focada', 'Divertida', 'Direta'],
  accentColor: '#f59e0b',
  appearance: sanitizeAppearance({
    gender: 'female',
    skinTone: '#bd8358',
    morphTargets: { height: 0.15, weight: -0.05, muscle: 0.65, curves: 0.45, faceWidth: 0.0, jawWidth: 0.05, cheekbones: 0.35, noseLength: 0.0, noseWidth: -0.05, mouthWidth: 0.1, lipFullness: 0.3, browHeight: 0.0, browArch: 0.25 },
    eyeShape: 'almond',
    eyeColor: '#a16207',
    hairStyle: 'ponytail',
    hairLength: 0.65,
    hairColor: '#c09250',
    facialMarks: { freckles: 0.15, beautyMark: false, scarId: null },
    makeup: { lipstickColor: '#d97762', lipstickOpacity: 0.35, blushOpacity: 0.2, eyelinerOpacity: 0.3 },
    outfit: { topId: 'top_tank', topColor: '#38bdf8', bottomId: 'bottom_shorts', bottomColor: '#18181b', shoesId: 'shoes_sneakers', shoesColor: '#f59e0b', accessoryId: 'acc_cap', accessoryColor: '#18181b' },
  }),
  favoriteTags: ['fitness', 'nature', 'food'],
  dislikedTags: ['fashion'],
  favoriteItemIds: ['item_protein_shake', 'item_smartwatch_band'],
  dislikedItemIds: ['item_luxury_perfume'],
  favoriteDateLocationId: 'central_park',
  schedule: [
    { startHour: 0, endHour: 6, locationId: 'pulse_gym', activityLabel: 'Acordando cedo para alongamento' },
    { startHour: 6, endHour: 15, locationId: 'pulse_gym', activityLabel: 'Treinando atletas na Academia Pulse' },
    { startHour: 15, endHour: 19, locationId: 'central_park', activityLabel: 'Treino de corrida intensa no Parque' },
    { startHour: 19, endHour: 24, locationId: 'bistro_aurora', activityLabel: 'Jantar saudável repondo energias' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'E aí, topa um desafio de 5km ou vai amarelar? Brincadeira! Sou a Isa — prazer em te conhecer!',
      choices: [
        { id: 'isa_a1', text: 'Não amarelo nunca! Bora marcar essa corrida, Isa.', affinityDelta: 12, response: 'Aí sim!! Adoro quem entra no ritmo sem medo! Vai ser divertido.' },
        { id: 'isa_a2', text: 'Você tem uma disciplina impressionante.', affinityDelta: 9, response: 'Obrigada! Disciplina é liberdade — e ainda sobra tempo pra curtir a vida.' },
        { id: 'isa_a3', text: 'Prefiro sofá e pipoca, obrigado(a).', affinityDelta: -3, response: 'Haha, um dia de descanso no sofá também merece respeito — mas só um!' },
      ],
    },
    friend: {
      greeting: 'Olha só quem apareceu! Hoje bati meu recorde pessoal e tava doida pra te contar.',
      choices: [
        { id: 'isa_f1', text: 'Parabéns!! Você merece comemorar em grande estilo hoje!', affinityDelta: 13, moodDelta: 10, response: 'Fechado! Comemorar contigo é muito melhor que qualquer medalha.' },
        { id: 'isa_f2', text: 'Você inspira todo mundo ao seu redor, Isa.', affinityDelta: 11, response: 'Sério? Você me faz sentir invencível quando fala assim.' },
      ],
    },
    crush: {
      greeting: 'Sou competitiva em tudo... mas acho que nessa disputa pelo meu coração, você já ganhou de lavada.',
      choices: [
        { id: 'isa_c1', text: 'Então vamos dividir o primeiro lugar juntos, Isa!', affinityDelta: 16, moodDelta: 12, response: 'Isa ri brilhando: "O melhor prêmio da minha vida."' },
        { id: 'isa_c2', text: 'Adoro esse seu jeito forte e super carinhoso.', affinityDelta: 12, response: 'Com você eu baixo a guarda fácil demais.' },
      ],
    },
    dating: {
      greeting: 'Oi, meu campeão(ã)! Preparado(a) para um dia cheio de sol, risadas e carinho?',
      choices: [
        { id: 'isa_d1', text: 'Com você eu corro até o fim do mundo!', affinityDelta: 14, moodDelta: 16, response: 'Isa te puxa num abraço forte: "Minha dupla perfeita!"' },
        { id: 'isa_d2', text: 'Hoje vamos relaxar juntos na jacuzzi da cobertura!', affinityDelta: 13, moodDelta: 15, response: 'Recuperação muscular VIP com você? Aceito na hora!' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_isa_triathlon',
    title: 'Linha de Chegada na Baía',
    requiredStage: 'friend',
    locationId: 'coastal_boardwalk',
    introText: 'Ao cruzar a linha de chegada do campeonato costeiro de Solaria Bay, Isa ignora as câmeras e corre direto na sua direção para comemorar.',
    choices: [
      { id: 'evt_isa_1', text: 'Levantá-la num abraço comemorando a vitória', affinityDelta: 18, moodDelta: 18, response: 'Isa ri sem fôlego: "Ter você na torcida me deu asas na última volta!"' },
      { id: 'evt_isa_2', text: 'Entregar um shake gelado e elogiar toda a dedicação dela', affinityDelta: 15, moodDelta: 16, response: 'Ela sorri encantada: "Você sempre sabe cuidar de mim."' },
    ],
  },
  personalQuest: {
    id: 'quest_isa_championship',
    title: 'Preparação para o Triatlo Solaria',
    minStage: 'friend',
    steps: [
      { description: 'Leve um Shake Proteico Tropical (Academia Pulse ou Calçadão) para Isa reforçar o treino final.', requiredItemId: 'item_protein_shake', promptText: 'Entregar o Shake Proteico para Isa', completionResponse: 'Na hora exata!! Esse sabor tropical é o meu combustível favorito!', affinityReward: 15, moneyReward: 390 },
      { description: 'Converse com Isa novamente para celebrar a classificação no campeonato.', promptText: 'Celebrar o título estadual de Isa', completionResponse: 'Ouro garantido!! Vamos jantar no Aurora pra comemorar sem contar calorias hoje!', affinityReward: 20, moneyReward: 840 },
    ],
  },
};
