import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const nadiaHaddad: NPCDefinition = {
  id: 'npc_nadia_haddad',
  name: 'Nadia Haddad',
  age: 30,
  gender: 'female',
  profession: 'Engenheira Automotiva / Tunadora',
  bio: 'Engenheira automotiva apaixonada por motores turbo, aerodinâmica e neon. Pragmática, confiante, humor afiado e brilhante na oficina.',
  personalityTraits: ['Pragmática', 'Confiante', 'Humor Afiado', 'Apaixonada por Carros'],
  accentColor: '#0ea5e9',
  appearance: sanitizeAppearance({
    gender: 'female',
    skinTone: '#c89268',
    morphTargets: { height: 0.1, weight: 0.0, muscle: 0.42, curves: 0.5, faceWidth: 0.0, jawWidth: 0.05, cheekbones: 0.4, noseLength: 0.05, noseWidth: -0.05, mouthWidth: 0.08, lipFullness: 0.42, browHeight: 0.05, browArch: 0.35 },
    eyeShape: 'upturned',
    eyeColor: '#2e1d14',
    hairStyle: 'medium_wave',
    hairLength: 0.72,
    hairColor: '#141418',
    facialMarks: { freckles: 0, beautyMark: false, scarId: 'cheek_line' },
    makeup: { lipstickColor: '#a64d3e', lipstickOpacity: 0.65, blushOpacity: 0.25, eyelinerOpacity: 0.75 },
    outfit: { topId: 'top_jacket', topColor: '#dc2626', bottomId: 'bottom_joggers', bottomColor: '#18181b', shoesId: 'shoes_boots', shoesColor: '#18181b', accessoryId: 'acc_sunglasses', accessoryColor: '#18181b' },
  }),
  favoriteTags: ['tech', 'music', 'coffee'],
  dislikedTags: ['nature'],
  favoriteItemIds: ['item_smartwatch_band', 'item_artisan_espresso', 'item_vip_pass'],
  dislikedItemIds: ['item_flower_bouquet'],
  favoriteDateLocationId: 'neon_club',
  schedule: [
    { startHour: 0, endHour: 8, locationId: 'neon_club', activityLabel: 'Voltando dos encontros de carros tunados' },
    { startHour: 8, endHour: 15, locationId: 'solaria_mall', activityLabel: 'Calibrando esportivos na área da concessionária' },
    { startHour: 15, endHour: 19, locationId: 'pulse_gym', activityLabel: 'Treino de força na Academia Pulse' },
    { startHour: 19, endHour: 24, locationId: 'neon_club', activityLabel: 'Som alto e amigos na Balada Eclipse' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'E aí! Se você souber a diferença entre torque e cavalaria já ganhou meu respeito. Sou Nadia Haddad — engenheira de performance.',
      choices: [
        { id: 'nad_a1', text: 'Estou tunando meu carro na garagem da Torre Solaria!', affinityDelta: 12, response: 'Sério?! Se colocar suspensão Nv.3 e turbo, me chama que eu quero testar na orla!' },
        { id: 'nad_a2', text: 'Adoro o jeito seguro com que você domina o assunto.', affinityDelta: 9, response: 'Valeu! Precisão e paixão são o que fazem qualquer máquina voar.' },
        { id: 'nad_a3', text: 'Carro pra mim só precisa ir do ponto A ao B.', affinityDelta: -4, response: 'Ai, que pecado! Um dia te mostro o que é sentir um carro bem acertado.' },
      ],
    },
    friend: {
      greeting: 'Olha aí! Tava precisando de um café forte e de uma boa conversa fora da oficina.',
      choices: [
        { id: 'nad_f1', text: 'Você é genial e ainda tem o melhor humor da cidade, Nadia.', affinityDelta: 13, moodDelta: 8, response: 'Nadia dá uma risada gostosa: "Continua me elogiando assim que eu faço um remap grátis no teu motor."' },
        { id: 'nad_f2', text: 'Qual carro dos seus sonhos você queria construir?', affinityDelta: 10, response: 'Um híbrido esportivo super silencioso na cidade e feroz na estrada costeira.' },
      ],
    },
    crush: {
      greeting: 'Consigo consertar qualquer motor em dez minutos... mas ainda não entendi como você bagunçou minha cabeça tão rápido.',
      choices: [
        { id: 'nad_c1', text: 'Não tenta consertar — deixa a gente acelerar juntos, Nadia.', affinityDelta: 16, moodDelta: 12, response: 'Nadia sorri cúmplice: "Gostei da proposta. Sem freio hoje à noite."' },
        { id: 'nad_c2', text: 'Você é a mulher mais incrível que conheci aqui.', affinityDelta: 12, response: 'Olha que eu acredito fácil quando é você quem diz!' },
      ],
    },
    dating: {
      greeting: 'E aí, meu amor! Neon ligado, som no talo e a noite de Solaria Bay toda nossa.',
      choices: [
        { id: 'nad_d1', text: 'Bora dar um rolê noturno na orla juntos!', affinityDelta: 14, moodDelta: 16, response: 'Com você no banco do lado, qualquer avenida vira paraíso.' },
        { id: 'nad_d2', text: 'Quero te levar pra jantar depois do expediente!', affinityDelta: 12, moodDelta: 14, response: 'Vou tirar o macacão de oficina e colocar meu melhor visual pra você!' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_nadia_dyno_night',
    title: 'Teste Noturno do Protótipo Apex',
    requiredStage: 'friend',
    locationId: 'coastal_boardwalk',
    introText: 'Nadia leva você para o primeiro teste noturno de um motor turbo que ela projetou durante meses na Avenida Costeira. O ronco ecoa sobre a baía iluminada.',
    choices: [
      { id: 'evt_nad_1', text: 'Comemorar o sucesso do teste abraçando ela sob o brilho do neon', affinityDelta: 18, moodDelta: 18, response: 'Nadia ri radiante: "Funcionou de primeira!! E dividir isso com você foi a melhor parte."' },
      { id: 'evt_nad_2', text: 'Propor um brinde na Balada Eclipse para celebrar a engenharia dela', affinityDelta: 15, moodDelta: 18, response: 'Ela pisca sorrindo: "Bora! A primeira rodada é por minha conta."' },
    ],
  },
  personalQuest: {
    id: 'quest_nadia_prototype',
    title: 'O Projeto Turbo Solaria',
    minStage: 'friend',
    steps: [
      { description: 'Leve uma Pulseira Fitness Pro (Shopping ou Academia) para Nadia adaptar o sensor de telemetria cardíaca do piloto.', requiredItemId: 'item_smartwatch_band', promptText: 'Entregar o sensor esportivo para a telemetria', completionResponse: 'Genial!! Os sensores sincronizaram perfeitamente com o painel!', affinityReward: 15, moneyReward: 520 },
      { description: 'Converse com Nadia novamente para celebrar a homologação do projeto.', promptText: 'Celebrar o sucesso do Projeto Turbo', completionResponse: 'A Solaria Motors aprovou meu kit de performance!! Obrigada por me apoiar sempre!', affinityReward: 20, moneyReward: 980 },
    ],
  },
};
