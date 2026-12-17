import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ASSET_MANIFEST } from '@/data/assetManifest';

export type ProceduralFactory = () => THREE.Object3D;

export interface LoadedAssetResult {
  object: THREE.Object3D;
  animations: THREE.AnimationClip[];
  fromGlb: boolean;
}

/**
 * Central .glb loader with promise/template caching + procedural fallback.
 * Allows swapping placeholder geometry for Kenney/Quaternius/Mixamo .glb models
 * without changing any gameplay or scene logic.
 */
export class AssetManager {
  private readonly loader = new GLTFLoader();
  private readonly gltfCache = new Map<string, Promise<GLTF>>();
  private readonly proceduralFactories = new Map<string, ProceduralFactory>();
  private readonly proceduralTemplates = new Map<string, THREE.Object3D>();

  registerProcedural(assetId: string, factory: ProceduralFactory): void {
    this.proceduralFactories.set(assetId, factory);
  }

  async load(assetId: string): Promise<LoadedAssetResult> {
    const manifestEntry = ASSET_MANIFEST[assetId];

    if (manifestEntry?.glbUrl) {
      try {
        const gltf = await this.loadGlbCached(manifestEntry.glbUrl);
        const cloned = this.cloneObjectSafely(gltf.scene);
        return {
          object: cloned,
          animations: gltf.animations,
          fromGlb: true,
        };
      } catch (err) {
        console.warn(
          `[AssetManager] Failed to load GLB for "${assetId}" (${manifestEntry.glbUrl}), falling back to procedural.`,
          err,
        );
      }
    }

    const proceduralObj = this.instantiateProcedural(assetId);
    return {
      object: proceduralObj,
      animations: [],
      fromGlb: false,
    };
  }

  private loadGlbCached(url: string): Promise<GLTF> {
    let promise = this.gltfCache.get(url);
    if (!promise) {
      promise = new Promise<GLTF>((resolve, reject) => {
        this.loader.load(url, resolve, undefined, reject);
      });
      this.gltfCache.set(url, promise);
    }
    return promise;
  }

  private instantiateProcedural(assetId: string): THREE.Object3D {
    let template = this.proceduralTemplates.get(assetId);
    if (!template) {
      const factory = this.proceduralFactories.get(assetId);
      template = factory ? factory() : this.createMissingPlaceholder();
      this.proceduralTemplates.set(assetId, template);
    }
    return this.cloneObjectSafely(template);
  }

  private cloneObjectSafely(source: THREE.Object3D): THREE.Object3D {
    let hasSkinnedMesh = false;
    source.traverse((child) => {
      if ((child as THREE.SkinnedMesh).isSkinnedMesh) {
        hasSkinnedMesh = true;
      }
    });
    return hasSkinnedMesh ? SkeletonUtils.clone(source) : source.clone(true);
  }

  private createMissingPlaceholder(): THREE.Object3D {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: '#ec4899', roughness: 0.5 }),
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = 'MissingAssetPlaceholder';
    return mesh;
  }

  dispose(): void {
    this.proceduralTemplates.forEach((obj) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
    });
    this.proceduralTemplates.clear();
    this.gltfCache.clear();
  }
}
