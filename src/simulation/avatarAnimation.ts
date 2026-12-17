export type AvatarLocomotionState = 'idle' | 'walk' | 'run' | 'jump';

export type AvatarCustomizationSlot =
  | 'skin'
  | 'hair'
  | 'top'
  | 'bottom'
  | 'shoes'
  | 'eye'
  | 'other';

/**
 * Data-driven profile describing how a rigged .glb maps to CharacterRig customization
 * and animation slots. Swapping Quaternius PoC -> MakeHuman/custom .glb only requires
 * updating this profile in assetManifest.ts (no CharacterRig rewrite).
 */
export interface AvatarGlbProfile {
  scale?: number;
  rotationY?: number;
  yOffset?: number;
  /** Optional external .glb containing shared AnimationClips for the same skeleton */
  animationGlbUrl?: string | null;
  /** Optional standalone hair .glb attached to the head bone (PoC modular slot) */
  hairGlbUrl?: string | null;
  /** 'bind_pose' preserves world-space coordinates via bone.attach() (e.g. Quaternius Origin-at-0 hair) */
  hairAttachMode?: 'local' | 'bind_pose';
  hairOffset?: { x: number; y: number; z: number };
  hairScale?: number;
  /** Explicit clip name overrides per locomotion state */
  clipOverrides?: Partial<Record<AvatarLocomotionState, string>>;
  skinMaterialPatterns?: string[];
  hairMaterialPatterns?: string[];
  topMaterialPatterns?: string[];
  bottomMaterialPatterns?: string[];
  shoesMaterialPatterns?: string[];
  eyeMaterialPatterns?: string[];
  headBoneNames?: string[];
  spineBoneNames?: string[];
  /** Maps internal morph keys (e.g. 'weight') to candidate GLB morphTargetDictionary names */
  morphAliases?: Record<string, string[]>;
}

const DEFAULT_SLOT_PATTERNS: Record<Exclude<AvatarCustomizationSlot, 'other'>, readonly string[]> = {
  skin: ['skin', 'body', 'flesh', 'head_mat', 'face', 'human', 'default'],
  hair: ['hair', 'brow', 'eyebrow', 'beard', 'lash'],
  top: ['shirt', 'top', 'torso', 'jacket', 'hoodie', 'sweater', 'blazer', 'vest', 'coat', 'suit'],
  bottom: ['pant', 'jeans', 'short', 'skirt', 'trouser', 'bottom', 'legwear'],
  shoes: ['shoe', 'boot', 'sneaker', 'heel', 'foot', 'sole'],
  eye: ['iris', 'eye_color', 'eyeball', 'cornea'],
};

const DEFAULT_CLIP_MATCHERS: Record<AvatarLocomotionState, readonly RegExp[]> = {
  idle: [/^idle_loop$/i, /^idle$/i, /idle.*loop/i, /breathing.*idle/i, /\bidle\b/i],
  walk: [/^walk_loop$/i, /^walk_fwd_loop$/i, /^walk$/i, /walk.*loop/i, /walking/i, /\bwalk\b/i],
  run: [
    /^sprint_loop$/i,
    /^jog_fwd_loop$/i,
    /^run_loop$/i,
    /^run$/i,
    /sprint.*loop/i,
    /jog.*loop/i,
    /run.*loop/i,
    /running/i,
    /\bsprint\b/i,
    /\bjog\b/i,
    /\brun\b/i,
  ],
  jump: [/^jump_loop$/i, /^jump_start$/i, /^jump$/i, /jump.*loop/i, /jump.*start/i, /jumping/i, /\bjump\b/i],
};

/**
 * Pure locomotion state resolver with hysteresis to prevent Walk <-> Run flicker.
 */
export function resolveLocomotionState(
  speedNormalized: number,
  isGrounded: boolean,
  currentState: AvatarLocomotionState,
): AvatarLocomotionState {
  if (!isGrounded) {
    return 'jump';
  }

  const speed = Math.max(0, speedNormalized);

  if (currentState === 'run') {
    if (speed >= 0.68) return 'run';
    if (speed >= 0.08) return 'walk';
    return 'idle';
  }

  if (currentState === 'walk') {
    if (speed >= 0.78) return 'run';
    if (speed >= 0.05) return 'walk';
    return 'idle';
  }

  if (speed >= 0.78) return 'run';
  if (speed >= 0.08) return 'walk';
  return 'idle';
}

