import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const gabrielNogueira: NPCDefinition = {
  id: 'npc_gabriel_nogueira',
  name: 'Dr. Gabriel Nogueira',
  age: 33,
  gender: 'male',
  profession: 'Médico Emergencista',
  bio: 'Médico dedicado de coração gigante e humor seco. Passa longos plantões salvando vidas e valoriza momentos sinceros de paz.',
  personalityTraits: ['Empático', 'Maduro', 'Dedicado', 'Humor Seco'],
  accentColor: '#10b981',
  appearance: sanitizeAppearance({
    gender: 'male',
    skinTone: '#d49d76',
    morphTargets: { height: 0.3, weight: 0.0, muscle: 0.38, curves: 0.0, faceWidth: 0.0, jawWidth: 0.28, cheekbones: 0.25, noseLength: 0.05, noseWidth: 0.0, mouthWidth: 0.05, lipFullness: 0.15, browHeight: 0.0, browArch: 0.1 },
    eyeShape: 'almond',
    eyeColor: '#4d7c6f',
    hairStyle: 'short_textured',
    hairLength: 0.4,
    hairColor: '#3a261b',
    facialMarks: { freckles: 0, beautyMark: false, scarId: null },
    makeup: { lipstickColor: null, lipstickOpacity: 0, blushOpacity: 0, eyelinerOpacity: 0 },
    outfit: { topId: 'top_casual_tee', topColor: '#e7e5e4', bottomId: 'bottom_tailored', bottomColor: '#334155', shoesId: 'shoes_loafers', shoesColor: '#5c4033', accessoryId: null, accessoryColor: '#334155' },
  }),
  favoriteTags: ['coffee', 'nature', 'food'],
  dislikedTags: ['music'],
  favoriteItemIds: ['item_artisan_espresso', 'item_flower_bouquet'],
  dislikedItemIds: ['item_vip_pass'],
  favoriteDateLocationId: 'central_park',
  schedule: [
    { startHour: 0, endHour: 8, locationId: 'cafe_solaria', activityLabel: 'Saindo do plantão noturno atrás de café forte' },
    { startHour: 8, endHour: 15, locationId: 'solaria_mall', activityLabel: 'Atendimentos na clínica do centro' },
    { startHour: 15, endHour: 19, locationId: 'cafe_solaria', activityLabel: 'Lendo artigos médicos com cappuccino' },
    { startHour: 19, endHour: 24, locationId: 'central_park', activityLabel: 'Caminhada silenciosa no Parque Central' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'Olá! Desculpa a cara de quem acabou de sair de um plantão de 12 horas. Sou Gabriel — promete que está se hidratando bem?',
      choices: [
        { id: 'gab_a1', text: 'Só se você prometer descansar um pouco hoje também, doutor.', affinityDelta: 12, response: 'Gabriel ri surpreso: "Justo. Gostei de alguém que cuida de quem cuida dos outros."' },
        { id: 'gab_a2', text: 'Admiro demais o seu trabalho salvando pessoas.', affinityDelta: 9, response: 'Obrigado de verdade. Dias difíceis ficam mais leves ouvindo isso.' },
        { id: 'gab_a3', text: 'Odeio médicos e hospitais.', affinityDelta: -4, response: 'Relaxa, fora do consultório eu só prescrevo bom café e sossego.' },
      ],
    },
    friend: {
      greeting: 'Confesso que estava exausto até te ver. Sua companhia tem um efeito terapêutico impressionante.',
      choices: [
        { id: 'gab_f1', text: 'Vem sentar um pouco e esquecer o plantão comigo.', affinityDelta: 13, moodDelta: 8, response: 'Aceito sem pensar duas vezes. Contigo o mundo desacelera.' },
        { id: 'gab_f2', text: 'Qual foi o momento mais marcante da sua carreira?', affinityDelta: 10, response: 'Cada vez que uma família respira aliviada. É o que me mantém de pé.' },
      ],
    },
    crush: {
      greeting: 'Como médico, posso confirmar cientificamente: meu pulso acelera toda vez que você sorri pra mim.',
      choices: [
        { id: 'gab_c1', text: 'Qual é o tratamento recomendado pra isso, Dr. Gabriel?', affinityDelta: 16, moodDelta: 12, response: 'Um jantar tranquilo hoje e muitos encontros daqui pra frente.' },
        { id: 'gab_c2', text: 'Você é o homem mais gentil de Solaria Bay.', affinityDelta: 12, response: 'E você é a melhor coisa que aconteceu na minha vida ultimamente.' },
      ],
    },
    dating: {
      greeting: 'Oi, meu amor. Folga confirmada no hospital — hoje eu sou 100% seu.',
      choices: [
        { id: 'gab_d1', text: 'Quero um dia inteiro de preguiça na cobertura com você.', affinityDelta: 14, moodDelta: 16, response: 'Melhor prescrição que eu poderia imaginar.' },
        { id: 'gab_d2', text: 'Vamos caminhar no parque de mãos dadas?', affinityDelta: 12, moodDelta: 14, response: 'Sempre. Contigo qualquer passeio vira paz.' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_gabriel_quiet_night',
    title: 'Estrelas no Parque Após o Plantão',
    requiredStage: 'friend',
    locationId: 'central_park',
    introText: 'Após um plantão especialmente difícil, Gabriel te encontra em um banco tranquilo do Parque Central e finalmente desabafa sobre o peso de cuidar de tanta gente.',
    choices: [
      { id: 'evt_gab_1', text: 'Abraçá-lo em silêncio e dizer que ele pode sempre se apoiar em você', affinityDelta: 18, moodDelta: 16, response: 'Gabriel respira fundo encostado em você: "Obrigado... eu precisava exatamente disso."' },
      { id: 'evt_gab_2', text: 'Fazer ele rir contando histórias leves da cidade', affinityDelta: 15, moodDelta: 18, response: 'Ele gargalha aliviado: "Você sempre sabe exatamente como me trazer de volta."' },
    ],
  },
  personalQuest: {
    id: 'quest_gabriel_clinic_drive',
    title: 'Campanha Saúde na Orla',
    minStage: 'friend',
    steps: [
      { description: 'Leve um Espresso Artesanal (Café Solaria) para ajudar Gabriel a virar o preparo da campanha comunitária.', requiredItemId: 'item_artisan_espresso', promptText: 'Entregar o Espresso Artesanal para Gabriel', completionResponse: 'Você salvou a equipe inteira!! Esse café tem gosto de vitória.', affinityReward: 15, moneyReward: 350 },
      { description: 'Converse com Gabriel novamente para celebrar o sucesso da campanha de saúde.', promptText: 'Celebrar o sucesso da campanha comunitária', completionResponse: 'Atendemos mais de 300 moradores! Obrigado por estar ao meu lado nisso.', affinityReward: 20, moneyReward: 800 },
    ],
  },
};
