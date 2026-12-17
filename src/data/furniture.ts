import type { PlacedFurniture } from '@/types/game';

export type FurnitureCategory = 'living' | 'bedroom' | 'kitchen' | 'bathroom' | 'balcony';

export type FurnitureMaterialVariant = 'matte' | 'wood' | 'gloss' | 'metallic';

export interface FurnitureInteraction {
  label: string;
  energyDelta?: number;
  hungerDelta?: number;
  moodDelta?: number;
}

export interface FurnitureCatalogItem {
  id: string;
  name: string;
  category: FurnitureCategory;
  price: number;
  widthCells: number;
  depthCells: number;
  heightMeters: number;
  assetId: string;
  defaultColor: string;
  defaultMaterial: FurnitureMaterialVariant;
  isRug?: boolean;
  /** Optional quick interaction when walking near this furniture in Live Mode */
  interaction?: FurnitureInteraction;
}

export const FURNITURE_CATEGORIES: readonly { id: FurnitureCategory; label: string }[] = [
  { id: 'living', label: 'Sala' },
  { id: 'bedroom', label: 'Quarto' },
  { id: 'kitchen', label: 'Cozinha' },
  { id: 'bathroom', label: 'Banheiro' },
  { id: 'balcony', label: 'Varanda' },
] as const;

export const FURNITURE_MATERIALS: readonly {
  id: FurnitureMaterialVariant;
  label: string;
  roughness: number;
  metalness: number;
}[] = [
  { id: 'matte', label: 'Tecido / Fosco', roughness: 0.82, metalness: 0.04 },
  { id: 'wood', label: 'Madeira / Acetinado', roughness: 0.56, metalness: 0.06 },
  { id: 'gloss', label: 'Laqueado', roughness: 0.22, metalness: 0.14 },
  { id: 'metallic', label: 'Metálico', roughness: 0.26, metalness: 0.72 },
] as const;

export const FURNITURE_COLOR_SWATCHES: readonly { id: string; label: string; hex: string }[] = [
  { id: 'ivory', label: 'Off-White', hex: '#f1f5f9' },
  { id: 'sand', label: 'Areia', hex: '#d6c7b2' },
  { id: 'oak', label: 'Carvalho', hex: '#a67c52' },
  { id: 'walnut', label: 'Nogueira', hex: '#5c4033' },
  { id: 'charcoal', label: 'Grafite', hex: '#334155' },
  { id: 'obsidian', label: 'Preto', hex: '#18181b' },
  { id: 'navy', label: 'Azul Marinho', hex: '#1e3a5f' },
  { id: 'sage', label: 'Verde Sálvia', hex: '#4d7c6f' },
  { id: 'terracotta', label: 'Terracota', hex: '#b4533c' },
  { id: 'mustard', label: 'Mostarda', hex: '#ca8a04' },
  { id: 'blush', label: 'Rosé', hex: '#d48c94' },
  { id: 'gold', label: 'Dourado', hex: '#d4af37' },
] as const;

