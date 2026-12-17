import { FURNITURE_CATALOG } from '@/data/furniture';
import { VEHICLE_MODELS } from '@/data/vehicles';
import type { AvatarGlbProfile } from '@/simulation/avatarAnimation';

export interface AssetManifestEntry {
  id: string;
  /** Relative path under /public when a real GLB is supplied; null uses procedural fallback */
  glbUrl: string | null;
  category: 'avatar' | 'furniture' | 'vehicle' | 'city' | 'prop';
  source: 'procedural' | 'kenney' | 'quaternius' | 'makehuman' | 'mixamo' | 'polyhaven' | 'custom';
  license: string;
  notes?: string;
  /** Optional mapping profile when loading a rigged humanoid avatar .glb */
  avatarProfile?: AvatarGlbProfile;
}

const furnitureManifestEntries: Record<string, AssetManifestEntry> = Object.fromEntries(
  FURNITURE_CATALOG.map((item) => [
    item.assetId,
    {
      id: item.assetId,
      glbUrl: null,
      category: 'furniture',
      source: 'procedural',
      license: 'MIT (generated in-engine)',
      notes: `${item.name} (${item.widthCells}x${item.depthCells}). Drop a Kenney/Quaternius .glb and set glbUrl to swap without touching logic.`,
    } satisfies AssetManifestEntry,
  ]),
);

const vehicleManifestEntries: Record<string, AssetManifestEntry> = Object.fromEntries(
  VEHICLE_MODELS.map((v) => [
    v.assetId,
    {
      id: v.assetId,
      glbUrl: null,
      category: 'vehicle',
      source: 'procedural',
      license: 'MIT (generated in-engine)',
      notes: `${v.brand} ${v.name} (${v.bodyStyle}). Supply a Kenney/Quaternius .glb and set glbUrl to swap.`,
    } satisfies AssetManifestEntry,
  ]),
);

/**
 * Central asset registry.
 * Replacing a procedural placeholder with a real .glb model only requires placing
 * the file under public/assets/ and updating glbUrl + source/license here.
 */
export const ASSET_MANIFEST: Record<string, AssetManifestEntry> = {
  ...furnitureManifestEntries,
  ...vehicleManifestEntries,
  'prop.sandbox_monolith': {
    id: 'prop.sandbox_monolith',
    glbUrl: null,
    category: 'prop',
    source: 'procedural',
    license: 'MIT (generated in-engine)',
    notes: 'Phase 0 reference prop used to validate AssetManager caching and procedural fallback.',
  },
  'avatar.placeholder_actor': {
    id: 'avatar.placeholder_actor',
    glbUrl: null,
    category: 'avatar',
    source: 'procedural',
    license: 'MIT (generated in-engine)',
    notes: 'Legacy Phase 0 actor; superseded by CharacterRig in Phase 1.',
  },
  'avatar.base_female': {
    id: 'avatar.base_female',
    glbUrl: '/assets/avatars/poc_avatar.glb',
    category: 'avatar',
    source: 'quaternius',
    license: 'CC0 1.0 Universal (see public/assets/avatars/LICENSE-QUATERNIUS.txt)',
    notes:
      'Stage 2 PoC (NOT final art). Quaternius Universal Base Characters (Superhero_Female) compressed with Meshopt + 2 synthetic morph targets (weight, muscle) + shared UAL1 Idle/Walk/Run/Jump clips.',
    avatarProfile: {
      scale: 1,
      yOffset: 0.008,
      animationGlbUrl: '/assets/avatars/poc_animations.glb',
      hairGlbUrl: '/assets/avatars/poc_hair.glb',
      hairAttachMode: 'bind_pose',
      skinMaterialPatterns: ['superhero_female', 'superhero_male'],
      hairMaterialPatterns: ['mi_hair'],
      topMaterialPatterns: ['mat_outfit_top'],
      bottomMaterialPatterns: ['mat_outfit_bottom'],
      shoesMaterialPatterns: ['mat_outfit_shoes'],
      headBoneNames: ['Head', 'head'],
      spineBoneNames: ['spine_02', 'spine_03', 'spine_01'],
      clipOverrides: {
        idle: 'Idle_Loop',
        walk: 'Walk_Loop',
        run: 'Sprint_Loop',
        jump: 'Jump_Loop',
      },
      morphAliases: {
        weight: ['weight'],
        muscle: ['muscle'],
      },
    },
  },
  'avatar.base_male': {
    id: 'avatar.base_male',
    glbUrl: '/assets/avatars/poc_avatar_male.glb',
    category: 'avatar',
    source: 'quaternius',
    license: 'CC0 1.0 Universal (see public/assets/avatars/LICENSE-QUATERNIUS.txt)',
    notes:
      'Stage 4 scaled model (Quaternius Universal Base Characters Superhero_Male, NOT final art). Meshopt-compressed + 2 synthetic morph targets (weight, muscle) + shared UAL1 clips.',
    avatarProfile: {
      scale: 1,
      yOffset: 0.01,
      animationGlbUrl: '/assets/avatars/poc_animations.glb',
      hairGlbUrl: '/assets/avatars/poc_hair_male.glb',
      hairAttachMode: 'bind_pose',
      skinMaterialPatterns: ['superhero_male', 'superhero_female'],
      hairMaterialPatterns: ['mi_hair'],
      topMaterialPatterns: ['mat_outfit_top'],
      bottomMaterialPatterns: ['mat_outfit_bottom'],
      shoesMaterialPatterns: ['mat_outfit_shoes'],
      headBoneNames: ['Head', 'head'],
      spineBoneNames: ['spine_02', 'spine_03', 'spine_01'],
      clipOverrides: {
        idle: 'Idle_Loop',
        walk: 'Walk_Loop',
        run: 'Sprint_Loop',
        jump: 'Jump_Loop',
      },
      morphAliases: {
        weight: ['weight'],
        muscle: ['muscle'],
      },
    },
  },
};
