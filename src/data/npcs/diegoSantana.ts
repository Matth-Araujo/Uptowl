import { sanitizeAppearance } from '@/simulation/appearance';
import type { NPCDefinition } from '@/types/npc';

export const diegoSantana: NPCDefinition = {
  id: 'npc_diego_santana',
  name: 'Diego Santana',
  age: 31,
  gender: 'male',
  profession: 'Piloto de Corrida / Mecânico',
  bio: 'Piloto destemido e preparador de motores esportivos. Confiante, direto, competitivo e apaixonado por velocidade noturna na orla.',
  personalityTraits: ['Destemido', 'Confiante', 'Direto', 'Apaixonado'],
  accentColor: '#ef4444',
  appearance: sanitizeAppearance({
    gender: 'male',
    skinTone: '#a86e46',
    morphTargets: { height: 0.25, weight: 0.05, muscle: 0.68, curves: 0.05, faceWidth: 0.1, jawWidth: 0.45, cheekbones: 0.3, noseLength: 0.05, noseWidth: 0.1, mouthWidth: 0.05, lipFullness: 0.2, browHeight: -0.15, browArch: 0.1 },
    eyeShape: 'hooded',
    eyeColor: '#2e1d14',
    hairStyle: 'buzz',
    hairLength: 0.2,
    hairColor: '#141418',
    facialMarks: { freckles: 0, beautyMark: false, scarId: 'brow_slash' },
    makeup: { lipstickColor: null, lipstickOpacity: 0, blushOpacity: 0, eyelinerOpacity: 0 },
    outfit: { topId: 'top_jacket', topColor: '#18181b', bottomId: 'bottom_slim_jeans', bottomColor: '#334155', shoesId: 'shoes_boots', shoesColor: '#18181b', accessoryId: 'acc_necklace', accessoryColor: '#e2e8f0' },
  }),
  favoriteTags: ['tech', 'music', 'fitness'],
  dislikedTags: ['fashion'],
  favoriteItemIds: ['item_vip_pass', 'item_smartwatch_band'],
  dislikedItemIds: ['item_flower_bouquet'],
  favoriteDateLocationId: 'coastal_boardwalk',
  schedule: [
    { startHour: 0, endHour: 8, locationId: 'neon_club', activityLabel: 'Voltando dos encontros noturnos de carros' },
    { startHour: 8, endHour: 14, locationId: 'solaria_mall', activityLabel: 'Acompanhando esportivos na área automotiva' },
    { startHour: 14, endHour: 19, locationId: 'coastal_boardwalk', activityLabel: 'Testando linhas de velocidade na Avenida Costeira' },
    { startHour: 19, endHour: 24, locationId: 'neon_club', activityLabel: 'Curtindo a noite na Balada Eclipse' },
  ],
  dialogues: {
    acquaintance: {
      greeting: 'E aí! Curte o ronco de um V12 ou prefere andar devagar? Sou o Diego — se quiser testar adrenalina de verdade, fala comigo.',
      choices: [
        { id: 'die_a1', text: 'Adoro carros! Tô até montando o meu na garagem.', affinityDelta: 12, response: 'Aí sim!! Depois quero ver esse acerto de suspensão de perto.' },
        { id: 'die_a2', text: 'Gosto de emoção, mas com estilo.', affinityDelta: 9, response: 'Respeito! Velocidade sem controle não serve pra nada.' },
        { id: 'die_a3', text: 'Acho barulhento demais.', affinityDelta: -4, response: 'Haha, espera só dar uma volta na orla ao pôr do sol que você muda de ideia.' },
      ],
    },
    friend: {
      greeting: 'Olha aí meu copiloto(a) favorito(a)! Pronto(a) pra acelerar longe do trânsito hoje?',
      choices: [
        { id: 'die_f1', text: 'Com você no volante eu topo qualquer destino!', affinityDelta: 13, moodDelta: 8, response: 'Diego abre um sorrisão: "Confiança total — gosto demais disso em você."' },
        { id: 'die_f2', text: 'Como você ganhou essa cicatriz na sobrancelha?', affinityDelta: 10, response: 'Minha primeira corrida de kart na chuva. Me ensinou a respeitar cada curva.' },
      ],
    },
    crush: {
      greeting: 'Já rodei a 240 km/h sem suar frio... mas quando você olha pra mim desse jeito, meu coração acelera mais.',
      choices: [
        { id: 'die_c1', text: 'Então não tira o pé do acelerador comigo, Diego.', affinityDelta: 16, moodDelta: 12, response: 'Combinado! Prometo que vai ser a melhor viagem da sua vida.' },
        { id: 'die_c2', text: 'Adoro esse seu jeito intenso e sincero.', affinityDelta: 12, response: 'Com você não tem meia marcha — é tudo ou nada.' },
      ],
    },
    dating: {
      greeting: 'E aí, meu amor! Tanque cheio, neon ligado e a avenida costeira toda nossa hoje à noite.',
      choices: [
        { id: 'die_d1', text: 'Bora correr atrás do pôr do sol juntos!', affinityDelta: 14, moodDelta: 16, response: 'Diego te puxa pra um abraço forte: "Contigo eu já venci o campeonato."' },
        { id: 'die_d2', text: 'Depois da volta, quero descansar na cobertura contigo.', affinityDelta: 12, moodDelta: 14, response: 'Acelerar na rua e desacelerar nos seus braços. Perfeito.' },
      ],
    },
  },
  specialEvent: {
    id: 'evt_diego_midnight_drive',
    title: 'Corrida Sob as Luzes da Baía',
    requiredStage: 'friend',
    locationId: 'coastal_boardwalk',
    introText: 'À noite, Diego estaciona no mirante do Calçadão da Baía com vista para toda a cidade iluminada e te entrega a chave do carro de corrida dele para dar uma volta.',
    choices: [
      { id: 'evt_die_1', text: 'Aceitar o volante e fazer uma curva limpa impressionando Diego', affinityDelta: 18, moodDelta: 18, response: 'Diego ri maravilhado: "Você nasceu pra isso!! Agora eu tô oficialmente apaixonado."' },
      { id: 'evt_die_2', text: 'Ficar encostado no capô olhando as luzes da cidade com ele', affinityDelta: 16, moodDelta: 16, response: 'Ele passa o braço pelos seus ombros: "Pela primeira vez eu não tenho pressa nenhuma."' },
    ],
  },
  personalQuest: {
    id: 'quest_diego_coastal_cup',
    title: 'Copa Costeira Solaria',
    minStage: 'friend',
    steps: [
      { description: 'Leve uma Pulseira VIP Eclipse (Balada Eclipse) para Diego conseguir patrocinadores na área VIP.', requiredItemId: 'item_vip_pass', promptText: 'Entregar a Pulseira VIP para a reunião de patrocínio', completionResponse: 'Show!! Consegui fechar o patrocínio dos pneus e da telemetria na hora!', affinityReward: 15, moneyReward: 550 },
      { description: 'Converse com Diego novamente para celebrar o pódio da Copa Costeira.', promptText: 'Celebrar a vitória na Copa Costeira', completionResponse: 'Primeiro lugar absoluto!! E o troféu tem seu nome gravado junto comigo.', affinityReward: 20, moneyReward: 1050 },
    ],
  },
};
