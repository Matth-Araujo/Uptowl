import * as THREE from 'three';
import type { AssetManager } from '@/engine/AssetManager';
import { createContactShadowMesh } from '@/engine/world/ContactShadow';
import { sanitizeAppearance } from '@/simulation/appearance';
import {
  classifyAvatarSlot,
  expandMorphTargetWeights,
  getCrossFadeDuration,
  resolveClipNameForState,
  resolveLocomotionState,
  type AvatarCustomizationSlot,
  type AvatarGlbProfile,
  type AvatarLocomotionState,
} from '@/simulation/avatarAnimation';
import type { CharacterAppearance } from '@/types/game';

export interface CharacterGlbDebugInfo {
  usingGlb: boolean;
  assetId: string | null;
  activeState: AvatarLocomotionState;
  mappedClips: Partial<Record<AvatarLocomotionState, string>>;
  availableClipCount: number;
  morphTargets: string[];
  hasBoneHair: boolean;
  hasBoneOutfit: boolean;
}

/**
 * Applies normalized morph weights to any Three.js hierarchy containing meshes
 * with real GLB morph targets (`morphTargetDictionary` / `morphTargetInfluences`).
 */
export function applyMorphTargetsToObject(
  root: THREE.Object3D,
  morphTargets: Record<string, number>,
): number {
  let appliedCount = 0;
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) {
      return;
    }
    for (const [key, rawWeight] of Object.entries(morphTargets)) {
      const idx = mesh.morphTargetDictionary[key];
      if (idx !== undefined) {
        mesh.morphTargetInfluences[idx] = rawWeight;
        appliedCount += 1;
      }
      // Also support split negative/positive blendshapes (e.g. jawWidth_pos / jawWidth_neg)
      const posIdx = mesh.morphTargetDictionary[`${key}_pos`];
      const negIdx = mesh.morphTargetDictionary[`${key}_neg`];
      if (posIdx !== undefined) {
        mesh.morphTargetInfluences[posIdx] = Math.max(0, rawWeight);
        appliedCount += 1;
      }
      if (negIdx !== undefined) {
        mesh.morphTargetInfluences[negIdx] = Math.max(0, -rawWeight);
        appliedCount += 1;
      }
    }
  });
  return appliedCount;
}

/**
 * Stylized semi-realistic CharacterRig shared by Player and all 20 NPCs.
 * - Ready for rigged GLB meshes with real morph targets (blend shapes).
 * - Uses an articulated procedural rig + dynamic facial CanvasTexture as placeholder
 *   so every customization slider (body, face, eyes, hair, marks, makeup, clothes)
 *   visibly updates in real time at 60 FPS.
 */
export class CharacterRig {
  public readonly root = new THREE.Group();

  // Articulated rig hierarchy (mirrors a standard humanoid skeleton)
  private readonly hips = new THREE.Group();
  private readonly torsoGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();

  // Dynamic containers rebuilt only when style IDs change
  private readonly hairContainer = new THREE.Group();
  private readonly topContainer = new THREE.Group();
  private readonly bottomContainer = new THREE.Group();
  private readonly shoesContainer = new THREE.Group();
  private readonly accessoryContainer = new THREE.Group();

  // Core sculpted meshes
  private readonly skinMat: THREE.MeshStandardMaterial;
  private readonly headSkinMat: THREE.MeshStandardMaterial;
  private readonly irisMat: THREE.MeshStandardMaterial;
  private readonly scleraMat: THREE.MeshStandardMaterial;
  private readonly pupilMat: THREE.MeshStandardMaterial;
  private readonly hairMat: THREE.MeshStandardMaterial;
  private readonly lipMat: THREE.MeshStandardMaterial;
  private readonly topMat: THREE.MeshStandardMaterial;
  private readonly topAccentMat: THREE.MeshStandardMaterial;
  private readonly bottomMat: THREE.MeshStandardMaterial;
  private readonly shoesMat: THREE.MeshStandardMaterial;
  private readonly shoesSoleMat: THREE.MeshStandardMaterial;
  private readonly accessoryMat: THREE.MeshStandardMaterial;
  private readonly lensMat: THREE.MeshPhysicalMaterial;

  private readonly faceCanvas: HTMLCanvasElement | null;
  private readonly faceTexture: THREE.CanvasTexture | null;

  // Body part references for morph scaling
  private pelvisMesh!: THREE.Mesh;
  private waistMesh!: THREE.Mesh;
  private chestMesh!: THREE.Mesh;
  private neckMesh!: THREE.Mesh;
  private headMesh!: THREE.Mesh;
  private jawMesh!: THREE.Mesh;
  private leftCheekMesh!: THREE.Mesh;
  private rightCheekMesh!: THREE.Mesh;
  private noseBridgeMesh!: THREE.Mesh;
  private noseTipMesh!: THREE.Mesh;
  private upperLipMesh!: THREE.Mesh;
  private lowerLipMesh!: THREE.Mesh;
  private leftEyeGroup!: THREE.Group;
  private rightEyeGroup!: THREE.Group;
  private leftBrowMesh!: THREE.Mesh;
  private rightBrowMesh!: THREE.Mesh;
  private leftUpperArm!: THREE.Mesh;
  private rightUpperArm!: THREE.Mesh;
  private leftForearm!: THREE.Mesh;
  private rightForearm!: THREE.Mesh;
  private leftHand!: THREE.Mesh;
  private rightHand!: THREE.Mesh;
  private leftThigh!: THREE.Mesh;
  private rightThigh!: THREE.Mesh;
  private leftCalf!: THREE.Mesh;
  private rightCalf!: THREE.Mesh;

  private readonly contactShadow: THREE.Mesh;
  private glbModel: THREE.Object3D | null = null;
  private glbAssetId: string | null = null;
  private glbProfile: AvatarGlbProfile | undefined;
  private glbMixer: THREE.AnimationMixer | null = null;
  private readonly glbActions = new Map<AvatarLocomotionState, THREE.AnimationAction>();
  private glbMappedClips: Partial<Record<AvatarLocomotionState, string>> = {};
  private glbAvailableClipCount = 0;
  private glbMorphTargetNames: string[] = [];
  private readonly glbClonedMaterials: THREE.Material[] = [];
  private readonly glbSlotMaterials: Record<
    Exclude<AvatarCustomizationSlot, 'other'>,
    THREE.MeshStandardMaterial[]
  > = {
    skin: [],
    hair: [],
    top: [],
    bottom: [],
    shoes: [],
    eye: [],
  };
  private glbHairAttachment: THREE.Object3D | null = null;
  private activeAnimState: AvatarLocomotionState = 'idle';
  private forcedAnimState: AvatarLocomotionState | null = null;
  private currentAppearance: CharacterAppearance;
  private currentHairKey = '';
  private currentTopKey = '';
  private currentBottomKey = '';
  private currentShoesKey = '';
  private currentAccessoryKey = '';
  private animClock = 0;

