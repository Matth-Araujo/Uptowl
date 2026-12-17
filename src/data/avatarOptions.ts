import type { CharacterAppearance, Gender } from '@/types/game';

export interface ColorSwatch {
  id: string;
  label: string;
  hex: string;
}

export interface StyleOption {
  id: string;
  label: string;
}

export interface MorphSliderDef {
  key: string;
  label: string;
  group: 'body' | 'face';
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}

export const SKIN_TONES: readonly ColorSwatch[] = [
  { id: 'porcelain', label: 'Porcelana', hex: '#f8e2d4' },
  { id: 'ivory', label: 'Marfim', hex: '#f2cfb8' },
  { id: 'peach', label: 'Pêssego', hex: '#e9be9e' },
  { id: 'warm_beige', label: 'Bege Quente', hex: '#dfb08c' },
  { id: 'sand', label: 'Areia', hex: '#d49d76' },
  { id: 'olive', label: 'Oliva', hex: '#c89268' },
  { id: 'golden_tan', label: 'Bronzeado', hex: '#bd8358' },
  { id: 'caramel', label: 'Caramelo', hex: '#a86e46' },
  { id: 'amber', label: 'Âmbar', hex: '#945d3a' },
  { id: 'chestnut', label: 'Castanho', hex: '#7e4b2e' },
  { id: 'mocha', label: 'Mocha', hex: '#683c24' },
  { id: 'espresso', label: 'Espresso', hex: '#522e1b' },
  { id: 'ebony', label: 'Ébano', hex: '#3d2215' },
  { id: 'deep_ebony', label: 'Ébano Profundo', hex: '#2c180f' },
] as const;

export const EYE_COLORS: readonly ColorSwatch[] = [
  { id: 'dark_brown', label: 'Castanho Escuro', hex: '#2e1d14' },
  { id: 'warm_brown', label: 'Castanho Mel', hex: '#63412c' },
  { id: 'amber', label: 'Âmbar', hex: '#a16207' },
  { id: 'hazel', label: 'Avelã', hex: '#6f7339' },
  { id: 'emerald', label: 'Verde Esmeralda', hex: '#15803d' },
  { id: 'sage', label: 'Verde Claro', hex: '#4d7c6f' },
  { id: 'ocean', label: 'Azul Oceano', hex: '#1d4ed8' },
  { id: 'ice_blue', label: 'Azul Gelo', hex: '#38bdf8' },
  { id: 'steel_grey', label: 'Cinza Aço', hex: '#64748b' },
  { id: 'violet', label: 'Violeta', hex: '#7c3aed' },
] as const;

export const HAIR_COLORS: readonly ColorSwatch[] = [
  { id: 'jet_black', label: 'Preto Intenso', hex: '#141418' },
  { id: 'soft_black', label: 'Preto Natural', hex: '#231f20' },
  { id: 'dark_brown', label: 'Castanho Escuro', hex: '#3a261b' },
  { id: 'chestnut', label: 'Castanho Médio', hex: '#5c3a26' },
  { id: 'caramel_brown', label: 'Castanho Claro', hex: '#865836' },
  { id: 'honey_blonde', label: 'Loiro Mel', hex: '#c09250' },
  { id: 'platinum', label: 'Platinado', hex: '#e7e2d5' },
  { id: 'copper', label: 'Ruivo Acobreado', hex: '#a84323' },
  { id: 'auburn', label: 'Ruivo Escuro', hex: '#75291c' },
  { id: 'silver', label: 'Grisalho', hex: '#94a3b8' },
  { id: 'rose_pink', label: 'Rosa Pastel', hex: '#f472b6' },
  { id: 'electric_blue', label: 'Azul Elétrico', hex: '#2563eb' },
  { id: 'plum', label: 'Roxo Ameixa', hex: '#6d28d9' },
  { id: 'teal', label: 'Verde Turquesa', hex: '#0d9488' },
] as const;

