import { describe, expect, it } from 'vitest';
import { AudioManager } from '@/engine/AudioManager';
import { getGraphicsPreset, GRAPHICS_PRESETS } from '@/simulation/graphicsSettings';

describe('Phase 6 polish: graphics presets & AudioManager safety', () => {
  it('defines low, medium and high presets with progressive quality scaling', () => {
    const low = getGraphicsPreset('low');
    const med = getGraphicsPreset('medium');
    const high = getGraphicsPreset('high');

    expect(Object.keys(GRAPHICS_PRESETS)).toEqual(['low', 'medium', 'high']);
    expect(low.bloomEnabled).toBe(false);
    expect(low.shadowsEnabled).toBe(false);
    expect(low.environmentEnabled).toBe(false);
    expect(low.environmentIntensity).toBe(0);
    expect(low.skydomeEnabled).toBe(true);
    expect(low.skydomeClouds).toBe(false);
    expect(low.contactShadowsEnabled).toBe(true);

    expect(med.bloomEnabled).toBe(true);
    expect(med.environmentEnabled).toBe(true);
    expect(med.skydomeClouds).toBe(true);
    expect(med.environmentIntensity).toBeGreaterThan(0);

    expect(high.bloomEnabled).toBe(true);
    expect(high.environmentEnabled).toBe(true);
    expect(high.skydomeClouds).toBe(true);
    expect(high.environmentIntensity).toBeGreaterThan(med.environmentIntensity);

    expect(low.maxPixelRatio).toBeLessThan(med.maxPixelRatio);
    expect(med.maxPixelRatio).toBeLessThan(high.maxPixelRatio);
    expect(high.bloomStrength).toBeGreaterThan(med.bloomStrength);
    // Keep bloom threshold above 1.0 in HDR so sunlit surfaces never blow out white
    expect(med.bloomThreshold).toBeGreaterThan(1.0);
    expect(high.bloomThreshold).toBeGreaterThan(1.0);
  });

  it('handles AudioManager volume, mute and procedural SFX safely in headless environments', () => {
    const audio = new AudioManager();
    audio.setMasterVolume(0.5);
    expect(audio.getMasterVolume()).toBe(0.5);

    audio.setMasterVolume(5);
    expect(audio.getMasterVolume()).toBe(1);

    audio.setMuted(true);
    expect(audio.isMuted()).toBe(true);
    audio.setMuted(false);

    // Must never throw in Node/Vitest where WebAudio is absent
    expect(() => audio.playSfx('cash')).not.toThrow();
    expect(() => audio.playSfx('romance_up')).not.toThrow();
    expect(() => audio.updateEngineSound(true, 110)).not.toThrow();
    expect(() => audio.updateRainSound(1)).not.toThrow();
    expect(() => audio.dispose()).not.toThrow();
  });
});
