export type ItemCategory = 'food' | 'drink' | 'gift' | 'lifestyle';

export type ItemTag =
  | 'coffee'
  | 'food'
  | 'art'
  | 'music'
  | 'fitness'
  | 'luxury'
  | 'nature'
  | 'fashion'
  | 'tech';

export interface CatalogItem {
  id: string;
  name: string;
  category: ItemCategory;
  price: number;
  description: string;
  tags: readonly ItemTag[];
  /** If consumable, restores player needs when used from inventory */
  consumeEffects?: {
    energy?: number;
    hunger?: number;
    mood?: number;
  };
}

export const ITEMS_CATALOG: readonly CatalogItem[] = [
  {
    id: 'item_artisan_espresso',
    name: 'Espresso Artesanal',
    category: 'drink',
    price: 18,
    description: 'Café especial torrado na hora no Café Solaria.',
    tags: ['coffee'],
    consumeEffects: { energy: 22, mood: 8 },
  },
  {
    id: 'item_almond_croissant',
    name: 'Croissant de Amêndoas',
    category: 'food',
    price: 24,
    description: 'Folhado francês quentinho, perfeito para a manhã.',
    tags: ['coffee', 'food'],
    consumeEffects: { hunger: 28, mood: 10 },
  },
  {
    id: 'item_gourmet_truffles',
    name: 'Caixa de Trufas Belgas',
    category: 'gift',
    price: 85,
    description: 'Presente sofisticado de chocolate artesanal.',
    tags: ['food', 'luxury'],
    consumeEffects: { hunger: 18, mood: 22 },
  },
  {
    id: 'item_reserve_wine',
    name: 'Vinho Reserva Aurora',
    category: 'gift',
    price: 190,
    description: 'Safra selecionada pelo sommelier do Restaurante Aurora.',
    tags: ['luxury', 'food'],
  },
  {
    id: 'item_flower_bouquet',
    name: 'Buquê de Flores Nobres',
    category: 'gift',
    price: 95,
    description: 'Arranjo fresco montado na hora. Clássico romântico.',
    tags: ['nature', 'luxury'],
  },
  {
    id: 'item_rare_vinyl',
    name: 'Disco de Vinil Edição Limitada',
    category: 'gift',
    price: 140,
    description: 'Prensagem especial de jazz e indie eletrônico.',
    tags: ['music', 'art'],
  },
  {
    id: 'item_art_book',
    name: 'Livro de Arte & Arquitetura',
    category: 'gift',
    price: 120,
    description: 'Edição capa dura sobre design contemporâneo.',
    tags: ['art'],
  },
  {
    id: 'item_luxury_perfume',
    name: 'Perfume Solaria Noir',
    category: 'gift',
    price: 280,
    description: 'Fragrância exclusiva da boutique do Shopping Plaza.',
    tags: ['luxury', 'fashion'],
  },
  {
    id: 'item_protein_shake',
    name: 'Shake Proteico Tropical',
    category: 'drink',
    price: 26,
    description: 'Repõe energia e saciedade após treinos pesados.',
    tags: ['fitness'],
    consumeEffects: { energy: 18, hunger: 25, mood: 6 },
  },
  {
    id: 'item_smartwatch_band',
    name: 'Pulseira Fitness Pro',
    category: 'gift',
    price: 160,
    description: 'Acessório esportivo de alta performance.',
    tags: ['fitness', 'tech'],
  },
  {
    id: 'item_polaroid_pack',
    name: 'Filme Fotográfico Instantâneo',
    category: 'gift',
    price: 75,
    description: 'Para registrar momentos na cidade e na orla.',
    tags: ['art', 'nature'],
  },
  {
    id: 'item_vip_pass',
    name: 'Pulseira VIP Eclipse',
    category: 'lifestyle',
    price: 220,
    description: 'Acesso privilegiado ao rooftop da Balada Eclipse.',
    tags: ['music', 'luxury'],
  },
] as const;

export const ITEMS_CATALOG_MAP = new Map<string, CatalogItem>(
  ITEMS_CATALOG.map((item) => [item.id, item]),
);

export function getCatalogItem(itemId: string): CatalogItem | undefined {
  return ITEMS_CATALOG_MAP.get(itemId);
}
