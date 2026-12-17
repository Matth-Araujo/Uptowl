import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BUILTIN_CHARACTER_PRESETS, MORPH_SLIDERS } from '@/data/avatarOptions';
import { applyMorphTargetsToObject } from '@/engine/avatar/CharacterRig';
import {
  randomizeAppearance,
  sanitizeAppearance,
  switchAppearanceGender,
} from '@/simulation/appearance';

describe('appearance simulation & morph targets', () => {
  it('clamps out-of-range morph targets and falls back invalid colors/options', () => {
    const dirty = sanitizeAppearance({
      gender: 'male',
      skinTone: 'not-a-hex',
      morphTargets: {
        height: 99,
        weight: -99,
        muscle: -5,
        curves: 10,
      },
      eyeShape: 'alien_eye',
      hairStyle: 'nonexistent_hair',
      hairLength: 5,
      facialMarks: {
        freckles: 4,
        beautyMark: true,
        scarId: 'invalid_scar',
      },
      outfit: {
        topId: 'fake_top',
        topColor: 'blue',
        bottomId: 'bottom_shorts',
        bottomColor: '#112233',
        shoesId: 'shoes_boots',
        shoesColor: '#445566',
        accessoryId: 'fake_acc',
        accessoryColor: '#778899',
      },
    });

    expect(dirty.gender).toBe('male');
    expect(dirty.skinTone).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(dirty.morphTargets.height).toBe(1);
    expect(dirty.morphTargets.weight).toBe(-1);
    expect(dirty.morphTargets.muscle).toBe(0);
    expect(dirty.morphTargets.curves).toBe(1);
    expect(dirty.hairLength).toBe(1);
    expect(dirty.facialMarks.freckles).toBe(1);
    expect(dirty.facialMarks.scarId).toBeNull();
    expect(dirty.outfit.accessoryId).toBeNull();
    expect(dirty.outfit.bottomId).toBe('bottom_shorts');
    expect(dirty.outfit.bottomColor).toBe('#112233');
  });

  it('switches gender cleanly without mutating the original object', () => {
    const female = randomizeAppearance({ gender: 'female', seed: 42 });
    const male = switchAppearanceGender(female, 'male');

    expect(female.gender).toBe('female');
    expect(male.gender).toBe('male');
    expect(male.skinTone).toBe(female.skinTone);
    expect(male.morphTargets.curves).toBeLessThan(female.morphTargets.curves ?? 1);
  });

  it('generates deterministic valid appearances with a seed', () => {
    const a = randomizeAppearance({ gender: 'female', seed: 1337 });
    const b = randomizeAppearance({ gender: 'female', seed: 1337 });
    expect(a).toEqual(b);

    for (const slider of MORPH_SLIDERS) {
      const val = a.morphTargets[slider.key];
      expect(val).toBeDefined();
      expect(val).toBeGreaterThanOrEqual(slider.min);
      expect(val).toBeLessThanOrEqual(slider.max);
    }
  });

  it('keeps all built-in character presets valid under sanitizeAppearance', () => {
    expect(BUILTIN_CHARACTER_PRESETS.length).toBeGreaterThanOrEqual(4);
    for (const preset of BUILTIN_CHARACTER_PRESETS) {
      const sanitized = sanitizeAppearance(preset.appearance);
      expect(sanitized.gender).toBe(preset.appearance.gender);
      expect(sanitized.hairStyle).toBe(preset.appearance.hairStyle);
      expect(sanitized.outfit.topId).toBe(preset.appearance.outfit.topId);
    }
  });

  it('applies morph target weights directly to Three.js meshes with morphTargetDictionary', () => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    mesh.morphTargetDictionary = {
      muscle: 0,
      jawWidth_pos: 1,
      jawWidth_neg: 2,
    };
    mesh.morphTargetInfluences = [0, 0, 0];

    const count = applyMorphTargetsToObject(mesh, { muscle: 0.75, jawWidth: -0.4 });
    expect(count).toBe(3);
    expect(mesh.morphTargetInfluences[0]).toBeCloseTo(0.75);
    expect(mesh.morphTargetInfluences[1]).toBeCloseTo(0);
    expect(mesh.morphTargetInfluences[2]).toBeCloseTo(0.4);
  });
});