export const FURNITURE_CATALOG: readonly FurnitureCatalogItem[] = [
  // SALA (Living)
  {
    id: 'sofa_luxury',
    name: 'Sofá Modular Luxo',
    category: 'living',
    price: 2400,
    widthCells: 3,
    depthCells: 1,
    heightMeters: 0.88,
    assetId: 'furniture.sofa_luxury',
    defaultColor: '#d6c7b2',
    defaultMaterial: 'matte',
    interaction: { label: 'Relaxar no Sofá', energyDelta: 12, moodDelta: 15 },
  },
  {
    id: 'armchair_velvet',
    name: 'Poltrona Lounge',
    category: 'living',
    price: 950,
    widthCells: 1,
    depthCells: 1,
    heightMeters: 0.85,
    assetId: 'furniture.armchair_velvet',
    defaultColor: '#4d7c6f',
    defaultMaterial: 'matte',
    interaction: { label: 'Descansar na Poltrona', energyDelta: 8, moodDelta: 10 },
  },
  {
    id: 'coffee_table',
    name: 'Mesa de Centro',
    category: 'living',
    price: 680,
    widthCells: 2,
    depthCells: 1,
    heightMeters: 0.45,
    assetId: 'furniture.coffee_table',
    defaultColor: '#5c4033',
    defaultMaterial: 'wood',
  },
  {
    id: 'tv_console',
    name: 'Rack com Smart TV 75"',
    category: 'living',
    price: 3200,
    widthCells: 3,
    depthCells: 1,
    heightMeters: 1.55,
    assetId: 'furniture.tv_console',
    defaultColor: '#334155',
    defaultMaterial: 'gloss',
    interaction: { label: 'Assistir Filme', moodDelta: 22, energyDelta: -4 },
  },
  {
    id: 'bookshelf_modern',
    name: 'Estante Arquitetônica',
    category: 'living',
    price: 1150,
    widthCells: 2,
    depthCells: 1,
    heightMeters: 2.1,
    assetId: 'furniture.bookshelf_modern',
    defaultColor: '#a67c52',
    defaultMaterial: 'wood',
    interaction: { label: 'Ler Livro', moodDelta: 14 },
  },
  {
    id: 'rug_designer',
    name: 'Tapete Geométrico',
    category: 'living',
    price: 540,
    widthCells: 3,
    depthCells: 2,
    heightMeters: 0.04,
    assetId: 'furniture.rug_designer',
    defaultColor: '#f1f5f9',
    defaultMaterial: 'matte',
    isRug: true,
  },
  {
    id: 'floor_lamp',
    name: 'Luminária Arco LED',
    category: 'living',
    price: 480,
    widthCells: 1,
    depthCells: 1,
    heightMeters: 1.95,
    assetId: 'furniture.floor_lamp',
    defaultColor: '#d4af37',
    defaultMaterial: 'metallic',
  },
  {
    id: 'dining_table',
    name: 'Mesa de Jantar 4 Lugares',
    category: 'living',
    price: 1850,
    widthCells: 2,
    depthCells: 2,
    heightMeters: 0.8,
    assetId: 'furniture.dining_table',
    defaultColor: '#a67c52',
    defaultMaterial: 'wood',
  },

  // QUARTO (Bedroom)
  {
    id: 'bed_king',
    name: 'Cama King Panorâmica',
    category: 'bedroom',
    price: 3400,
    widthCells: 2,
    depthCells: 3,
    heightMeters: 1.05,
    assetId: 'furniture.bed_king',
    defaultColor: '#f1f5f9',
    defaultMaterial: 'matte',
    interaction: { label: 'Dormir / Cochilar', energyDelta: 55, moodDelta: 12 },
  },
  {
    id: 'wardrobe_glass',
    name: 'Closet / Guarda-Roupa',
    category: 'bedroom',
    price: 2200,
    widthCells: 2,
    depthCells: 1,
    heightMeters: 2.3,
    assetId: 'furniture.wardrobe_glass',
    defaultColor: '#5c4033',
    defaultMaterial: 'wood',
  },
  {
    id: 'nightstand',
    name: 'Mesa de Cabeceira',
    category: 'bedroom',
    price: 420,
    widthCells: 1,
    depthCells: 1,
    heightMeters: 0.62,
    assetId: 'furniture.nightstand',
    defaultColor: '#a67c52',
    defaultMaterial: 'wood',
  },
  {
    id: 'desk_setup',
    name: 'Escrivaninha Home Office',
    category: 'bedroom',
    price: 1750,
    widthCells: 2,
    depthCells: 1,
    heightMeters: 1.15,
    assetId: 'furniture.desk_setup',
    defaultColor: '#18181b',
    defaultMaterial: 'gloss',
    interaction: { label: 'Usar Computador', moodDelta: 12, energyDelta: -6 },
  },
  {
    id: 'vanity_mirror',
    name: 'Penteadeira com Espelho',
    category: 'bedroom',
    price: 1280,
    widthCells: 2,
    depthCells: 1,
    heightMeters: 1.6,
    assetId: 'furniture.vanity_mirror',
    defaultColor: '#f1f5f9',
    defaultMaterial: 'gloss',
    interaction: { label: 'Arrumar Visual', moodDelta: 15 },
  },

  // COZINHA (Kitchen)
  {
    id: 'kitchen_island',
    name: 'Ilha Gourmet com Bancada',
    category: 'kitchen',
    price: 2600,
    widthCells: 3,
    depthCells: 1,
    heightMeters: 0.95,
    assetId: 'furniture.kitchen_island',
    defaultColor: '#f1f5f9',
    defaultMaterial: 'gloss',
  },
  {
    id: 'fridge_smart',
    name: 'Geladeira Inox Side-by-Side',
    category: 'kitchen',
    price: 2900,
    widthCells: 1,
    depthCells: 1,
    heightMeters: 2.05,
    assetId: 'furniture.fridge_smart',
    defaultColor: '#334155',
    defaultMaterial: 'metallic',
    interaction: { label: 'Fazer Lanche', hungerDelta: 38, moodDelta: 8 },
  },
  {
    id: 'stove_oven',
    name: 'Fogão Cooktop & Forno',
    category: 'kitchen',
    price: 1900,
    widthCells: 1,
    depthCells: 1,
    heightMeters: 0.95,
    assetId: 'furniture.stove_oven',
    defaultColor: '#18181b',
    defaultMaterial: 'metallic',
    interaction: { label: 'Cozinhar Refeição', hungerDelta: 55, moodDelta: 15, energyDelta: -5 },
  },
  {
    id: 'kitchen_counter',
    name: 'Balcão com Pia',
    category: 'kitchen',
    price: 1450,
    widthCells: 2,
    depthCells: 1,
    heightMeters: 0.95,
    assetId: 'furniture.kitchen_counter',
    defaultColor: '#5c4033',
    defaultMaterial: 'wood',
  },
  {
    id: 'espresso_bar',
    name: 'Estação de Café Espresso',
    category: 'kitchen',
    price: 890,
    widthCells: 1,
    depthCells: 1,
    heightMeters: 1.15,
    assetId: 'furniture.espresso_bar',
    defaultColor: '#b4533c',
    defaultMaterial: 'metallic',
    interaction: { label: 'Tomar Espresso', energyDelta: 24, moodDelta: 10 },
  },

  // BANHEIRO (Bathroom)
  {
    id: 'spa_bathtub',
    name: 'Banheira de Imersão Spa',
    category: 'bathroom',
    price: 3600,
    widthCells: 2,
    depthCells: 1,
    heightMeters: 0.72,
    assetId: 'furniture.spa_bathtub',
    defaultColor: '#f1f5f9',
    defaultMaterial: 'gloss',
    interaction: { label: 'Banho Relaxante', energyDelta: 20, moodDelta: 30 },
  },
  {
    id: 'bath_vanity',
    name: 'Gabinete com Pia Dupla',
    category: 'bathroom',
    price: 1500,
    widthCells: 2,
    depthCells: 1,
    heightMeters: 1.5,
    assetId: 'furniture.bath_vanity',
    defaultColor: '#d6c7b2',
    defaultMaterial: 'gloss',
  },
  {
    id: 'shower_glass',
    name: 'Box Chuveiro Panorâmico',
    category: 'bathroom',
    price: 2100,
    widthCells: 1,
    depthCells: 1,
    heightMeters: 2.25,
    assetId: 'furniture.shower_glass',
    defaultColor: '#334155',
    defaultMaterial: 'metallic',
    interaction: { label: 'Tomar Banho Rápido', energyDelta: 14, moodDelta: 16 },
  },
  {
    id: 'toilet_modern',
    name: 'Vaso Sanitário Inteligente',
    category: 'bathroom',
    price: 780,
    widthCells: 1,
    depthCells: 1,
    heightMeters: 0.85,
    assetId: 'furniture.toilet_modern',
    defaultColor: '#f1f5f9',
    defaultMaterial: 'gloss',
  },

  // VARANDA (Balcony)
  {
    id: 'sun_lounger',
    name: 'Espreguiçadeira Resort',
    category: 'balcony',
    price: 1100,
    widthCells: 1,
    depthCells: 2,
    heightMeters: 0.72,
    assetId: 'furniture.sun_lounger',
    defaultColor: '#f1f5f9',
    defaultMaterial: 'wood',
    interaction: { label: 'Curtição na Varanda', energyDelta: 15, moodDelta: 20 },
  },
  {
    id: 'balcony_jacuzzi',
    name: 'Jacuzzi Panorâmica',
    category: 'balcony',
    price: 6800,
    widthCells: 2,
    depthCells: 2,
    heightMeters: 0.92,
    assetId: 'furniture.balcony_jacuzzi',
    defaultColor: '#334155',
    defaultMaterial: 'gloss',
    interaction: { label: 'Relaxar na Jacuzzi', energyDelta: 25, moodDelta: 40 },
  },
  {
    id: 'potted_palm',
    name: 'Palmeira Ornamental',
    category: 'balcony',
    price: 390,
    widthCells: 1,
    depthCells: 1,
    heightMeters: 1.9,
    assetId: 'furniture.potted_palm',
    defaultColor: '#b4533c',
    defaultMaterial: 'matte',
  },
  {
    id: 'firepit_table',
    name: 'Mesa Lareira Externa',
    category: 'balcony',
    price: 1650,
    widthCells: 2,
    depthCells: 1,
    heightMeters: 0.65,
    assetId: 'furniture.firepit_table',
    defaultColor: '#334155',
    defaultMaterial: 'matte',
    interaction: { label: 'Aquecer na Lareira', moodDelta: 18 },
  },
] as const;