/**
 * Returns smooth crossfade duration (seconds) between two locomotion states.
 */
export function getCrossFadeDuration(
  from: AvatarLocomotionState | null,
  to: AvatarLocomotionState,
): number {
  if (from === null || from === to) return 0;
  if (to === 'jump') return 0.1;
  if (from === 'jump') return 0.14;
  return 0.2;
}

/**
 * Finds the best matching AnimationClip name from a GLB's animation list for a given state.
 * Prefers in-place clips over `_RM` (root motion) and loops over one-shot variants.
 */
export function resolveClipNameForState(
  availableClipNames: readonly string[],
  state: AvatarLocomotionState,
  overrides?: Partial<Record<AvatarLocomotionState, string>>,
): string | null {
  if (availableClipNames.length === 0) return null;

  const override = overrides?.[state];
  if (override) {
    const exact = availableClipNames.find((n) => n.toLowerCase() === override.toLowerCase());
    if (exact) return exact;
  }

  // Filter out root-motion variants when non-RM clips exist
  const nonRootMotion = availableClipNames.filter((n) => !/_rm\b|rootmotion/i.test(n));
  const candidates = nonRootMotion.length > 0 ? nonRootMotion : availableClipNames;

  // Ignore directional strafe/backward clips when picking forward locomotion
  const forwardPreferred =
    state === 'walk' || state === 'run'
      ? candidates.filter((n) => !/_(bwd|back|left|right|strafe|crouch)\b/i.test(n))
      : candidates;
  const pool = forwardPreferred.length > 0 ? forwardPreferred : candidates;

  for (const regex of DEFAULT_CLIP_MATCHERS[state]) {
    const found = pool.find((name) => regex.test(name.trim()));
    if (found) return found;
  }

  return null;
}

/**
 * Classifies a GLB material or mesh name into a semantic customization slot
 * (skin, hair, top, bottom, shoes, eye, or other).
 */
export function classifyAvatarSlot(
  rawName: string,
  profile?: AvatarGlbProfile,
): AvatarCustomizationSlot {
  const name = rawName.toLowerCase().trim();
  if (!name) return 'other';

  const orderedSlots: Array<{
    slot: Exclude<AvatarCustomizationSlot, 'other'>;
    custom?: string[];
  }> = [
    { slot: 'eye', custom: profile?.eyeMaterialPatterns },
    { slot: 'hair', custom: profile?.hairMaterialPatterns },
    { slot: 'top', custom: profile?.topMaterialPatterns },
    { slot: 'bottom', custom: profile?.bottomMaterialPatterns },
    { slot: 'shoes', custom: profile?.shoesMaterialPatterns },
    { slot: 'skin', custom: profile?.skinMaterialPatterns },
  ];

  // Check explicit profile overrides first
  for (const { slot, custom } of orderedSlots) {
    if (!custom) continue;
    if (custom.some((pat) => name.includes(pat.toLowerCase()))) {
      return slot;
    }
  }

  // Fall back to generic naming conventions (Quaternius / MakeHuman / Mixamo / custom)
  for (const { slot } of orderedSlots) {
    if (DEFAULT_SLOT_PATTERNS[slot].some((pat) => name.includes(pat))) {
      return slot;
    }
  }

  return 'other';
}

/**
 * Expands a dictionary of internal morph weights using optional profile aliases
 * so the same CharacterAppearance sliders drive different GLB naming schemes.
 */
export function expandMorphTargetWeights(
  morphTargets: Record<string, number>,
  profile?: AvatarGlbProfile,
): Record<string, number> {
  if (!profile?.morphAliases) return morphTargets;
  const expanded: Record<string, number> = { ...morphTargets };
  for (const [internalKey, aliases] of Object.entries(profile.morphAliases)) {
    const value = morphTargets[internalKey];
    if (value === undefined) continue;
    for (const alias of aliases) {
      if (expanded[alias] === undefined) {
        expanded[alias] = value;
      }
    }
  }
  return expanded;
}
