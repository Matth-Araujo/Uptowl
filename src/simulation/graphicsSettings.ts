export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GraphicsPresetConfig {
  id: GraphicsQuality;
  label: string;
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  environmentEnabled: boolean;
  environmentIntensity: number;
  skydomeEnabled: boolean;
  skydomeClouds: boolean;
  contactShadowsEnabled: boolean;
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
    environmentEnabled: false,
    environmentIntensity: 0,
    skydomeEnabled: true,
    skydomeClouds: false,
    contactShadowsEnabled: true,
    bloomEnabled: false,
    bloomStrength: 0,
    bloomThreshold: 1.25,
    bloomRadius: 0,
    toneMappingExposure: 1.0,
  },
  medium: {
    id: 'medium',
    label: 'Equilibrado (Recomendado)',
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    environmentEnabled: true,
    environmentIntensity: 0.28,
    skydomeEnabled: true,
    skydomeClouds: true,
    contactShadowsEnabled: true,
    bloomEnabled: true,
    bloomStrength: 0.16,
    bloomThreshold: 1.18,
    bloomRadius: 0.35,
    toneMappingExposure: 0.96,
  },
  high: {
    id: 'high',
    label: 'Alto (Cinematográfico)',
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    environmentEnabled: true,
    environmentIntensity: 0.36,
    skydomeEnabled: true,
    skydomeClouds: true,
    contactShadowsEnabled: true,
    bloomEnabled: true,
    bloomStrength: 0.22,
    bloomThreshold: 1.12,
    bloomRadius: 0.42,
    toneMappingExposure: 0.98,
  },
};

export function getGraphicsPreset(quality: GraphicsQuality): GraphicsPresetConfig {
  return GRAPHICS_PRESETS[quality] ?? GRAPHICS_PRESETS.medium;
}