export const CLOTHING_COLORS: readonly ColorSwatch[] = [
  { id: 'obsidian', label: 'Preto', hex: '#18181b' },
  { id: 'slate', label: 'Grafite', hex: '#334155' },
  { id: 'pearl', label: 'Branco', hex: '#f8fafc' },
  { id: 'cream', label: 'Creme', hex: '#e7e5e4' },
  { id: 'camel', label: 'Caramelo', hex: '#b47b49' },
  { id: 'navy', label: 'Azul Marinho', hex: '#1e3a8a' },
  { id: 'denim', label: 'Jeans', hex: '#3b6ea5' },
  { id: 'sky', label: 'Azul Claro', hex: '#38bdf8' },
  { id: 'emerald', label: 'Esmeralda', hex: '#059669' },
  { id: 'olive', label: 'Verde Oliva', hex: '#4d6b3c' },
  { id: 'crimson', label: 'Vermelho', hex: '#dc2626' },
  { id: 'burgundy', label: 'Vinho', hex: '#881337' },
  { id: 'coral', label: 'Coral', hex: '#fb7185' },
  { id: 'amber', label: 'Mostarda', hex: '#d97706' },
  { id: 'violet', label: 'Lilás', hex: '#8b5cf6' },
  { id: 'gold', label: 'Dourado', hex: '#eab308' },
] as const;

export const LIPSTICK_COLORS: readonly ColorSwatch[] = [
  { id: 'nude_rose', label: 'Nude Rosé', hex: '#c07a74' },
  { id: 'terracotta', label: 'Terracota', hex: '#a64d3e' },
  { id: 'coral_pink', label: 'Coral', hex: '#e15b64' },
  { id: 'classic_red', label: 'Vermelho Clássico', hex: '#b91c1c' },
  { id: 'wine', label: 'Vinho', hex: '#6b1230' },
  { id: 'berry', label: 'Framboesa', hex: '#be185d' },
  { id: 'peach_gloss', label: 'Pêssego', hex: '#d97762' },
  { id: 'dark_plum', label: 'Ameixa Escuro', hex: '#4c1d4b' },
] as const;

export const EYE_SHAPES: readonly StyleOption[] = [
  { id: 'almond', label: 'Amendoados' },
  { id: 'round', label: 'Grandes / Redondos' },
  { id: 'upturned', label: 'Felinos' },
  { id: 'narrow', label: 'Estreitos' },
  { id: 'hooded', label: 'Marcantes' },
] as const;

export const HAIR_STYLES: readonly StyleOption[] = [
  { id: 'buzz', label: 'Raspado / Curto' },
  { id: 'undercut', label: 'Undercut Moderno' },
  { id: 'short_textured', label: 'Curto Texturizado' },
  { id: 'bob', label: 'Corte Bob' },
  { id: 'medium_wave', label: 'Médio Ondulado' },
  { id: 'long_straight', label: 'Longo Liso' },
  { id: 'curly_afro', label: 'Cacheado Volumoso' },
  { id: 'ponytail', label: 'Rabo de Cavalo' },
  { id: 'top_bun', label: 'Coque Alto' },
  { id: 'braids', label: 'Tranças Longas' },
] as const;

export const SCAR_OPTIONS: readonly StyleOption[] = [
  { id: 'none', label: 'Nenhuma' },
  { id: 'brow_slash', label: 'Cicatriz na Sobrancelha' },
  { id: 'cheek_line', label: 'Cicatriz na Bochecha' },
  { id: 'chin_mark', label: 'Cicatriz no Queixo' },
] as const;

export const TOP_OPTIONS: readonly StyleOption[] = [
  { id: 'top_casual_tee', label: 'Camiseta Casual' },
  { id: 'top_jacket', label: 'Jaqueta Urbana' },
  { id: 'top_blazer', label: 'Blazer Executivo' },
  { id: 'top_tank', label: 'Regata Esportiva' },
  { id: 'top_hoodie', label: 'Moletom Street' },
  { id: 'top_crop', label: 'Top Moderno' },
] as const;

export const BOTTOM_OPTIONS: readonly StyleOption[] = [
  { id: 'bottom_slim_jeans', label: 'Calça Jeans Slim' },
  { id: 'bottom_tailored', label: 'Calça Social' },
  { id: 'bottom_shorts', label: 'Bermuda / Shorts' },
  { id: 'bottom_skirt', label: 'Saia Midi' },
  { id: 'bottom_joggers', label: 'Calça Jogger' },
] as const;

export const SHOES_OPTIONS: readonly StyleOption[] = [
  { id: 'shoes_sneakers', label: 'Tênis Urbano' },
  { id: 'shoes_boots', label: 'Botas' },
  { id: 'shoes_loafers', label: 'Sapato Social' },
  { id: 'shoes_heels', label: 'Salto / Plataforma' },
] as const;

