import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ASSET_MANIFEST } from '@/data/assetManifest';
import type { AvatarGlbProfile } from '@/simulation/avatarAnimation';

export type ProceduralFactory = () => THREE.Object3D;

export interface LoadedAssetResult {
  object: THREE.Object3D;
  animations: THREE.AnimationClip[];
  fromGlb: boolean;
  avatarProfile?: AvatarGlbProfile;
}

/**
 * Central .glb loader with promise/template caching, Meshopt/Draco/KTX2 decoders,
 * and automatic procedural fallback. Allows swapping placeholder geometry (e.g.
 * Quaternius PoC -> MakeHuman/custom .glb) without changing gameplay or scene logic.
 */
export class AssetManager {
  private readonly loader = new GLTFLoader();
  private readonly dracoLoader = new DRACOLoader();
  private readonly ktx2Loader = new KTX2Loader();
  private readonly gltfCache = new Map<string, Promise<GLTF>>();
  private readonly proceduralFactories = new Map<string, ProceduralFactory>();
  private readonly proceduralTemplates = new Map<string, THREE.Object3D>();
  private ktx2Detected = false;

  constructor() {
    // Meshopt (preferred for skinned meshes + morph targets — bundled inline, no extra wasm fetch)
    this.loader.setMeshoptDecoder(MeshoptDecoder);

    // Draco & KTX2 decoders served locally from /public/decoders/ (no CDN dependency)
    this.dracoLoader.setDecoderPath('/decoders/draco/');
    this.loader.setDRACOLoader(this.dracoLoader);

    this.ktx2Loader.setTranscoderPath('/decoders/basis/');
    this.loader.setKTX2Loader(this.ktx2Loader);
  }

  /**
   * Detects WebGL compressed texture support once a renderer is available.
   */
  configureRenderer(renderer: THREE.WebGLRenderer): void {
    if (this.ktx2Detected) return;
    this.ktx2Loader.detectSupport(renderer);
    this.ktx2Detected = true;
  }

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
          avatarProfile: manifestEntry.avatarProfile,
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

  /**
   * Loads and caches a standalone animation-clip .glb (shared across rigs).
   */
  async loadAnimations(url: string): Promise<THREE.AnimationClip[]> {
    try {
      const gltf = await this.loadGlbCached(url);
      return gltf.animations;
    } catch (err) {
      console.warn(`[AssetManager] Failed to load animation library "${url}".`, err);
      return [];
    }
  }

  /**
   * Loads and clones a standalone .glb directly by URL (e.g. modular hair/outfit attachment).
   */
  async loadGlbScene(url: string): Promise<THREE.Object3D | null> {
    try {
      const gltf = await this.loadGlbCached(url);
      return this.cloneObjectSafely(gltf.scene);
    } catch (err) {
      console.warn(`[AssetManager] Failed to load GLB "${url}".`, err);
      return null;
    }
  }

  private loadGlbCached(url: string): Promise<GLTF> {
    let promise = this.gltfCache.get(url);
    if (!promise) {
      promise = new Promise<GLTF>((resolve, reject) => {
        this.loader.load(url, resolve, undefined, (err) => {
          // Evict failed entry so a retry can succeed once the file is placed
          this.gltfCache.delete(url);
          reject(err);
        });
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
    this.dracoLoader.dispose();
    this.ktx2Loader.dispose();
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
