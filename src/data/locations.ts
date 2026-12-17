export type LocationId =
  | 'penthouse_tower'
  | 'central_park'
  | 'solaria_mall'
  | 'cafe_solaria'
  | 'bistro_aurora'
  | 'pulse_gym'
  | 'neon_club'
  | 'coastal_boardwalk';

export interface CityLocation {
  id: LocationId;
  name: string;
  district: string;
  category: 'home' | 'park' | 'shopping' | 'cafe' | 'restaurant' | 'gym' | 'club' | 'beach';
  chunkX: number;
  chunkZ: number;
  worldX: number;
  worldZ: number;
  accentColor: string;
  description: string;
}

export const CITY_LOCATIONS: readonly CityLocation[] = [
  {
    id: 'penthouse_tower',
    name: 'Torre Solaria (Sua Cobertura)',
    district: 'Centro',
    category: 'home',
    chunkX: 0,
    chunkZ: 0,
    worldX: -18,
    worldZ: -18,
    accentColor: '#38bdf8',
    description: 'Edifício de luxo com cobertura panorâmica e garagem privativa.',
  },
  {
    id: 'cafe_solaria',
    name: 'Café Solaria',
    district: 'Centro',
    category: 'cafe',
    chunkX: 0,
    chunkZ: 0,
    worldX: 24,
    worldZ: -20,
    accentColor: '#f59e0b',
    description: 'Cafeteria artesanal no coração da cidade.',
  },
  {
    id: 'central_park',
    name: 'Parque Central Solaria',
    district: 'Jardins',
    category: 'park',
    chunkX: 1,
    chunkZ: 0,
    worldX: 120,
    worldZ: 0,
    accentColor: '#22c55e',
    description: 'Parque arborizado com lagoa e pistas de caminhada.',
  },
  {
    id: 'solaria_mall',
    name: 'Shopping Solaria Plaza',
    district: 'Distrito Moda',
    category: 'shopping',
    chunkX: -1,
    chunkZ: 0,
    worldX: -120,
    worldZ: -18,
    accentColor: '#a855f7',
    description: 'Lojas de roupas, móveis de design e concessionária.',
  },
  {
    id: 'bistro_aurora',
    name: 'Restaurante Aurora',
    district: 'Orla Sul',
    category: 'restaurant',
    chunkX: 0,
    chunkZ: -1,
    worldX: -22,
    worldZ: -116,
    accentColor: '#fb7185',
    description: 'Gastronomia contemporânea com vista para a baía.',
  },
  {
    id: 'pulse_gym',
    name: 'Academia Pulse 24h',
    district: 'Orla Sul',
    category: 'gym',
    chunkX: 1,
    chunkZ: -1,
    worldX: 118,
    worldZ: -118,
    accentColor: '#f97316',
    description: 'Centro fitness completo com vista panorâmica.',
  },
  {
    id: 'neon_club',
    name: 'Balada Eclipse Neon',
    district: 'Orla Sul',
    category: 'club',
    chunkX: -1,
    chunkZ: -1,
    worldX: -118,
    worldZ: -118,
    accentColor: '#ec4899',
    description: 'Música eletrônica, lounge rooftop e pista iluminada.',
  },
  {
    id: 'coastal_boardwalk',
    name: 'Calçadão da Baía',
    district: 'Orla Norte',
    category: 'beach',
    chunkX: 0,
    chunkZ: 1,
    worldX: 0,
    worldZ: 120,
    accentColor: '#06b6d4',
    description: 'Avenida costeira com palmeiras e mirante.',
  },
] as const;

export function findNearestLocation(
  worldX: number,
  worldZ: number,
): { location: CityLocation; distance: number } {
  let nearest = CITY_LOCATIONS[0]!;
  let minDist = Infinity;

  for (const loc of CITY_LOCATIONS) {
    const dist = Math.hypot(loc.worldX - worldX, loc.worldZ - worldZ);
    if (dist < minDist) {
      minDist = dist;
      nearest = loc;
    }
  }

  return { location: nearest, distance: minDist };
}