export const FURNITURE_CATALOG_MAP = new Map<string, FurnitureCatalogItem>(
  FURNITURE_CATALOG.map((item) => [item.id, item]),
);

export function getFurnitureItem(catalogId: string): FurnitureCatalogItem | undefined {
  return FURNITURE_CATALOG_MAP.get(catalogId);
}

/**
 * Tasteful starter layout so the luxury penthouse already feels welcoming on first visit,
 * while leaving generous space (and starting budget) to decorate, move or sell everything.
 */
export function createStarterPenthouseFurniture(): PlacedFurniture[] {
  return [
    {
      instanceId: 'starter-rug-1',
      catalogId: 'rug_designer',
      gridX: 4,
      gridZ: 6,
      rotationQuarterTurns: 0,
      primaryColor: '#d6c7b2',
      materialVariant: 'matte',
    },
    {
      instanceId: 'starter-sofa-1',
      catalogId: 'sofa_luxury',
      gridX: 4,
      gridZ: 8,
      rotationQuarterTurns: 2,
      primaryColor: '#334155',
      materialVariant: 'matte',
    },
    {
      instanceId: 'starter-coffee-1',
      catalogId: 'coffee_table',
      gridX: 4,
      gridZ: 6,
      rotationQuarterTurns: 0,
      primaryColor: '#a67c52',
      materialVariant: 'wood',
    },
    {
      instanceId: 'starter-bed-1',
      catalogId: 'bed_king',
      gridX: 16,
      gridZ: 6,
      rotationQuarterTurns: 0,
      primaryColor: '#f1f5f9',
      materialVariant: 'matte',
    },
    {
      instanceId: 'starter-fridge-1',
      catalogId: 'fridge_smart',
      gridX: 1,
      gridZ: 14,
      rotationQuarterTurns: 0,
      primaryColor: '#334155',
      materialVariant: 'metallic',
    },
    {
      instanceId: 'starter-palm-1',
      catalogId: 'potted_palm',
      gridX: 2,
      gridZ: 1,
      rotationQuarterTurns: 0,
      primaryColor: '#b4533c',
      materialVariant: 'matte',
    },
  ];
}
