import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const mayaFerreira: NPCDefinition = {
  id: 'npc_maya_ferreira',
  name: 'Maya Ferreira',
  age: 24,
  gender: 'female',
  profession: 'Barista & Cantora Indie',
  bio: 'Barista de dia e cantora indie de voz hipnotizante à noite. Sensível, bem-humorada, tímida no início mas brilhante no palco.',
  personalityTraits: ['Sensível', 'Bem-humorada', 'Artística', 'Tímida'],
  accentColor: '#8b5cf6',
  appearance: sanitizeAppearance({
    gender: 'female',
    skinTone: '#945d3a',
    morphTargets: { height: -0.15, weight: -0.05, muscle: 0.15, curves: 0.45, faceWidth: 0.0, jawWidth: -0.15, cheekbones: 0.3, noseLength: -0.05, noseWidth: 0.1, mouthWidth: 0.05, lipFullness: 0.45, browHeight: 0.1, browArch: 0.2 },
    eyeShape: 'round',
    eyeColor: '#2e1d14',
    hairStyle: 'curly_afro',
    hairLength: 0.55,
    hairColor: '#6d28d9',
    facialMarks: { freckles: 0.2, beautyMark: false, scarId: null },
    makeup: { lipstickColor: '#c07a74', lipstickOpacity: 0.55, blushOpacity: 0.35, eyelinerOpacity: 0.5 },
    outfit: { topId: 'top_hoodie', topColor: '#8b5cf6', bottomId: 'bottom_skirt', bottomColor: '#334155', shoesId: 'shoes_boots', shoesColor: '#18181b', accessoryId: 'acc_earrings', accessoryColor: '#eab308' },
  }),
  favoriteTags: ['music', 'coffee', 'art'],
  dislikedTags: ['tech'],
  favoriteItemIds: ['item_rare_vinyl', 'item_artisan_espresso'],
  dislikedItemIds: ['item_smartwatch_band'],
  favoriteDateLocationId: 'neon_club',
  schedule: [
    { startHour: 0, endHour: 8, locationId: 'neon_club', activityLabel: 'Voltando do show acústico' },
    { startHour: 8, endHour: 15, locationId: 'cafe_solaria', activityLabel: 'Trabalhando no balcão do Café Solaria' },
    { startHour: 15, endHour: 19, locationId: 'central_park', activityLabel: 'Compondo letras no violão no Parque' },
    { startHour: 19, endHour: 24, locationId: 'neon_club', activityLabel: 'Cantando indie ao vivo no palco da Eclipse' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'Oi! Desculpa se eu estiver cantarolando baixinho — fico testando melodias o dia todo. Sou a Maya.',
      choices: [
        { id: 'may_a1', text: 'Sua voz é linda! Onde posso assistir a um show seu?', affinityDelta: 12, response: 'Maya sorri toda corada: "Sério?! Canto quase toda noite no lounge da Balada Eclipse. Ia amar te ver lá!"' },
        { id: 'may_a2', text: 'Qual música está na sua cabeça agora?', affinityDelta: 9, response: 'Uma balada sobre luzes refletindo na chuva em Solaria Bay.' },
        { id: 'may_a3', text: 'Música indie é meio parada demais.', affinityDelta: -4, response: 'Haha, espera ouvir ao vivo com a banda que você vai mudar de ideia!' },
      ],
    },
    friend: {
      greeting: 'Ei!! Toda vez que te vejo na plateia meu nervosismo some na hora.',
      choices: [
        { id: 'may_f1', text: 'Você nasceu para brilhar naquele palco, Maya.', affinityDelta: 14, moodDelta: 8, response: 'Você sempre fala exatamente o que meu coração precisa ouvir.' },
        { id: 'may_f2', text: 'Me canta um trechinho da música nova?', affinityDelta: 11, response: 'Só porque é você... ela fala sobre encontrar alguém que entende o seu silêncio.' },
      ],
    },
    crush: {
      greeting: 'Escrevi uma música inteira sobre você... e acho que todo mundo no show percebeu pra quem eu estava olhando.',
      choices: [
        { id: 'may_c1', text: 'Quero ouvir essa música olhando nos seus olhos hoje.', affinityDelta: 16, moodDelta: 14, response: 'Maya sorri radiante: "Canto só pra você quantas vezes quiser."' },
        { id: 'may_c2', text: 'Você virou a trilha sonora dos meus dias, Maya.', affinityDelta: 13, response: 'Que coisa mais linda de se ouvir... meu coração tá disparado!' },
      ],
    },
    dating: {
      greeting: 'Oi, meu amor!! Pronta pra cantar, rir e tomar um café juntinhos hoje?',
      choices: [
        { id: 'may_d1', text: 'Você é minha música favorita de todas.', affinityDelta: 14, moodDelta: 16, response: 'Maya te abraça cantando baixinho: "E você é meu verso preferido."' },
        { id: 'may_d2', text: 'Vamos ouvir discos de vinil na cobertura hoje!', affinityDelta: 13, moodDelta: 15, response: 'Já estou levando meus vinis favoritos!' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_maya_acoustic_night',
    title: 'Show Acústico Dedicado a Você',
    requiredStage: 'friend',
    locationId: 'neon_club',
    introText: 'As luzes da Balada Eclipse ficam baixas e douradas quando Maya sobe ao palco com o violão e anuncia que a próxima canção é para alguém muito especial na plateia.',
    choices: [
      { id: 'evt_may_1', text: 'Aplaudir emocionado(a) e esperá-la com flores ao descer do palco', affinityDelta: 18, moodDelta: 18, response: 'Maya corre até você com lágrimas felizes nos olhos: "Eu nunca vou esquecer essa noite."' },
      { id: 'evt_may_2', text: 'Cantar o refrão junto com ela sorrindo', affinityDelta: 16, moodDelta: 18, response: 'O sorriso dela ilumina o salão inteiro: "Você é a minha melhor plateia."' },
    ],
  },
  personalQuest: {
    id: 'quest_maya_single',
    title: 'O Primeiro Single de Maya',
    minStage: 'friend',
    steps: [
      { description: 'Leve um Disco de Vinil Edição Limitada (Shopping ou Balada) para inspirar a produção do single de Maya.', requiredItemId: 'item_rare_vinyl', promptText: 'Entregar o Disco de Vinil para inspirar o arranjo', completionResponse: 'Aaaah! Esse timbre de guitarra analógica era tudo o que faltava!', affinityReward: 15, moneyReward: 380 },
      { description: 'Converse com Maya novamente para comemorar o lançamento do single nas rádios.', promptText: 'Comemorar o lançamento do single', completionResponse: 'Está tocando em todos os cafés de Solaria Bay!! Obrigada por acreditar na minha música!', affinityReward: 20, moneyReward: 790 },
    ],
  },
};
