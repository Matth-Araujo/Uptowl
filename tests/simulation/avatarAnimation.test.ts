import { describe, expect, it } from 'vitest';
import {
  classifyAvatarSlot,
  expandMorphTargetWeights,
  getCrossFadeDuration,
  resolveClipNameForState,
  resolveLocomotionState,
} from '@/simulation/avatarAnimation';

describe('V2 Etapa 2: avatarAnimation (mesh-agnostic state machine & slot matching)', () => {
  it('resolves locomotion states with hysteresis and jump priority', () => {
    expect(resolveLocomotionState(0, true, 'idle')).toBe('idle');
    expect(resolveLocomotionState(0.2, true, 'idle')).toBe('walk');
    expect(resolveLocomotionState(0.85, true, 'walk')).toBe('run');
    // Hysteresis keeps 'run' active between 0.68 and 0.78
    expect(resolveLocomotionState(0.72, true, 'run')).toBe('run');
    expect(resolveLocomotionState(0.6, true, 'run')).toBe('walk');
    // Hysteresis keeps 'walk' active down to 0.05
    expect(resolveLocomotionState(0.06, true, 'walk')).toBe('walk');
    expect(resolveLocomotionState(0.02, true, 'walk')).toBe('idle');
    // Airborne overrides everything to jump
    expect(resolveLocomotionState(0.95, false, 'run')).toBe('jump');
    expect(resolveLocomotionState(0, false, 'idle')).toBe('jump');
    expect(resolveLocomotionState(0.5, true, 'jump')).toBe('walk');
  });

  it('computes sensible crossfade durations', () => {
    expect(getCrossFadeDuration(null, 'idle')).toBe(0);
    expect(getCrossFadeDuration('idle', 'idle')).toBe(0);
    expect(getCrossFadeDuration('walk', 'jump')).toBeLessThan(getCrossFadeDuration('idle', 'walk'));
    expect(getCrossFadeDuration('idle', 'walk')).toBeGreaterThan(0);
  });

  it('matches Quaternius, MakeHuman and Mixamo clip names while avoiding root-motion and strafe variants', () => {
    const quaterniusClips = [
      'Idle_Loop',
      'Idle_Talking_Loop',
      'Walk_Bwd_Loop',
      'Walk_Loop_RM',
      'Walk_Loop',
      'Jog_Fwd_Loop',
      'Sprint_Loop',
      'Jump_Start',
      'Jump_Loop',
      'Jump_Land',
    ];
    expect(resolveClipNameForState(quaterniusClips, 'idle')).toBe('Idle_Loop');
    expect(resolveClipNameForState(quaterniusClips, 'walk')).toBe('Walk_Loop');
    expect(resolveClipNameForState(quaterniusClips, 'run')).toBe('Sprint_Loop');
    expect(resolveClipNameForState(quaterniusClips, 'jump')).toBe('Jump_Loop');

    // Explicit override always wins
    expect(resolveClipNameForState(quaterniusClips, 'run', { run: 'Jog_Fwd_Loop' })).toBe(
      'Jog_Fwd_Loop',
    );

    const mixamoClips = ['Breathing Idle', 'Walking', 'Running', 'Jumping'];
    expect(resolveClipNameForState(mixamoClips, 'idle')).toBe('Breathing Idle');
    expect(resolveClipNameForState(mixamoClips, 'walk')).toBe('Walking');
    expect(resolveClipNameForState(mixamoClips, 'run')).toBe('Running');
    expect(resolveClipNameForState(mixamoClips, 'jump')).toBe('Jumping');
  });

  it('classifies GLB material/mesh names into semantic customization slots with profile overrides', () => {
    expect(classifyAvatarSlot('Skin_Mat')).toBe('skin');
    expect(classifyAvatarSlot('Hair_Long')).toBe('hair');
    expect(classifyAvatarSlot('Jacket_Blue')).toBe('top');
    expect(classifyAvatarSlot('Jeans_Dark')).toBe('bottom');
    expect(classifyAvatarSlot('Sneaker_Mesh')).toBe('shoes');
    expect(classifyAvatarSlot('Iris_Left')).toBe('eye');
    expect(classifyAvatarSlot('RandomProp')).toBe('other');

    expect(
      classifyAvatarSlot('MPFB_Torso_01', { topMaterialPatterns: ['mpfb_torso'] }),
    ).toBe('top');
  });

  it('expands internal morph keys using profile aliases without overwriting explicit values', () => {
    const expanded = expandMorphTargetWeights(
      { weight: 0.6, muscle: 0.2 },
      { morphAliases: { weight: ['Body_Weight', 'MPFB_Weight'] } },
    );
    expect(expanded.weight).toBe(0.6);
    expect(expanded.Body_Weight).toBe(0.6);
    expect(expanded.MPFB_Weight).toBe(0.6);
    expect(expanded.muscle).toBe(0.2);
  });
});
