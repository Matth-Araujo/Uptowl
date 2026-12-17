import type { LocationId } from '@/data/locations';

export interface VenueActivity {
  id: string;
  label: string;
  description: string;
  kind: 'service' | 'job' | 'leisure';
  /** Positive = player pays; negative = player earns salary */
  price: number;
  durationMinutes: number;
  minEnergy?: number;
  effects: {
    energy?: number;
    hunger?: number;
    mood?: number;
  };
}

export interface ShopClothingOffer {
  id: string;
  slot: 'top' | 'bottom' | 'shoes' | 'accessory';
  styleId: string;
  name: string;
  price: number;
  defaultColor: string;
}

export interface VenueConfig {
  locationId: LocationId;
  title: string;
  subtitle: string;
  themeColor: string;
  floorColor: string;
  wallColor: string;
  accentLightHex: string;
  activities: readonly VenueActivity[];
  itemShopIds: readonly string[];
  hasClothingShop?: boolean;
  hasFurnitureShowroom?: boolean;
}

export const SHOP_CLOTHING_CATALOG: readonly ShopClothingOffer[] = [
  { id: 'cloth_jacket', slot: 'top', styleId: 'top_jacket', name: 'Jaqueta Urbana Couro', price: 420, defaultColor: '#18181b' },
  { id: 'cloth_blazer', slot: 'top', styleId: 'top_blazer', name: 'Blazer Executivo Solaria', price: 650, defaultColor: '#1e3a8a' },
  { id: 'cloth_hoodie', slot: 'top', styleId: 'top_hoodie', name: 'Moletom Street Oversized', price: 290, defaultColor: '#334155' },
  { id: 'cloth_tank', slot: 'top', styleId: 'top_tank', name: 'Regata Performance', price: 160, defaultColor: '#059669' },
  { id: 'cloth_crop', slot: 'top', styleId: 'top_crop', name: 'Top Moderno Minimal', price: 210, defaultColor: '#fb7185' },
  { id: 'cloth_tailored', slot: 'bottom', styleId: 'bottom_tailored', name: 'Calça Alfaiataria Slim', price: 380, defaultColor: '#18181b' },
  { id: 'cloth_shorts', slot: 'bottom', styleId: 'bottom_shorts', name: 'Bermuda Resort', price: 180, defaultColor: '#b47b49' },
  { id: 'cloth_skirt', slot: 'bottom', styleId: 'bottom_skirt', name: 'Saia Midi Boutique', price: 260, defaultColor: '#881337' },
  { id: 'cloth_joggers', slot: 'bottom', styleId: 'bottom_joggers', name: 'Calça Jogger Tech', price: 240, defaultColor: '#334155' },
  { id: 'cloth_boots', slot: 'shoes', styleId: 'shoes_boots', name: 'Botas Urbanas', price: 360, defaultColor: '#18181b' },
  { id: 'cloth_loafers', slot: 'shoes', styleId: 'shoes_loafers', name: 'Mocassim Social', price: 410, defaultColor: '#5c4033' },
  { id: 'cloth_heels', slot: 'shoes', styleId: 'shoes_heels', name: 'Salto Plataforma Luxo', price: 440, defaultColor: '#dc2626' },
  { id: 'cloth_sunglasses', slot: 'accessory', styleId: 'acc_sunglasses', name: 'Óculos de Sol Aviador', price: 250, defaultColor: '#18181b' },
  { id: 'cloth_glasses', slot: 'accessory', styleId: 'acc_glasses', name: 'Óculos Design Redondo', price: 220, defaultColor: '#334155' },
  { id: 'cloth_necklace', slot: 'accessory', styleId: 'acc_necklace', name: 'Corrente Dourada', price: 340, defaultColor: '#eab308' },
  { id: 'cloth_cap', slot: 'accessory', styleId: 'acc_cap', name: 'Boné Solaria Street', price: 140, defaultColor: '#1e3a8a' },
  { id: 'cloth_earrings', slot: 'accessory', styleId: 'acc_earrings', name: 'Brincos Argola Ouro', price: 290, defaultColor: '#eab308' },
] as const;

