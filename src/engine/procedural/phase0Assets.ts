import * as THREE from 'three';
import type { AssetManager } from '@/engine/AssetManager';

/**
 * Registers Phase 0 procedural fallback meshes in AssetManager.
 * Any asset here can later be replaced by a real .glb in ASSET_MANIFEST without changing scene logic.
 */
export function registerPhase0Procedurals(assets: AssetManager): void {
  assets.registerProcedural('prop.sandbox_monolith', () => {
    const group = new THREE.Group();
    group.name = 'SandboxMonolith';

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.3, 0.35, 24),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.3 }),
    );
    base.position.y = 0.175;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65, 0),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.45,
        roughness: 0.15,
        metalness: 0.25,
      }),
    );
    crystal.position.y = 1.6;
    crystal.name = 'FloatingCrystal';
    crystal.castShadow = true;
    group.add(crystal);

    return group;
  });

  assets.registerProcedural('avatar.placeholder_actor', () => {
    const group = new THREE.Group();
    group.name = 'PlaceholderActor';

    const bodyMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.55 });
    const headMat = new THREE.MeshStandardMaterial({ color: '#e6b89c', roughness: 0.6 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 });

    const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.45, 6, 12), pantsMat);
    legs.position.y = 0.45;
    legs.castShadow = true;
    group.add(legs);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.5, 8, 14), bodyMat);
    torso.position.y = 1.1;
    torso.castShadow = true;
    group.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), headMat);
    head.position.y = 1.68;
    head.castShadow = true;
    group.add(head);

    // Visor / forward indicator so facing direction is readable
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.08, 0.1),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2, metalness: 0.5 }),
    );
    visor.position.set(0, 1.7, 0.18);
    group.add(visor);

    return group;
  });
}