export const ACCESSORY_OPTIONS: readonly StyleOption[] = [
  { id: 'none', label: 'Nenhum' },
  { id: 'acc_sunglasses', label: 'Óculos de Sol' },
  { id: 'acc_glasses', label: 'Óculos de Grau' },
  { id: 'acc_necklace', label: 'Colar / Corrente' },
  { id: 'acc_cap', label: 'Boné Urbano' },
  { id: 'acc_earrings', label: 'Brincos Argola' },
] as const;

export const MORPH_SLIDERS: readonly MorphSliderDef[] = [
  // Body morphs
  { key: 'height', label: 'Altura', group: 'body', min: -1, max: 1, step: 0.05, defaultValue: 0 },
  { key: 'weight', label: 'Peso / Porte', group: 'body', min: -1, max: 1, step: 0.05, defaultValue: 0 },
  { key: 'muscle', label: 'Musculatura', group: 'body', min: 0, max: 1, step: 0.05, defaultValue: 0.25 },
  { key: 'curves', label: 'Curvas / Quadril', group: 'body', min: 0, max: 1, step: 0.05, defaultValue: 0.35 },

  // Face morphs
  { key: 'faceWidth', label: 'Largura do Rosto', group: 'face', min: -1, max: 1, step: 0.05, defaultValue: 0 },
  { key: 'jawWidth', label: 'Mandíbula / Queixo', group: 'face', min: -1, max: 1, step: 0.05, defaultValue: 0 },
  { key: 'cheekbones', label: 'Maçãs do Rosto', group: 'face', min: -1, max: 1, step: 0.05, defaultValue: 0.1 },
  { key: 'noseLength', label: 'Comprimento do Nariz', group: 'face', min: -1, max: 1, step: 0.05, defaultValue: 0 },
  { key: 'noseWidth', label: 'Largura do Nariz', group: 'face', min: -1, max: 1, step: 0.05, defaultValue: 0 },
  { key: 'mouthWidth', label: 'Largura da Boca', group: 'face', min: -1, max: 1, step: 0.05, defaultValue: 0 },
  { key: 'lipFullness', label: 'Volume dos Lábios', group: 'face', min: -1, max: 1, step: 0.05, defaultValue: 0.15 },
  { key: 'browHeight', label: 'Altura da Sobrancelha', group: 'face', min: -1, max: 1, step: 0.05, defaultValue: 0 },
  { key: 'browArch', label: 'Arco da Sobrancelha', group: 'face', min: -1, max: 1, step: 0.05, defaultValue: 0.1 },
] as const;

export interface CharacterPresetTemplate {
  id: string;
  label: string;
  name: string;
  appearance: CharacterAppearance;
}