export const VENUE_CONFIGS: Partial<Record<LocationId, VenueConfig>> = {
  cafe_solaria: {
    locationId: 'cafe_solaria',
    title: 'Café Solaria',
    subtitle: 'Torrefação artesanal, brunch e ambiente aconchegante',
    themeColor: '#f59e0b',
    floorColor: '#9a714f',
    wallColor: '#f5efe6',
    accentLightHex: '#fde68a',
    activities: [
      {
        id: 'cafe_espresso_break',
        label: 'Tomar Cappuccino & Pão de Queijo',
        description: 'Recarrega energia e fome rapidamente.',
        kind: 'service',
        price: 32,
        durationMinutes: 25,
        effects: { energy: 26, hunger: 22, mood: 14 },
      },
      {
        id: 'cafe_work_barista',
        label: 'Turno de Barista (Freelance)',
        description: 'Trabalhe 2 horas preparando cafés especiais.',
        kind: 'job',
        price: -320,
        durationMinutes: 120,
        minEnergy: 20,
        effects: { energy: -20, hunger: -12, mood: 4 },
      },
    ],
    itemShopIds: ['item_artisan_espresso', 'item_almond_croissant', 'item_gourmet_truffles'],
  },

  bistro_aurora: {
    locationId: 'bistro_aurora',
    title: 'Restaurante Aurora',
    subtitle: 'Alta gastronomia contemporânea na Orla Sul',
    themeColor: '#fb7185',
    floorColor: '#2d2424',
    wallColor: '#3b2e32',
    accentLightHex: '#fda4af',
    activities: [
      {
        id: 'bistro_tasting_menu',
        label: 'Menu Degustação do Chef',
        description: 'Refeição completa que restaura toda a fome e eleva o humor.',
        kind: 'service',
        price: 145,
        durationMinutes: 60,
        effects: { hunger: 75, mood: 32, energy: 10 },
      },
      {
        id: 'bistro_work_souschef',
        label: 'Turno na Cozinha Gourmet',
        description: 'Ajude no serviço de salão e cozinha por 3 horas.',
        kind: 'job',
        price: -520,
        durationMinutes: 180,
        minEnergy: 25,
        effects: { energy: -26, hunger: -10, mood: 6 },
      },
    ],
    itemShopIds: ['item_reserve_wine', 'item_gourmet_truffles', 'item_almond_croissant'],
  },

  solaria_mall: {
    locationId: 'solaria_mall',
    title: 'Shopping Solaria Plaza',
    subtitle: 'Boutique de Moda, Presentes, Design de Interiores & Lifestyle',
    themeColor: '#a855f7',
    floorColor: '#e2e8f0',
    wallColor: '#f8fafc',
    accentLightHex: '#e9d5ff',
    activities: [
      {
        id: 'mall_window_shopping',
        label: 'Passeio & Café na Praça',
        description: 'Relaxe observando vitrines e música ambiente.',
        kind: 'leisure',
        price: 20,
        durationMinutes: 45,
        effects: { mood: 20, energy: -6 },
      },
      {
        id: 'mall_work_stylist',
        label: 'Consultoria de Moda (Turno)',
        description: 'Atenda clientes VIP na galeria por 3 horas.',
        kind: 'job',
        price: -480,
        durationMinutes: 180,
        minEnergy: 22,
        effects: { energy: -22, hunger: -14, mood: 8 },
      },
    ],
    itemShopIds: [
      'item_flower_bouquet',
      'item_luxury_perfume',
      'item_art_book',
      'item_rare_vinyl',
      'item_polaroid_pack',
      'item_smartwatch_band',
    ],
    hasClothingShop: true,
    hasFurnitureShowroom: true,
  },

  pulse_gym: {
    locationId: 'pulse_gym',
    title: 'Academia Pulse 24h',
    subtitle: 'Musculação, cardio e bem-estar de alta performance',
    themeColor: '#f97316',
    floorColor: '#18181b',
    wallColor: '#27272a',
    accentLightHex: '#fdba74',
    activities: [
      {
        id: 'gym_workout',
        label: 'Treino Funcional & Musculação',
        description: 'Aumenta muito o humor e disposição geral.',
        kind: 'leisure',
        price: 35,
        durationMinutes: 75,
        minEnergy: 20,
        effects: { energy: -22, hunger: -18, mood: 34 },
      },
      {
        id: 'gym_yoga',
        label: 'Sessão de Yoga & Recuperação',
        description: 'Alivia o estresse e recupera parte da energia.',
        kind: 'leisure',
        price: 40,
        durationMinutes: 50,
        effects: { energy: 14, mood: 26, hunger: -6 },
      },
      {
        id: 'gym_work_coach',
        label: 'Auxiliar de Treino (Turno)',
        description: 'Acompanhe alunos por 2h30.',
        kind: 'job',
        price: -410,
        durationMinutes: 150,
        minEnergy: 25,
        effects: { energy: -24, hunger: -16, mood: 10 },
      },
    ],
    itemShopIds: ['item_protein_shake', 'item_smartwatch_band'],
  },

  neon_club: {
    locationId: 'neon_club',
    title: 'Balada Eclipse Neon',
    subtitle: 'Pista eletrônica, drinks autorais e lounge rooftop',
    themeColor: '#ec4899',
    floorColor: '#09090b',
    wallColor: '#181024',
    accentLightHex: '#f472b6',
    activities: [
      {
        id: 'club_dance',
        label: 'Dançar na Pista Principal',
        description: 'Boost máximo de humor ao som dos DJs residentes.',
        kind: 'leisure',
        price: 55,
        durationMinutes: 90,
        minEnergy: 15,
        effects: { mood: 45, energy: -22, hunger: -10 },
      },
      {
        id: 'club_work_dj',
        label: 'Set de DJ / Host VIP',
        description: 'Comande o som e o camarote por 3 horas.',
        kind: 'job',
        price: -620,
        durationMinutes: 180,
        minEnergy: 25,
        effects: { energy: -28, hunger: -12, mood: 18 },
      },
    ],
    itemShopIds: ['item_vip_pass', 'item_rare_vinyl'],
  },

  central_park: {
    locationId: 'central_park',
    title: 'Parque Central Solaria',
    subtitle: 'Natureza, lagoa central e eventos ao ar livre',
    themeColor: '#22c55e',
    floorColor: '#3f6a41',
    wallColor: '#7dd3fc',
    accentLightHex: '#bbf7d0',
    activities: [
      {
        id: 'park_jog',
        label: 'Corrida ao Redor da Lagoa',
        description: 'Gratuito, revigorante e excelente para o humor.',
        kind: 'leisure',
        price: 0,
        durationMinutes: 45,
        minEnergy: 15,
        effects: { energy: -14, hunger: -12, mood: 28 },
      },
      {
        id: 'park_meditate',
        label: 'Descansar na Grama',
        description: 'Recupere energia e calma gratuitamente.',
        kind: 'leisure',
        price: 0,
        durationMinutes: 40,
        effects: { energy: 24, mood: 18 },
      },
      {
        id: 'park_photo_gig',
        label: 'Ensaio Fotográfico Urbano',
        description: 'Trabalho freelance fotografando turistas e paisagens.',
        kind: 'job',
        price: -290,
        durationMinutes: 90,
        minEnergy: 15,
        effects: { energy: -14, hunger: -10, mood: 12 },
      },
    ],
    itemShopIds: ['item_flower_bouquet', 'item_polaroid_pack'],
  },

  coastal_boardwalk: {
    locationId: 'coastal_boardwalk',
    title: 'Calçadão da Baía',
    subtitle: 'Brisa do mar, quiosques tropicais e mirante',
    themeColor: '#06b6d4',
    floorColor: '#d6c3a5',
    wallColor: '#38bdf8',
    accentLightHex: '#a5f3fc',
    activities: [
      {
        id: 'boardwalk_coconut',
        label: 'Água de Coco & Mirante',
        description: 'Refrescante com vista panorâmica do oceano.',
        kind: 'service',
        price: 18,
        durationMinutes: 30,
        effects: { energy: 16, hunger: 12, mood: 24 },
      },
      {
        id: 'boardwalk_work_guide',
        label: 'Guia de Passeio Costeiro',
        description: 'Conduza visitantes pela orla por 2 horas.',
        kind: 'job',
        price: -340,
        durationMinutes: 120,
        minEnergy: 18,
        effects: { energy: -18, hunger: -10, mood: 14 },
      },
    ],
    itemShopIds: ['item_polaroid_pack', 'item_protein_shake'],
  },
};

export function getVenueConfig(locationId: LocationId): VenueConfig | undefined {
  return VENUE_CONFIGS[locationId];
}
