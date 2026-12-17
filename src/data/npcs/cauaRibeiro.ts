import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const cauaRibeiro: NPCDefinition = {
  id: 'npc_caua_ribeiro',
  name: 'Cauã Ribeiro',
  age: 23,
  gender: 'male',
  profession: 'Fotógrafo Urbano',
  bio: 'Fotógrafo aventureiro sempre caçando a luz perfeita entre o parque e o mar. Curioso, descontraído e com alma livre.',
  personalityTraits: ['Curioso', 'Aventureiro', 'Descontraído', 'Sensível'],
  accentColor: '#06b6d4',
  appearance: sanitizeAppearance({
    gender: 'male',
    skinTone: '#a86e46',
    morphTargets: { height: 0.1, weight: -0.1, muscle: 0.32, curves: 0.05, faceWidth: 0.0, jawWidth: 0.18, cheekbones: 0.35, noseLength: 0.05, noseWidth: 0.1, mouthWidth: 0.1, lipFullness: 0.25, browHeight: 0.0, browArch: 0.15 },
    eyeShape: 'almond',
    eyeColor: '#2e1d14',
    hairStyle: 'top_bun',
    hairLength: 0.75,
    hairColor: '#141418',
    facialMarks: { freckles: 0.15, beautyMark: false, scarId: null },
    makeup: { lipstickColor: null, lipstickOpacity: 0, blushOpacity: 0, eyelinerOpacity: 0 },
    outfit: { topId: 'top_casual_tee', topColor: '#d97706', bottomId: 'bottom_shorts', bottomColor: '#4d6b3c', shoesId: 'shoes_sneakers', shoesColor: '#e7e5e4', accessoryId: 'acc_necklace', accessoryColor: '#b47b49' },
  }),
  favoriteTags: ['nature', 'art', 'coffee'],
  dislikedTags: ['luxury'],
  favoriteItemIds: ['item_polaroid_pack', 'item_flower_bouquet'],
  dislikedItemIds: ['item_luxury_perfume'],
  favoriteDateLocationId: 'coastal_boardwalk',
  schedule: [
    { startHour: 0, endHour: 6, locationId: 'coastal_boardwalk', activityLabel: 'Fotografando o nascer do sol na orla' },
    { startHour: 6, endHour: 12, locationId: 'central_park', activityLabel: 'Capturando luz da manhã no Parque Central' },
    { startHour: 12, endHour: 17, locationId: 'solaria_mall', activityLabel: 'Revelando fotos e visitando galerias' },
    { startHour: 17, endHour: 20, locationId: 'coastal_boardwalk', activityLabel: 'Golden hour no Calçadão da Baía' },
    { startHour: 20, endHour: 24, locationId: 'cafe_solaria', activityLabel: 'Editando cliques com café no Café Solaria' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'Ei, não se mexe! A luz batendo aí ficou surreal! Desculpa, sou o Cauã — fotógrafo incurável.',
      choices: [
        { id: 'caua_a1', text: 'Haha, pode tirar a foto! Adoro fotografia.', affinityDelta: 12, response: 'Boa!! Você tem uma presença super natural na lente.' },
        { id: 'caua_a2', text: 'Qual é o lugar mais bonito de Solaria Bay pra fotografar?', affinityDelta: 9, response: 'Sem dúvida o Calçadão da Baía às 18h. O céu inteiro vira fogo e azul.' },
        { id: 'caua_a3', text: 'Prefiro não sair em fotos.', affinityDelta: -3, response: 'Respeito total! Prometo guardar a câmera quando estiver contigo.' },
      ],
    },
    friend: {
      greeting: 'E aí, parceiro(a) de aventuras! Descobri um ângulo novo incrível no parque hoje.',
      choices: [
        { id: 'caua_f1', text: 'Adoro explorar a cidade pelos seus olhos, Cauã.', affinityDelta: 13, moodDelta: 8, response: 'E eu adoro dividir cada descoberta com você!' },
        { id: 'caua_f2', text: 'Você já pensou em montar um livro com suas fotos?', affinityDelta: 10, response: 'É o meu maior sonho! Um retrato vivo de cada bairro daqui.' },
      ],
    },
    crush: {
      greeting: 'Acho que meu rolo de filme inteiro acabou virando só fotos suas... não consigo evitar.',
      choices: [
        { id: 'caua_c1', text: 'Então vem tirar uma foto bem de perto comigo agora.', affinityDelta: 16, moodDelta: 12, response: 'Cauã sorri brilhando: "Esse vai ser meu clique favorito da vida."' },
        { id: 'caua_c2', text: 'Gosto demais dessa sua leveza e carinho.', affinityDelta: 12, response: 'Contigo tudo parece verão o ano inteiro.' },
      ],
    },
    dating: {
      greeting: 'Oi, meu amor! Sol brilhando, câmera no pescoço e o meu destino favorito bem na minha frente.',
      choices: [
        { id: 'caua_d1', text: 'Vamos colecionar memórias pela cidade inteira hoje!', affinityDelta: 14, moodDelta: 16, response: 'Cada esquina com você merece porta-retrato.' },
        { id: 'caua_d2', text: 'Quero ver o pôr do sol da cobertura contigo.', affinityDelta: 13, moodDelta: 15, response: 'A vista mais bonita do mundo do lado da pessoa mais bonita.' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_caua_golden_hour',
    title: 'Golden Hour no Mirante da Baía',
    requiredStage: 'friend',
    locationId: 'coastal_boardwalk',
    introText: 'Na hora dourada, Cauã tira uma foto instantânea de vocês dois com o mar refletindo o sol poente e entrega a revelação ainda fresquinha nas suas mãos.',
    choices: [
      { id: 'evt_caua_1', text: 'Guardar a foto perto do coração e abraçá-lo forte', affinityDelta: 18, moodDelta: 18, response: 'Cauã sorri emocionado: "Você é a melhor luz que já entrou na minha vida."' },
      { id: 'evt_caua_2', text: 'Escrever uma dedicatória no verso da foto para ele guardar', affinityDelta: 15, moodDelta: 16, response: 'Ele guarda no bolso da frente: "Vai comigo em todas as viagens."' },
    ],
  },
  personalQuest: {
    id: 'quest_caua_photo_essay',
    title: 'Ensaio Retratos de Solaria',
    minStage: 'friend',
    steps: [
      { description: 'Leve um Filme Fotográfico Instantâneo (Parque, Calçadão ou Shopping) para Cauã concluir sua série analógica.', requiredItemId: 'item_polaroid_pack', promptText: 'Entregar o Filme Fotográfico para Cauã', completionResponse: 'Perfeito!! Essa película tem as cores exatas que eu precisava!', affinityReward: 15, moneyReward: 340 },
      { description: 'Converse com Cauã novamente para comemorar a publicação do ensaio.', promptText: 'Comemorar a publicação do ensaio na revista', completionResponse: 'A revista amou o ensaio e colocou nossa foto da orla na capa!!', affinityReward: 20, moneyReward: 720 },
    ],
  },
};