  constructor(initialAppearance: CharacterAppearance) {
    this.root.name = 'CharacterRigRoot';
    this.currentAppearance = sanitizeAppearance(initialAppearance);

    // Offscreen canvas for facial details (freckles, beauty mark, scars, blush, eyeliner)
    if (typeof document !== 'undefined') {
      this.faceCanvas = document.createElement('canvas');
      this.faceCanvas.width = 512;
      this.faceCanvas.height = 512;
      this.faceTexture = new THREE.CanvasTexture(this.faceCanvas);
      this.faceTexture.colorSpace = THREE.SRGBColorSpace;
    } else {
      this.faceCanvas = null;
      this.faceTexture = null;
    }

    this.skinMat = new THREE.MeshStandardMaterial({
      color: this.currentAppearance.skinTone,
      roughness: 0.58,
      metalness: 0.02,
    });
    this.headSkinMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: this.faceTexture,
      roughness: 0.54,
      metalness: 0.02,
    });
    this.irisMat = new THREE.MeshStandardMaterial({
      color: this.currentAppearance.eyeColor,
      roughness: 0.18,
      metalness: 0.1,
    });
    this.scleraMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.25,
    });
    this.pupilMat = new THREE.MeshStandardMaterial({
      color: '#09090b',
      roughness: 0.1,
    });
    this.hairMat = new THREE.MeshStandardMaterial({
      color: this.currentAppearance.hairColor,
      roughness: 0.48,
      metalness: 0.08,
    });
    this.lipMat = new THREE.MeshStandardMaterial({
      color: '#b8766d',
      roughness: 0.35,
      metalness: 0.05,
    });
    this.topMat = new THREE.MeshStandardMaterial({
      color: this.currentAppearance.outfit.topColor,
      roughness: 0.65,
    });
    this.topAccentMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.55,
    });
    this.bottomMat = new THREE.MeshStandardMaterial({
      color: this.currentAppearance.outfit.bottomColor,
      roughness: 0.72,
    });
    this.shoesMat = new THREE.MeshStandardMaterial({
      color: this.currentAppearance.outfit.shoesColor,
      roughness: 0.45,
      metalness: 0.1,
    });
    this.shoesSoleMat = new THREE.MeshStandardMaterial({
      color: '#f1f5f9',
      roughness: 0.8,
    });
    this.accessoryMat = new THREE.MeshStandardMaterial({
      color: this.currentAppearance.outfit.accessoryColor,
      roughness: 0.3,
      metalness: 0.65,
    });
    this.lensMat = new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      transparent: true,
      opacity: 0.78,
      roughness: 0.08,
      metalness: 0.25,
    });

    this.contactShadow = createContactShadowMesh(0.76, 0.68, 0.52);
    this.contactShadow.position.y = 0.032;
    this.root.add(this.contactShadow);

    this.buildProceduralRig();
    this.applyAppearance(this.currentAppearance);
  }

  /**
   * Optional hook to bind a real rigged .glb base avatar if provided in AssetManager.
   * Mesh-agnostic: configures AnimationMixer (Idle/Walk/Run/Jump crossfade), morph targets,
   * semantic material slots (skin/hair/outfit/eyes), and bone-attached hair/outfit slots.
   */
  async tryAttachGlb(assets: AssetManager, gender: CharacterAppearance['gender']): Promise<boolean> {
    const assetId = gender === 'male' ? 'avatar.base_male' : 'avatar.base_female';
    const loaded = await assets.load(assetId);
    if (!loaded.fromGlb) {
      // If switching from a GLB gender (e.g. female PoC) back to a procedural gender, restore procedural rig
      this.detachGlb();
      return false;
    }

    this.detachGlb();

    const model = loaded.object;
    const profile = loaded.avatarProfile;
    this.glbModel = model;
    this.glbAssetId = assetId;
    this.glbProfile = profile;

    if (profile?.scale && profile.scale !== 1) {
      model.scale.setScalar(profile.scale);
    }
    if (profile?.rotationY) {
      model.rotation.y = profile.rotationY;
    }
    if (profile?.yOffset) {
      model.position.y = profile.yOffset;
    }

    // Clone materials per rig instance so tinting skin/hair/clothes never leaks to other rigs
    const allStandardMats: THREE.MeshStandardMaterial[] = [];
    const morphSet = new Set<string>();
    const materialCloneCache = new Map<THREE.Material, THREE.Material>();

    const cloneMat = (orig: THREE.Material): THREE.Material => {
      const existing = materialCloneCache.get(orig);
      if (existing) return existing;
      const cloned = orig.clone();
      materialCloneCache.set(orig, cloned);
      this.glbClonedMaterials.push(cloned);
      return cloned;
    };

    model.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        mesh.frustumCulled = false;
      }

      if (mesh.morphTargetDictionary) {
        for (const key of Object.keys(mesh.morphTargetDictionary)) {
          morphSet.add(key);
        }
      }

      const rawMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = rawMats.map((m) => (m ? cloneMat(m) : m));
      mesh.material = Array.isArray(mesh.material) ? nextMats : (nextMats[0] ?? mesh.material);

      for (const mat of nextMats) {
        if (!mat || !(mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) continue;
        const std = mat as THREE.MeshStandardMaterial;
        allStandardMats.push(std);
        const slot = classifyAvatarSlot(`${mat.name} ${mesh.name}`, profile);
        if (slot !== 'other') {
          this.glbSlotMaterials[slot].push(std);
        }
      }
    });

    // If a bare base mesh (e.g. Quaternius Universal Base) has only unnamed/generic materials,
    // bind them to 'skin' so skin tone customization works immediately.
    if (this.glbSlotMaterials.skin.length === 0 && allStandardMats.length > 0) {
      this.glbSlotMaterials.skin.push(...allStandardMats);
    }

    this.glbMorphTargetNames = Array.from(morphSet);
    this.hips.visible = false;
    this.root.add(model);
    model.updateMatrixWorld(true);

    // Attach modular hair BEFORE starting AnimationMixer so bone.attach() captures exact bind pose
    await this.attachGlbHair(assets, model, profile);

    // Setup AnimationMixer with embedded clips + optional shared animation library GLB
    const clips: THREE.AnimationClip[] = [...loaded.animations];
    if (profile?.animationGlbUrl) {
      const extraClips = await assets.loadAnimations(profile.animationGlbUrl);
      clips.push(...extraClips);
    }
    this.setupGlbAnimations(model, clips, profile);

    this.applyAppearance(this.currentAppearance);
    return true;
  }

  private findBoneByCandidates(
    root: THREE.Object3D,
    candidates: readonly string[],
  ): THREE.Object3D | null {
    const normalized = candidates.map((c) => c.toLowerCase());
    let found: THREE.Object3D | null = null;
    root.traverse((node) => {
      if (found) return;
      const lower = node.name.toLowerCase();
      if (normalized.some((c) => lower === c || lower.endsWith(`:${c}`))) {
        found = node;
      }
    });
    if (found) return found;
    root.traverse((node) => {
      if (found) return;
      const lower = node.name.toLowerCase();
      if (normalized.some((c) => lower.includes(c))) {
        found = node;
      }
    });
    return found;
  }

  private setupGlbAnimations(
    model: THREE.Object3D,
    clips: THREE.AnimationClip[],
    profile?: AvatarGlbProfile,
  ): void {
    this.glbAvailableClipCount = clips.length;
    this.glbActions.clear();
    this.glbMappedClips = {};

    if (clips.length === 0) return;

    const mixer = new THREE.AnimationMixer(model);
    this.glbMixer = mixer;
    const clipNames = clips.map((c) => c.name);
    const states: AvatarLocomotionState[] = ['idle', 'walk', 'run', 'jump'];

    for (const state of states) {
      const matchedName = resolveClipNameForState(clipNames, state, profile?.clipOverrides);
      if (!matchedName) continue;
      const clip = clips.find((c) => c.name === matchedName);
      if (!clip) continue;

      const action = mixer.clipAction(clip);
      if (state === 'jump' && !/loop/i.test(clip.name)) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      this.glbActions.set(state, action);
      this.glbMappedClips[state] = clip.name;
    }

    const startAction = this.glbActions.get('idle') ?? this.glbActions.values().next().value;
    if (startAction) {
      this.activeAnimState = this.glbActions.has('idle') ? 'idle' : (Array.from(this.glbActions.keys())[0] ?? 'idle');
      startAction.reset().play();
    }
  }

  private async attachGlbHair(
    assets: AssetManager,
    model: THREE.Object3D,
    profile?: AvatarGlbProfile,
  ): Promise<void> {
    if (!profile?.hairGlbUrl) return;
    const headBone = this.findBoneByCandidates(
      model,
      profile.headBoneNames ?? ['head', 'mixamorighead', 'def-spine.006', 'bip001 head'],
    );
    if (!headBone) return;

    const hairObj = await assets.loadGlbScene(profile.hairGlbUrl);
    if (!hairObj || this.glbModel !== model) return;

    const hairMatCache = new Map<THREE.Material, THREE.Material>();
    hairObj.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const rawMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = rawMats.map((m) => {
        if (!m) return this.hairMat;
        const existing = hairMatCache.get(m);
        if (existing) return existing;
        const cloned = m.clone();
        hairMatCache.set(m, cloned);
        this.glbClonedMaterials.push(cloned);
        if ((cloned as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          this.glbSlotMaterials.hair.push(cloned as THREE.MeshStandardMaterial);
        }
        return cloned;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : (nextMats[0] ?? this.hairMat);
    });

    if (profile.hairOffset) {
      hairObj.position.set(profile.hairOffset.x, profile.hairOffset.y, profile.hairOffset.z);
    }
    if (profile.hairScale) {
      hairObj.scale.setScalar(profile.hairScale);
    }

    if (profile.hairAttachMode === 'bind_pose') {
      // Hair vertices are positioned in bind-pose model space (e.g. Quaternius Origin-at-0)
      model.add(hairObj);
      model.updateMatrixWorld(true);
      headBone.attach(hairObj);
    } else {
      headBone.add(hairObj);
    }
    this.glbHairAttachment = hairObj;
  }

  private detachGlb(): void {
    if (this.glbMixer && this.glbModel) {
      this.glbMixer.stopAllAction();
      this.glbMixer.uncacheRoot(this.glbModel);
    }
    this.glbMixer = null;
    this.glbActions.clear();
    this.glbMappedClips = {};
    this.glbAvailableClipCount = 0;
    this.glbMorphTargetNames = [];

    if (this.glbHairAttachment) {
      this.glbHairAttachment.removeFromParent();
      this.glbHairAttachment = null;
    }

    for (const mat of this.glbClonedMaterials) {
      mat.dispose();
    }
    this.glbClonedMaterials.length = 0;
    for (const key of Object.keys(this.glbSlotMaterials) as Array<keyof typeof this.glbSlotMaterials>) {
      this.glbSlotMaterials[key].length = 0;
    }

    if (this.glbModel) {
      this.root.remove(this.glbModel);
      this.glbModel = null;
    }
    this.glbAssetId = null;
    this.glbProfile = undefined;
    this.hips.visible = true;
  }

  isUsingGlb(): boolean {
    return this.glbModel !== null;
  }

  setPreviewAnimationState(state: AvatarLocomotionState | null): void {
    this.forcedAnimState = state;
  }

  getGlbDebugInfo(): CharacterGlbDebugInfo {
    return {
      usingGlb: this.glbModel !== null,
      assetId: this.glbAssetId,
      activeState: this.activeAnimState,
      mappedClips: { ...this.glbMappedClips },
      availableClipCount: this.glbAvailableClipCount,
      morphTargets: [...this.glbMorphTargetNames],
      hasBoneHair: this.glbHairAttachment !== null || this.glbSlotMaterials.hair.length > 0,
      hasBoneOutfit: this.glbSlotMaterials.top.length > 0,
    };
  }

  private buildProceduralRig(): void {
    this.hips.position.y = 0.94;
    this.root.add(this.hips);

    // Pelvis & Torso
    this.pelvisMesh = this.makeMesh(new THREE.SphereGeometry(0.155, 20, 16), this.bottomMat);
    this.pelvisMesh.scale.set(1.12, 0.82, 0.82);
    this.hips.add(this.pelvisMesh);

    this.torsoGroup.position.y = 0.06;
    this.hips.add(this.torsoGroup);

    this.waistMesh = this.makeMesh(new THREE.CylinderGeometry(0.135, 0.145, 0.22, 20), this.skinMat);
    this.waistMesh.position.y = 0.11;
    this.torsoGroup.add(this.waistMesh);

    this.chestMesh = this.makeMesh(new THREE.CylinderGeometry(0.175, 0.135, 0.3, 22), this.skinMat);
    this.chestMesh.position.y = 0.35;
    this.torsoGroup.add(this.chestMesh);

    this.torsoGroup.add(this.topContainer);
    this.hips.add(this.bottomContainer);

    // Neck & Head
    this.neckMesh = this.makeMesh(new THREE.CylinderGeometry(0.052, 0.062, 0.11, 16), this.skinMat);
    this.neckMesh.position.y = 0.54;
    this.torsoGroup.add(this.neckMesh);

    this.headGroup.position.set(0, 0.68, 0.01);
    this.torsoGroup.add(this.headGroup);

    // Sculpted head cranium (UV rotated so canvas front sits on +Z)
    this.headMesh = this.makeMesh(new THREE.SphereGeometry(0.128, 32, 24), this.headSkinMat);
    this.headMesh.scale.set(0.92, 1.08, 0.98);
    this.headMesh.rotation.y = -Math.PI / 2;
    this.headGroup.add(this.headMesh);

    // Jaw / Chin sculpt
    this.jawMesh = this.makeMesh(new THREE.SphereGeometry(0.088, 20, 16), this.skinMat);
    this.jawMesh.position.set(0, -0.058, 0.025);
    this.jawMesh.scale.set(0.95, 0.85, 0.88);
    this.headGroup.add(this.jawMesh);

    // Ears
    const earGeo = new THREE.SphereGeometry(0.026, 12, 10);
    const leftEar = this.makeMesh(earGeo, this.skinMat);
    leftEar.position.set(-0.115, -0.005, -0.005);
    leftEar.scale.set(0.45, 1.15, 0.7);
    const rightEar = this.makeMesh(earGeo, this.skinMat);
    rightEar.position.set(0.115, -0.005, -0.005);
    rightEar.scale.set(0.45, 1.15, 0.7);
    this.headGroup.add(leftEar, rightEar);

    // Cheekbones
    const cheekGeo = new THREE.SphereGeometry(0.042, 14, 12);
    this.leftCheekMesh = this.makeMesh(cheekGeo, this.skinMat);
    this.leftCheekMesh.position.set(-0.062, -0.02, 0.075);
    this.rightCheekMesh = this.makeMesh(cheekGeo, this.skinMat);
    this.rightCheekMesh.position.set(0.062, -0.02, 0.075);
    this.headGroup.add(this.leftCheekMesh, this.rightCheekMesh);

    // Nose
    this.noseBridgeMesh = this.makeMesh(new THREE.BoxGeometry(0.022, 0.044, 0.03), this.skinMat);
    this.noseBridgeMesh.position.set(0, 0.0, 0.118);
    this.noseTipMesh = this.makeMesh(new THREE.SphereGeometry(0.017, 14, 12), this.skinMat);
    this.noseTipMesh.position.set(0, -0.02, 0.13);
    this.headGroup.add(this.noseBridgeMesh, this.noseTipMesh);

    // Lips
    this.upperLipMesh = this.makeMesh(new THREE.SphereGeometry(0.022, 16, 12), this.lipMat);
    this.upperLipMesh.position.set(0, -0.052, 0.112);
    this.upperLipMesh.scale.set(1.45, 0.36, 0.55);
    this.lowerLipMesh = this.makeMesh(new THREE.SphereGeometry(0.021, 16, 12), this.lipMat);
    this.lowerLipMesh.position.set(0, -0.062, 0.11);
    this.lowerLipMesh.scale.set(1.3, 0.42, 0.58);
    this.headGroup.add(this.upperLipMesh, this.lowerLipMesh);

    // Eyes (Sclera + Iris + Pupil)
    this.leftEyeGroup = this.buildEye();
    this.leftEyeGroup.position.set(-0.042, 0.018, 0.105);
    this.rightEyeGroup = this.buildEye();
    this.rightEyeGroup.position.set(0.042, 0.018, 0.105);
    this.headGroup.add(this.leftEyeGroup, this.rightEyeGroup);

    // Eyebrows
    const browGeo = new THREE.BoxGeometry(0.046, 0.009, 0.014);
    this.leftBrowMesh = this.makeMesh(browGeo, this.hairMat);
    this.leftBrowMesh.position.set(-0.043, 0.047, 0.112);
    this.rightBrowMesh = this.makeMesh(browGeo, this.hairMat);
    this.rightBrowMesh.position.set(0.043, 0.047, 0.112);
    this.headGroup.add(this.leftBrowMesh, this.rightBrowMesh);

    this.headGroup.add(this.hairContainer);
    this.headGroup.add(this.accessoryContainer);

    // Arms
    this.leftArmPivot.position.set(-0.215, 0.45, 0);
    this.rightArmPivot.position.set(0.215, 0.45, 0);
    this.torsoGroup.add(this.leftArmPivot, this.rightArmPivot);

    const upperArmGeo = new THREE.CapsuleGeometry(0.048, 0.22, 8, 12);
    const forearmGeo = new THREE.CapsuleGeometry(0.04, 0.21, 8, 12);
    const handGeo = new THREE.SphereGeometry(0.04, 12, 10);

    this.leftUpperArm = this.makeMesh(upperArmGeo, this.skinMat);
    this.leftUpperArm.position.y = -0.14;
    this.leftForearm = this.makeMesh(forearmGeo, this.skinMat);
    this.leftForearm.position.y = -0.39;
    this.leftHand = this.makeMesh(handGeo, this.skinMat);
    this.leftHand.position.y = -0.54;
    this.leftArmPivot.add(this.leftUpperArm, this.leftForearm, this.leftHand);

    this.rightUpperArm = this.makeMesh(upperArmGeo, this.skinMat);
    this.rightUpperArm.position.y = -0.14;
    this.rightForearm = this.makeMesh(forearmGeo, this.skinMat);
    this.rightForearm.position.y = -0.39;
    this.rightHand = this.makeMesh(handGeo, this.skinMat);
    this.rightHand.position.y = -0.54;
    this.rightArmPivot.add(this.rightUpperArm, this.rightForearm, this.rightHand);

    // Legs
    this.leftLegPivot.position.set(-0.095, -0.05, 0);
    this.rightLegPivot.position.set(0.095, -0.05, 0);
    this.hips.add(this.leftLegPivot, this.rightLegPivot);

    const thighGeo = new THREE.CapsuleGeometry(0.072, 0.34, 8, 14);
    const calfGeo = new THREE.CapsuleGeometry(0.056, 0.34, 8, 14);

    this.leftThigh = this.makeMesh(thighGeo, this.bottomMat);
    this.leftThigh.position.y = -0.22;
    this.leftCalf = this.makeMesh(calfGeo, this.bottomMat);
    this.leftCalf.position.y = -0.62;
    this.leftLegPivot.add(this.leftThigh, this.leftCalf);

    this.rightThigh = this.makeMesh(thighGeo, this.bottomMat);
    this.rightThigh.position.y = -0.22;
    this.rightCalf = this.makeMesh(calfGeo, this.bottomMat);
    this.rightCalf.position.y = -0.62;
    this.rightLegPivot.add(this.rightThigh, this.rightCalf);

    this.hips.add(this.shoesContainer);
  }

  private buildEye(): THREE.Group {
    const g = new THREE.Group();
    const sclera = this.makeMesh(new THREE.SphereGeometry(0.019, 16, 12), this.scleraMat);
    sclera.scale.set(1.15, 0.85, 0.65);
    g.add(sclera);

    const iris = this.makeMesh(new THREE.SphereGeometry(0.0115, 14, 10), this.irisMat);
    iris.position.z = 0.008;
    iris.scale.set(1, 1, 0.45);
    g.add(iris);

    const pupil = this.makeMesh(new THREE.SphereGeometry(0.0058, 12, 10), this.pupilMat);
    pupil.position.z = 0.012;
    pupil.scale.set(1, 1, 0.35);
    g.add(pupil);

    // Specular highlight dot for expressive semi-realistic eyes
    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.0026, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    );
    glint.position.set(0.004, 0.004, 0.014);
    g.add(glint);

    return g;
  }

  private makeMesh(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  applyAppearance(raw: CharacterAppearance): void {
    const app = sanitizeAppearance(raw);
    this.currentAppearance = app;

    // If a real GLB avatar is attached, drive its morphTargetInfluences & cloned material slots
    if (this.glbModel) {
      const expandedMorphs = expandMorphTargetWeights(app.morphTargets, this.glbProfile);
      applyMorphTargetsToObject(this.glbModel, expandedMorphs);

      for (const mat of this.glbSlotMaterials.skin) mat.color.set(app.skinTone);
      for (const mat of this.glbSlotMaterials.hair) mat.color.set(app.hairColor);
      for (const mat of this.glbSlotMaterials.top) mat.color.set(app.outfit.topColor);
      for (const mat of this.glbSlotMaterials.bottom) mat.color.set(app.outfit.bottomColor);
      for (const mat of this.glbSlotMaterials.shoes) mat.color.set(app.outfit.shoesColor);
      for (const mat of this.glbSlotMaterials.eye) mat.color.set(app.eyeColor);

      if (this.glbHairAttachment) {
        this.glbHairAttachment.visible = app.hairStyle !== 'buzz';
      }
    }

    // Colors & materials
    this.skinMat.color.set(app.skinTone);
    this.irisMat.color.set(app.eyeColor);
    this.hairMat.color.set(app.hairColor);
    this.topMat.color.set(app.outfit.topColor);
    this.bottomMat.color.set(app.outfit.bottomColor);
    this.shoesMat.color.set(app.outfit.shoesColor);
    this.accessoryMat.color.set(app.outfit.accessoryColor);

    // Blend lip color between natural skin-derived lip tone and lipstick
    const naturalLip = new THREE.Color(app.skinTone).lerp(new THREE.Color('#a04e4b'), 0.42);
    if (app.makeup.lipstickColor && app.makeup.lipstickOpacity > 0.01) {
      naturalLip.lerp(new THREE.Color(app.makeup.lipstickColor), app.makeup.lipstickOpacity);
    }
    this.lipMat.color.copy(naturalLip);

    // Update facial texture (skin tone + freckles + beauty mark + scars + blush + eyeliner)
    this.redrawFaceTexture(app);

    // Apply body morph targets
    const m = app.morphTargets;
    const height = m.height ?? 0;
    const weight = m.weight ?? 0;
    const muscle = m.muscle ?? 0.25;
    const curves = m.curves ?? 0.35;

    const totalScaleY = 1 + height * 0.09;
    const baseWidth = 1 + weight * 0.22;
    const shoulderMult = (app.gender === 'male' ? 1.12 : 0.94) + muscle * 0.18 + weight * 0.12;
    const waistMult = (app.gender === 'female' ? 0.86 : 0.98) + weight * 0.26 - curves * 0.08;
    const hipMult = (app.gender === 'female' ? 1.06 : 0.95) + curves * 0.26 + weight * 0.2;

    this.root.scale.set(1, totalScaleY, 1);
    this.chestMesh.scale.set(shoulderMult, 1, 0.78 + muscle * 0.14 + weight * 0.18 + (app.gender === 'female' ? curves * 0.12 : 0));
    this.waistMesh.scale.set(waistMult, 1, 0.78 + weight * 0.22);
    this.pelvisMesh.scale.set(1.06 * hipMult, 0.84, 0.82 + curves * 0.22 + weight * 0.18);

    const armThickness = 0.86 + muscle * 0.35 + Math.max(0, weight) * 0.22;
    this.leftUpperArm.scale.set(armThickness, 1, armThickness);
    this.rightUpperArm.scale.set(armThickness, 1, armThickness);
    this.leftForearm.scale.set(armThickness * 0.94, 1, armThickness * 0.94);
    this.rightForearm.scale.set(armThickness * 0.94, 1, armThickness * 0.94);

    const shoulderX = 0.195 * shoulderMult + 0.025;
    this.leftArmPivot.position.x = -shoulderX;
    this.rightArmPivot.position.x = shoulderX;

    const legThickness = 0.9 + curves * 0.16 + muscle * 0.16 + weight * 0.2;
    this.leftThigh.scale.set(legThickness, 1, legThickness);
    this.rightThigh.scale.set(legThickness, 1, legThickness);
    this.leftCalf.scale.set(legThickness * 0.92, 1, legThickness * 0.92);
    this.rightCalf.scale.set(legThickness * 0.92, 1, legThickness * 0.92);
    const hipOffset = 0.092 * (0.92 + hipMult * 0.12);
    this.leftLegPivot.position.x = -hipOffset;
    this.rightLegPivot.position.x = hipOffset;

    // Apply face morph targets
    const faceWidth = m.faceWidth ?? 0;
    const jawWidth = m.jawWidth ?? 0;
    const cheekbones = m.cheekbones ?? 0.1;
    const noseLength = m.noseLength ?? 0;
    const noseWidth = m.noseWidth ?? 0;
    const mouthWidth = m.mouthWidth ?? 0;
    const lipFullness = m.lipFullness ?? 0.15;
    const browHeight = m.browHeight ?? 0;
    const browArch = m.browArch ?? 0.1;

    this.headMesh.scale.set(0.92 + faceWidth * 0.12, 1.08, 0.98);
    this.jawMesh.scale.set(0.92 + jawWidth * 0.24, 0.85, 0.88 + jawWidth * 0.08);

    const cheekScale = 0.85 + cheekbones * 0.35;
    this.leftCheekMesh.scale.set(cheekScale, cheekScale * 0.85, cheekScale);
    this.rightCheekMesh.scale.set(cheekScale, cheekScale * 0.85, cheekScale);
    this.leftCheekMesh.position.z = 0.072 + cheekbones * 0.014;
    this.rightCheekMesh.position.z = 0.072 + cheekbones * 0.014;

    this.noseBridgeMesh.scale.set(1 + noseWidth * 0.38, 1 + noseLength * 0.32, 1 + noseLength * 0.18);
    this.noseTipMesh.scale.set(1 + noseWidth * 0.42, 1, 1 + noseLength * 0.25);
    this.noseTipMesh.position.y = -0.02 - noseLength * 0.008;

    this.upperLipMesh.scale.set(1.42 + mouthWidth * 0.32, 0.34 + lipFullness * 0.2, 0.55 + lipFullness * 0.18);
    this.lowerLipMesh.scale.set(1.28 + mouthWidth * 0.28, 0.4 + lipFullness * 0.22, 0.58 + lipFullness * 0.18);

    // Eye shape adjustments
    this.applyEyeShape(app.eyeShape);

    // Eyebrows
    const browY = 0.047 + browHeight * 0.012;
    const browTilt = browArch * 0.24;
    this.leftBrowMesh.position.y = browY;
    this.rightBrowMesh.position.y = browY;
    this.leftBrowMesh.rotation.z = browTilt;
    this.rightBrowMesh.rotation.z = -browTilt;

    // Rebuild modular attachments only when their style keys change
    const hairKey = `${app.hairStyle}_${app.hairLength.toFixed(2)}`;
    if (hairKey !== this.currentHairKey) {
      this.currentHairKey = hairKey;
      this.rebuildHair(app.hairStyle, app.hairLength);
    }

    const topKey = `${app.outfit.topId}_${shoulderMult.toFixed(2)}_${baseWidth.toFixed(2)}`;
    if (topKey !== this.currentTopKey) {
      this.currentTopKey = topKey;
      this.rebuildTop(app.outfit.topId, shoulderMult, waistMult);
    }

    const bottomKey = `${app.outfit.bottomId}_${hipMult.toFixed(2)}`;
    if (bottomKey !== this.currentBottomKey) {
      this.currentBottomKey = bottomKey;
      this.rebuildBottom(app.outfit.bottomId, hipMult);
    }

    if (app.outfit.shoesId !== this.currentShoesKey) {
      this.currentShoesKey = app.outfit.shoesId;
      this.rebuildShoes(app.outfit.shoesId);
    }

    const accKey = app.outfit.accessoryId ?? 'none';
    if (accKey !== this.currentAccessoryKey) {
      this.currentAccessoryKey = accKey;
      this.rebuildAccessory(app.outfit.accessoryId);
    }
  }

  private applyEyeShape(eyeShape: string): void {
    let sx = 1;
    let sy = 1;
    let tilt = 0;

    switch (eyeShape) {
      case 'round':
        sx = 1.08;
        sy = 1.2;
        break;
      case 'upturned':
        sx = 1.1;
        sy = 0.92;
        tilt = 0.18;
        break;
      case 'narrow':
        sx = 1.12;
        sy = 0.72;
        break;
      case 'hooded':
        sx = 1.05;
        sy = 0.84;
        tilt = -0.06;
        break;
      default: // almond
        sx = 1.05;
        sy = 0.96;
        tilt = 0.05;
    }

    this.leftEyeGroup.scale.set(sx, sy, 1);
    this.rightEyeGroup.scale.set(sx, sy, 1);
    this.leftEyeGroup.rotation.z = -tilt;
    this.rightEyeGroup.rotation.z = tilt;
  }

  private redrawFaceTexture(app: CharacterAppearance): void {
    if (!this.faceCanvas || !this.faceTexture) return;
    const ctx = this.faceCanvas.getContext('2d');
    if (!ctx) return;

    const w = this.faceCanvas.width;
    const h = this.faceCanvas.height;

    // Base skin tone
    ctx.fillStyle = app.skinTone;
    ctx.fillRect(0, 0, w, h);

    // Subtle soft cheek shading & nose highlight
    const centerX = w * 0.5;
    const faceY = h * 0.5;

    // Blush
    if (app.makeup.blushOpacity > 0.01) {
      const alpha = app.makeup.blushOpacity * 0.42;
      for (const offsetX of [-52, 52]) {
        const grad = ctx.createRadialGradient(
          centerX + offsetX,
          faceY + 26,
          4,
          centerX + offsetX,
          faceY + 26,
          36,
        );
        grad.addColorStop(0, `rgba(225, 92, 108, ${alpha})`);
        grad.addColorStop(1, 'rgba(225, 92, 108, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(centerX + offsetX - 40, faceY - 14, 80, 80);
      }
    }

    // Eyeliner around eye sockets
    if (app.makeup.eyelinerOpacity > 0.01) {
      ctx.strokeStyle = `rgba(15, 15, 22, ${app.makeup.eyelinerOpacity * 0.85})`;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      // Left eye
      ctx.beginPath();
      ctx.moveTo(centerX - 58, faceY - 16);
      ctx.quadraticCurveTo(centerX - 38, faceY - 28, centerX - 18, faceY - 14);
      ctx.stroke();
      // Right eye
      ctx.beginPath();
      ctx.moveTo(centerX + 18, faceY - 14);
      ctx.quadraticCurveTo(centerX + 38, faceY - 28, centerX + 58, faceY - 16);
      ctx.stroke();
    }

    // Freckles across nose bridge & cheeks (deterministic scatter)
    if (app.facialMarks.freckles > 0.01) {
      ctx.fillStyle = `rgba(110, 62, 34, ${app.facialMarks.freckles * 0.65})`;
      const dotCount = Math.round(28 + app.facialMarks.freckles * 65);
      for (let i = 0; i < dotCount; i++) {
        const angle = i * 2.39996;
        const spreadX = Math.sin(angle * 1.7) * 66;
        const spreadY = Math.cos(angle * 2.3) * 18 + 14;
        const radius = 1.2 + (i % 3) * 0.55;
        ctx.beginPath();
        ctx.arc(centerX + spreadX, faceY + spreadY, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Beauty mark (pinta charmosa)
    if (app.facialMarks.beautyMark) {
      ctx.fillStyle = 'rgba(48, 28, 18, 0.82)';
      ctx.beginPath();
      ctx.arc(centerX + 32, faceY + 42, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Scars
    if (app.facialMarks.scarId) {
      ctx.strokeStyle = 'rgba(175, 118, 108, 0.72)';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (app.facialMarks.scarId === 'brow_slash') {
        ctx.moveTo(centerX + 26, faceY - 46);
        ctx.lineTo(centerX + 42, faceY - 18);
      } else if (app.facialMarks.scarId === 'cheek_line') {
        ctx.moveTo(centerX - 66, faceY + 8);
        ctx.lineTo(centerX - 28, faceY + 34);
      } else if (app.facialMarks.scarId === 'chin_mark') {
        ctx.moveTo(centerX - 6, faceY + 64);
        ctx.lineTo(centerX + 10, faceY + 84);
      }
      ctx.stroke();
    }

    this.faceTexture.needsUpdate = true;
  }

  private clearContainer(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      if (!child) break;
      group.remove(child);
      child.traverse((node) => {
        if ((node as THREE.Mesh).isMesh) {
          (node as THREE.Mesh).geometry?.dispose();
        }
      });
    }
  }

  private rebuildHair(style: string, length: number): void {
    this.clearContainer(this.hairContainer);

    // Base scalp cap shared by most hairstyles
    const cap = this.makeMesh(
      new THREE.SphereGeometry(0.132, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.6),
      this.hairMat,
    );
    cap.position.set(0, 0.015, -0.008);
    cap.scale.set(0.96, 1.06, 1.02);
    this.hairContainer.add(cap);

    const lenScale = 0.65 + length * 0.75;

    switch (style) {
      case 'buzz': {
        cap.scale.set(0.95, 1.03, 1.0);
        break;
      }
      case 'undercut': {
        const top = this.makeMesh(new THREE.BoxGeometry(0.15, 0.085 * lenScale, 0.2), this.hairMat);
        top.position.set(0, 0.125, 0.015);
        top.rotation.x = -0.1;
        this.hairContainer.add(top);
        break;
      }
      case 'short_textured': {
        for (let i = 0; i < 6; i++) {
          const puff = this.makeMesh(new THREE.SphereGeometry(0.055, 12, 10), this.hairMat);
          const angle = (i / 6) * Math.PI * 2;
          puff.position.set(Math.cos(angle) * 0.055, 0.115 + (i % 2) * 0.015, Math.sin(angle) * 0.06);
          puff.scale.set(1.1, 0.75 * lenScale, 1.1);
          this.hairContainer.add(puff);
        }
        break;
      }
      case 'bob': {
        const curtain = this.makeMesh(
          new THREE.CylinderGeometry(0.135, 0.155, 0.22 * lenScale, 20, 1, false, Math.PI * 0.3, Math.PI * 1.4),
          this.hairMat,
        );
        curtain.position.set(0, -0.02 - (lenScale - 1) * 0.06, -0.01);
        curtain.rotation.y = Math.PI;
        this.hairContainer.add(curtain);
        break;
      }
      case 'medium_wave':
      case 'long_straight': {
        const height = (style === 'long_straight' ? 0.38 : 0.27) * lenScale;
        const backCurtain = this.makeMesh(
          new THREE.CylinderGeometry(0.132, 0.145, height, 20),
          this.hairMat,
        );
        backCurtain.position.set(0, 0.03 - height * 0.5, -0.048);
        backCurtain.scale.set(1.04, 1, 0.62);
        this.hairContainer.add(backCurtain);

        // Side framing locks
        for (const side of [-1, 1]) {
          const lock = this.makeMesh(
            new THREE.CapsuleGeometry(0.036, height * 0.72, 6, 10),
            this.hairMat,
          );
          lock.position.set(side * 0.112, 0.02 - height * 0.42, 0.025);
          this.hairContainer.add(lock);
        }
        break;
      }
      case 'curly_afro': {
        const halo = this.makeMesh(new THREE.DodecahedronGeometry(0.195 * (0.85 + length * 0.3), 1), this.hairMat);
        halo.position.set(0, 0.075, -0.02);
        this.hairContainer.add(halo);
        break;
      }
      case 'ponytail': {
        const tie = this.makeMesh(new THREE.TorusGeometry(0.032, 0.01, 8, 16), this.accessoryMat);
        tie.position.set(0, 0.06, -0.14);
        const tail = this.makeMesh(new THREE.ConeGeometry(0.062, 0.34 * lenScale, 14), this.hairMat);
        tail.position.set(0, 0.04 - 0.16 * lenScale, -0.175);
        tail.rotation.x = Math.PI + 0.18;
        this.hairContainer.add(tie, tail);
        break;
      }
      case 'top_bun': {
        const bun = this.makeMesh(new THREE.SphereGeometry(0.078 * (0.85 + length * 0.25), 16, 14), this.hairMat);
        bun.position.set(0, 0.185, -0.03);
        this.hairContainer.add(bun);
        break;
      }
      case 'braids': {
        const braidHeight = 0.36 * lenScale;
        for (const side of [-1, 1]) {
          const braid = this.makeMesh(new THREE.CapsuleGeometry(0.028, braidHeight, 6, 10), this.hairMat);
          braid.position.set(side * 0.09, -0.04 - braidHeight * 0.4, -0.06);
          braid.rotation.z = side * 0.08;
          this.hairContainer.add(braid);
        }
        break;
      }
    }
  }

  private rebuildTop(topId: string, shoulderMult: number, waistMult: number): void {
    this.clearContainer(this.topContainer);

    const torsoTop = this.makeMesh(
      new THREE.CylinderGeometry(0.182 * shoulderMult, 0.148 * waistMult, 0.36, 22),
      this.topMat,
    );
    torsoTop.position.y = 0.32;
    torsoTop.scale.set(1, 1, 0.88);
    this.topContainer.add(torsoTop);

    // Lower shirt hem (shorter for crop top)
    if (topId !== 'top_crop') {
      const lowerTop = this.makeMesh(
        new THREE.CylinderGeometry(0.148 * waistMult, 0.156 * waistMult, 0.18, 22),
        this.topMat,
      );
      lowerTop.position.y = 0.09;
      lowerTop.scale.set(1, 1, 0.88);
      this.topContainer.add(lowerTop);
    }

    // Sleeves / jacket lapels
    const hasLongSleeves = topId === 'top_jacket' || topId === 'top_blazer' || topId === 'top_hoodie';
    const hasShortSleeves = topId === 'top_casual_tee' || topId === 'top_crop';

    if (hasLongSleeves || hasShortSleeves) {
      const sleeveLen = hasLongSleeves ? 0.4 : 0.14;
      const sleeveGeo = new THREE.CylinderGeometry(0.056, 0.048, sleeveLen, 14);
      const sx = 0.195 * shoulderMult + 0.025;
      for (const side of [-1, 1]) {
        const sleeve = this.makeMesh(sleeveGeo, this.topMat);
        sleeve.position.set(side * sx, 0.45 - sleeveLen * 0.5 - 0.03, 0);
        this.topContainer.add(sleeve);
      }
    }

    if (topId === 'top_jacket' || topId === 'top_blazer') {
      const innerShirt = this.makeMesh(new THREE.BoxGeometry(0.1, 0.34, 0.04), this.topAccentMat);
      innerShirt.position.set(0, 0.3, 0.14);
      this.topContainer.add(innerShirt);
    }

    if (topId === 'top_hoodie') {
      const hood = this.makeMesh(new THREE.TorusGeometry(0.095, 0.038, 10, 18), this.topMat);
      hood.position.set(0, 0.5, -0.02);
      hood.rotation.x = Math.PI * 0.45;
      this.topContainer.add(hood);
    }
  }

  private rebuildBottom(bottomId: string, hipMult: number): void {
    this.clearContainer(this.bottomContainer);

    // Update leg material visibility depending on shorts/skirt vs full trousers
    const showSkinCalves = bottomId === 'bottom_shorts' || bottomId === 'bottom_skirt';
    this.leftThigh.material = bottomId === 'bottom_skirt' ? this.skinMat : this.bottomMat;
    this.rightThigh.material = bottomId === 'bottom_skirt' ? this.skinMat : this.bottomMat;
    this.leftCalf.material = showSkinCalves ? this.skinMat : this.bottomMat;
    this.rightCalf.material = showSkinCalves ? this.skinMat : this.bottomMat;

    if (bottomId === 'bottom_skirt') {
      const skirt = this.makeMesh(
        new THREE.CylinderGeometry(0.155 * hipMult, 0.22 * hipMult, 0.46, 24),
        this.bottomMat,
      );
      skirt.position.y = -0.22;
      skirt.scale.set(1, 1, 0.88);
      this.bottomContainer.add(skirt);
    } else if (bottomId === 'bottom_tailored' || bottomId === 'bottom_slim_jeans') {
      // Belt detail
      const belt = this.makeMesh(
        new THREE.TorusGeometry(0.148 * hipMult, 0.015, 8, 22),
        this.shoesMat,
      );
      belt.position.y = 0.04;
      belt.rotation.x = Math.PI / 2;
      belt.scale.set(1, 0.84, 1);
      this.bottomContainer.add(belt);
    }
  }

  private rebuildShoes(shoesId: string): void {
    this.clearContainer(this.shoesContainer);

    const shoeHeight = shoesId === 'shoes_boots' ? 0.16 : shoesId === 'shoes_heels' ? 0.1 : 0.08;
    const shoeY = -0.89 + shoeHeight * 0.5;

    for (const side of [-1, 1]) {
      const footGroup = new THREE.Group();
      footGroup.position.set(side * 0.095, shoeY, 0.03);

      const upper = this.makeMesh(new THREE.BoxGeometry(0.095, shoeHeight, 0.21), this.shoesMat);
      footGroup.add(upper);

      const sole = this.makeMesh(new THREE.BoxGeometry(0.1, 0.025, 0.22), this.shoesSoleMat);
      sole.position.y = -shoeHeight * 0.5;
      footGroup.add(sole);

      if (shoesId === 'shoes_heels') {
        const heel = this.makeMesh(new THREE.CylinderGeometry(0.012, 0.008, 0.06, 8), this.shoesMat);
        heel.position.set(0, -shoeHeight * 0.5 - 0.02, -0.07);
        footGroup.add(heel);
      }

      this.shoesContainer.add(footGroup);
    }
  }

  private rebuildAccessory(accessoryId: string | null): void {
    this.clearContainer(this.accessoryContainer);
    if (!accessoryId || accessoryId === 'none') return;

    if (accessoryId === 'acc_sunglasses' || accessoryId === 'acc_glasses') {
      const isSun = accessoryId === 'acc_sunglasses';
      const lensMaterial = isSun
        ? this.lensMat
        : new THREE.MeshPhysicalMaterial({
            color: '#e0f2fe',
            transparent: true,
            opacity: 0.3,
            roughness: 0.05,
          });

      for (const side of [-1, 1]) {
        const frame = this.makeMesh(new THREE.TorusGeometry(0.028, 0.004, 8, 16), this.accessoryMat);
        frame.position.set(side * 0.044, 0.018, 0.125);
        this.accessoryContainer.add(frame);

        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.026, 16), lensMaterial);
        lens.position.set(side * 0.044, 0.018, 0.126);
        this.accessoryContainer.add(lens);
      }
      const bridge = this.makeMesh(new THREE.BoxGeometry(0.032, 0.006, 0.006), this.accessoryMat);
      bridge.position.set(0, 0.022, 0.126);
      this.accessoryContainer.add(bridge);
    } else if (accessoryId === 'acc_cap') {
      const crown = this.makeMesh(
        new THREE.SphereGeometry(0.138, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
        this.accessoryMat,
      );
      crown.position.set(0, 0.045, 0);
      const brim = this.makeMesh(new THREE.BoxGeometry(0.17, 0.014, 0.14), this.accessoryMat);
      brim.position.set(0, 0.068, 0.125);
      brim.rotation.x = 0.08;
      this.accessoryContainer.add(crown, brim);
    } else if (accessoryId === 'acc_earrings') {
      for (const side of [-1, 1]) {
        const hoop = this.makeMesh(new THREE.TorusGeometry(0.018, 0.0035, 8, 16), this.accessoryMat);
        hoop.position.set(side * 0.122, -0.036, 0.0);
        hoop.rotation.y = Math.PI / 2;
        this.accessoryContainer.add(hoop);
      }
    } else if (accessoryId === 'acc_necklace') {
      const chain = this.makeMesh(new THREE.TorusGeometry(0.072, 0.007, 8, 20), this.accessoryMat);
      chain.position.set(0, -0.155, 0.01);
      chain.rotation.x = Math.PI * 0.56;
      this.accessoryContainer.add(chain);
    }
  }

  /**
   * 60 FPS animation update: drives AnimationMixer crossfade (Idle/Walk/Run/Jump)
   * when a rigged GLB is attached, or procedural breathing/walk cycle otherwise.
   * Called strictly from the Three.js scene loop, never via React.
   */
  updateAnimation(
    dt: number,
    moveSpeedNormalized: number = 0,
    isGrounded: boolean = true,
  ): void {
    this.animClock += dt;

    if (this.glbMixer) {
      const desiredState =
        this.forcedAnimState ??
        resolveLocomotionState(moveSpeedNormalized, isGrounded, this.activeAnimState);

      if (desiredState !== this.activeAnimState) {
        const nextAction = this.glbActions.get(desiredState) ?? this.glbActions.get('idle');
        const prevAction = this.glbActions.get(this.activeAnimState);
        if (nextAction && nextAction !== prevAction) {
          const fade = getCrossFadeDuration(this.activeAnimState, desiredState);
          nextAction.reset();
          nextAction.setEffectiveTimeScale(1);
          nextAction.setEffectiveWeight(1);
          nextAction.play();
          if (prevAction && fade > 0) {
            prevAction.crossFadeTo(nextAction, fade, false);
          } else {
            prevAction?.stop();
          }
        }
        this.activeAnimState = desiredState;
      }

      if (dt > 0) {
        this.glbMixer.update(dt);
      }
      return;
    }

    // Gentle idle breathing
    const breath = Math.sin(this.animClock * 2.1) * 0.008;
    this.torsoGroup.position.y = 0.06 + breath;

    if (moveSpeedNormalized > 0.05) {
      const strideRate = 6.5 + moveSpeedNormalized * 3.5;
      const swing = Math.sin(this.animClock * strideRate) * 0.55 * Math.min(1, moveSpeedNormalized);
      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.leftArmPivot.rotation.x = -swing * 0.7;
      this.rightArmPivot.rotation.x = swing * 0.7;
      this.hips.position.y = 0.94 + Math.abs(Math.cos(this.animClock * strideRate)) * 0.025;
    } else {
      // Smoothly return limbs to relaxed idle stance
      const damp = Math.min(1, dt * 10);
      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, 0, damp);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, 0, damp);
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, 0.04, damp);
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, -0.04, damp);
      this.leftArmPivot.rotation.z = 0.08 + breath * 0.6;
      this.rightArmPivot.rotation.z = -0.08 - breath * 0.6;
      this.hips.position.y = THREE.MathUtils.lerp(this.hips.position.y, 0.94, damp);
    }
  }

  /**
   * Keeps the soft contact shadow pinned to the ground beneath the avatar while jumping.
   */
  updateContactShadow(heightAboveGround: number): void {
    const h = Math.max(0, heightAboveGround);
    const scaleY = this.root.scale.y || 1;
    this.contactShadow.position.y = (-h + 0.032) / scaleY;
    const fade = Math.max(0.1, 1 - h * 0.45);
    const spread = 1 + h * 0.25;
    this.contactShadow.scale.set(0.76 * spread, 0.68 * spread, 1);
    const mat = this.contactShadow.material as THREE.MeshBasicMaterial;
    if (mat.map) {
      mat.opacity = 0.5 * fade;
    }
  }

  dispose(): void {
    // Detach GLB first so cached template geometries inside AssetManager are never disposed
    this.detachGlb();

    this.clearContainer(this.hairContainer);
    this.clearContainer(this.topContainer);
    this.clearContainer(this.bottomContainer);
    this.clearContainer(this.shoesContainer);
    this.clearContainer(this.accessoryContainer);

    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry?.dispose();
      }
    });

    this.skinMat.dispose();
    this.headSkinMat.dispose();
    this.irisMat.dispose();
    this.scleraMat.dispose();
    this.pupilMat.dispose();
    this.hairMat.dispose();
    this.lipMat.dispose();
    this.topMat.dispose();
    this.topAccentMat.dispose();
    this.bottomMat.dispose();
    this.shoesMat.dispose();
    this.shoesSoleMat.dispose();
    this.accessoryMat.dispose();
    this.lensMat.dispose();
    (this.contactShadow.material as THREE.Material).dispose();
    this.faceTexture?.dispose();
  }
}
