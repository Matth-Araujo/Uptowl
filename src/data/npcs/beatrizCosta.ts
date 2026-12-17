import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const beatrizCosta: NPCDefinition = {
  id: 'npc_beatriz_costa',
  name: 'Beatriz "Bia" Costa',
  age: 28,
  gender: 'female',
  profession: 'Médica Veterinária',
  bio: 'Veterinária otimista e corajosa que cuida de todos os animais de Solaria Bay. Doce, empática e apaixonada por passeios ao ar livre.',
  personalityTraits: ['Doce', 'Otimista', 'Corajosa', 'Empática'],
  accentColor: '#22c55e',
  appearance: sanitizeAppearance({
    gender: 'female',
    skinTone: '#f2cfb8',
    morphTargets: { height: 0.0, weight: 0.0, muscle: 0.22, curves: 0.48, faceWidth: 0.0, jawWidth: -0.1, cheekbones: 0.25, noseLength: -0.05, noseWidth: -0.05, mouthWidth: 0.1, lipFullness: 0.3, browHeight: 0.1, browArch: 0.2 },
    eyeShape: 'round',
    eyeColor: '#63412c',
    hairStyle: 'ponytail',
    hairLength: 0.7,
    hairColor: '#5c3a26',
    facialMarks: { freckles: 0.25, beautyMark: false, scarId: null },
    makeup: { lipstickColor: '#d97762', lipstickOpacity: 0.4, blushOpacity: 0.3, eyelinerOpacity: 0.25 },
    outfit: { topId: 'top_casual_tee', topColor: '#059669', bottomId: 'bottom_slim_jeans', bottomColor: '#3b6ea5', shoesId: 'shoes_sneakers', shoesColor: '#f8fafc', accessoryId: null, accessoryColor: '#eab308' },
  }),
  favoriteTags: ['nature', 'coffee', 'food'],
  dislikedTags: ['luxury'],
  favoriteItemIds: ['item_flower_bouquet', 'item_almond_croissant'],
  dislikedItemIds: ['item_vip_pass'],
  favoriteDateLocationId: 'central_park',
  schedule: [
    { startHour: 0, endHour: 7, locationId: 'central_park', activityLabel: 'Passeando cedo perto do parque' },
    { startHour: 7, endHour: 11, locationId: 'central_park', activityLabel: 'Cuidando de cães adotivos no Parque Central' },
    { startHour: 11, endHour: 16, locationId: 'solaria_mall', activityLabel: 'Atendimentos na clínica veterinária do centro' },
    { startHour: 16, endHour: 19, locationId: 'cafe_solaria', activityLabel: 'Lanche da tarde no Café Solaria' },
    { startHour: 19, endHour: 24, locationId: 'bistro_aurora', activityLabel: 'Jantar leve e tranquilo' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'Oi!! Você tem cara de quem ama bichinhos! Sou a Bia, veterinária — se vir algum gatinho perdido, pode me chamar!',
      choices: [
        { id: 'bia_a1', text: 'Amo animais! Que trabalho lindo o seu, Bia.', affinityDelta: 12, response: 'Awn, obrigada!! Já gostei de você de primeira — os cachorros sempre sentem quem tem coração bom.' },
        { id: 'bia_a2', text: 'Você sempre vem ao Parque Central de manhã?', affinityDelta: 9, response: 'Sempre! É minha hora favorita do dia, com o sol suave e passarinhos.' },
        { id: 'bia_a3', text: 'Tenho um pouco de medo de animais.', affinityDelta: -2, response: 'Sem problema! Aos poucos você conhece uns filhotinhos calmos e perde o medo.' },
      ],
    },
    friend: {
      greeting: 'Que saudade de conversar com você! Hoje resgatamos um filhote que já ganhou lar — tô radiante!',
      choices: [
        { id: 'bia_f1', text: 'Seu sorriso ilumina o parque inteiro, Bia.', affinityDelta: 13, moodDelta: 10, response: 'Para que eu fico toda sem graça! Mas obrigada, você também faz meu dia mais feliz.' },
        { id: 'bia_f2', text: 'Me avisa na próxima feira de adoção que eu quero ajudar!', affinityDelta: 11, response: 'Sério?! Vai ser a melhor feira da história com você lá!' },
      ],
    },
    crush: {
      greeting: 'Estava pensando... você é a primeira pessoa que me faz sentir em casa só de estar por perto.',
      choices: [
        { id: 'bia_c1', text: 'Eu sinto exatamente o mesmo por você, Bia.', affinityDelta: 16, moodDelta: 12, response: 'Bia segura sua mão sorrindo com os olhos brilhando: "Que sorte a nossa ter se esbarrado!"' },
        { id: 'bia_c2', text: 'Vamos fazer um piquenique no Parque Central hoje?', affinityDelta: 12, response: 'Sim!! Já vou separar croissants e flores!' },
      ],
    },
    dating: {
      greeting: 'Oi, meu amor!! Trouxe seu lanche favorito e muita vontade de passar o dia coladinha em você.',
      choices: [
        { id: 'bia_d1', text: 'Não existe lugar melhor do que ao seu lado.', affinityDelta: 14, moodDelta: 16, response: 'Bia te abraça apertado: "Te amo tanto, sabia?"' },
        { id: 'bia_d2', text: 'Vamos adotar um cachorrinho pra nossa cobertura qualquer dia!', affinityDelta: 13, moodDelta: 15, response: 'Aaaah!! Esse é oficialmente o meu maior sonho!' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_bia_adoption_day',
    title: 'Piquenique Após a Feira de Adoção',
    requiredStage: 'friend',
    locationId: 'central_park',
    introText: 'Depois de encontrar lares para todos os filhotes na feira do Parque Central, Bia estende uma toalha xadrez à beira da lagoa e comemora com você.',
    choices: [
      { id: 'evt_bia_1', text: 'Dar uma flor silvestre a ela e elogiar o coração gigante que ela tem', affinityDelta: 18, moodDelta: 18, response: 'Bia coloca a flor no cabelo sorrindo: "Você sempre consegue me emocionar."' },
      { id: 'evt_bia_2', text: 'Deitar na grama olhando as nuvens ao lado dela', affinityDelta: 15, moodDelta: 18, response: 'Ela encosta a mão na sua: "Momento perfeito."' },
    ],
  },
  personalQuest: {
    id: 'quest_bia_shelter',
    title: 'Abrigo Solar de Solaria Bay',
    minStage: 'friend',
    steps: [
      { description: 'Leve um Buquê de Flores Nobres (Parque ou Shopping) para decorar a entrada da feira beneficente da Bia.', requiredItemId: 'item_flower_bouquet', promptText: 'Entregar o Buquê de Flores para a feira beneficente', completionResponse: 'Que lindo!! A tenda ficou super acolhedora e chamou atenção de todo o parque!', affinityReward: 15, moneyReward: 360 },
      { description: 'Converse com Bia novamente para celebrar as doações arrecadadas.', promptText: 'Celebrar a inauguração da nova ala do abrigo', completionResponse: 'Conseguimos toda a verba para reformar o abrigo!! Obrigada por caminhar comigo nisso.', affinityReward: 20, moneyReward: 760 },
    ],
  },
};