export const BUILTIN_CHARACTER_PRESETS: readonly CharacterPresetTemplate[] = [
  {
    id: 'preset_solaria_chic',
    label: 'Urbana Moderna',
    name: 'Maya',
    appearance: {
      gender: 'female',
      skinTone: '#c89268',
      morphTargets: {
        height: 0.1,
        weight: -0.1,
        muscle: 0.25,
        curves: 0.55,
        faceWidth: -0.05,
        jawWidth: -0.15,
        cheekbones: 0.35,
        noseLength: -0.05,
        noseWidth: -0.1,
        mouthWidth: 0.1,
        lipFullness: 0.45,
        browHeight: 0.1,
        browArch: 0.3,
      },
      eyeShape: 'upturned',
      eyeColor: '#63412c',
      hairStyle: 'medium_wave',
      hairLength: 0.75,
      hairColor: '#3a261b',
      facialMarks: { freckles: 0.25, beautyMark: true, scarId: null },
      makeup: { lipstickColor: '#a64d3e', lipstickOpacity: 0.65, blushOpacity: 0.35, eyelinerOpacity: 0.6 },
      outfit: {
        topId: 'top_jacket',
        topColor: '#18181b',
        bottomId: 'bottom_slim_jeans',
        bottomColor: '#3b6ea5',
        shoesId: 'shoes_boots',
        shoesColor: '#18181b',
        accessoryId: 'acc_earrings',
        accessoryColor: '#eab308',
      },
    },
  },
  {
    id: 'preset_vice_street',
    label: 'Street Masculino',
    name: 'Leo',
    appearance: {
      gender: 'male',
      skinTone: '#945d3a',
      morphTargets: {
        height: 0.35,
        weight: 0.05,
        muscle: 0.65,
        curves: 0.05,
        faceWidth: 0.1,
        jawWidth: 0.45,
        cheekbones: 0.2,
        noseLength: 0.1,
        noseWidth: 0.15,
        mouthWidth: 0.05,
        lipFullness: 0.2,
        browHeight: -0.15,
        browArch: 0.05,
      },
      eyeShape: 'almond',
      eyeColor: '#2e1d14',
      hairStyle: 'undercut',
      hairLength: 0.4,
      hairColor: '#141418',
      facialMarks: { freckles: 0, beautyMark: false, scarId: 'brow_slash' },
      makeup: { lipstickColor: null, lipstickOpacity: 0, blushOpacity: 0, eyelinerOpacity: 0 },
      outfit: {
        topId: 'top_hoodie',
        topColor: '#1e3a8a',
        bottomId: 'bottom_joggers',
        bottomColor: '#18181b',
        shoesId: 'shoes_sneakers',
        shoesColor: '#f8fafc',
        accessoryId: 'acc_necklace',
        accessoryColor: '#eab308',
      },
    },
  },
  {
    id: 'preset_penthouse_exec',
    label: 'Executiva Luxo',
    name: 'Chloe',
    appearance: {
      gender: 'female',
      skinTone: '#f2cfb8',
      morphTargets: {
        height: 0.25,
        weight: -0.2,
        muscle: 0.15,
        curves: 0.45,
        faceWidth: -0.15,
        jawWidth: -0.1,
        cheekbones: 0.45,
        noseLength: 0.05,
        noseWidth: -0.2,
        mouthWidth: 0.05,
        lipFullness: 0.35,
        browHeight: 0.15,
        browArch: 0.45,
      },
      eyeShape: 'almond',
      eyeColor: '#15803d',
      hairStyle: 'top_bun',
      hairLength: 0.6,
      hairColor: '#a84323',
      facialMarks: { freckles: 0.45, beautyMark: false, scarId: null },
      makeup: { lipstickColor: '#b91c1c', lipstickOpacity: 0.8, blushOpacity: 0.25, eyelinerOpacity: 0.7 },
      outfit: {
        topId: 'top_blazer',
        topColor: '#881337',
        bottomId: 'bottom_skirt',
        bottomColor: '#18181b',
        shoesId: 'shoes_heels',
        shoesColor: '#18181b',
        accessoryId: 'acc_sunglasses',
        accessoryColor: '#18181b',
      },
    },
  },
  {
    id: 'preset_coastal_casual',
    label: 'Casual Costeiro',
    name: 'Bruno',
    appearance: {
      gender: 'male',
      skinTone: '#dfb08c',
      morphTargets: {
        height: 0.2,
        weight: 0.0,
        muscle: 0.45,
        curves: 0.05,
        faceWidth: 0.05,
        jawWidth: 0.3,
        cheekbones: 0.15,
        noseLength: 0,
        noseWidth: 0,
        mouthWidth: 0.1,
        lipFullness: 0.1,
        browHeight: -0.05,
        browArch: 0.1,
      },
      eyeShape: 'narrow',
      eyeColor: '#38bdf8',
      hairStyle: 'short_textured',
      hairLength: 0.45,
      hairColor: '#865836',
      facialMarks: { freckles: 0.1, beautyMark: true, scarId: null },
      makeup: { lipstickColor: null, lipstickOpacity: 0, blushOpacity: 0, eyelinerOpacity: 0 },
      outfit: {
        topId: 'top_casual_tee',
        topColor: '#f8fafc',
        bottomId: 'bottom_shorts',
        bottomColor: '#b47b49',
        shoesId: 'shoes_sneakers',
        shoesColor: '#334155',
        accessoryId: 'acc_sunglasses',
        accessoryColor: '#18181b',
      },
    },
  },
] as const;

export function getDefaultMorphTargets(gender: Gender): Record<string, number> {
  const result: Record<string, number> = {};
  for (const slider of MORPH_SLIDERS) {
    result[slider.key] = slider.defaultValue;
  }
  if (gender === 'male') {
    result.height = 0.2;
    result.muscle = 0.45;
    result.curves = 0.05;
    result.jawWidth = 0.25;
  } else {
    result.height = -0.05;
    result.muscle = 0.2;
    result.curves = 0.45;
    result.jawWidth = -0.1;
  }
  return result;
}
