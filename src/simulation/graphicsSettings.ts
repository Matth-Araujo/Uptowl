export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GraphicsPresetConfig {
  id: GraphicsQuality;
  label: string;
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  bloomEnabled: boolean;
  bloomStrength: number;
  bloomThreshold: number;
  bloomRadius: number;
  toneMappingExposure: number;
}

export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsPresetConfig> = {
  low: {
    id: 'low',
    label: 'Desempenho (60 FPS Máx)',
    maxPixelRatio: 1.0,
    shadowsEnabled: false,
    bloomEnabled: false,
    bloomStrength: 0,
    bloomThreshold: 1.0,
    bloomRadius: 0,
    toneMappingExposure: 1.06,
  },
  medium: {
    id: 'medium',
    label: 'Equilibrado (Recomendado)',
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    bloomEnabled: true,
    bloomStrength: 0.28,
    bloomThreshold: 0.88,
    bloomRadius: 0.42,
    toneMappingExposure: 1.08,
  },
  high: {
    id: 'high',
    label: 'Alto (Cinematográfico)',
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    bloomEnabled: true,
    bloomStrength: 0.4,
    bloomThreshold: 0.82,
    bloomRadius: 0.55,
    toneMappingExposure: 1.1,
  },
};

export function getGraphicsPreset(quality: GraphicsQuality): GraphicsPresetConfig {
  return GRAPHICS_PRESETS[quality] ?? GRAPHICS_PRESETS.medium;
}
