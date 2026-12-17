import { FURNITURE_CATALOG } from '@/data/furniture';
import { VEHICLE_MODELS } from '@/data/vehicles';

export interface AssetManifestEntry {
  id: string;
  /** Relative path under /public when a real GLB is supplied; null uses procedural fallback */
  glbUrl: string | null;
  category: 'avatar' | 'furniture' | 'vehicle' | 'city' | 'prop';
  source: 'procedural' | 'kenney' | 'quaternius' | 'mixamo' | 'polyhaven' | 'custom';
  license: string;
  notes?: string;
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
    glbUrl: null,
    category: 'avatar',
    source: 'procedural',
    license: 'MIT (generated in-engine)',
    notes: 'Morph-target-ready female base rig. Supply a rigged .glb with matching morphTargetDictionary to swap seamlessly.',
  },
  'avatar.base_male': {
    id: 'avatar.base_male',
    glbUrl: null,
    category: 'avatar',
    source: 'procedural',
    license: 'MIT (generated in-engine)',
    notes: 'Morph-target-ready male base rig. Supply a rigged .glb with matching morphTargetDictionary to swap seamlessly.',
  },
};
