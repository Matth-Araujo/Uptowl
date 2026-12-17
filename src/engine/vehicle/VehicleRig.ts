import * as THREE from 'three';
import {
  getVehicleModel,
  VEHICLE_FINISHES,
  VEHICLE_WHEELS,
  type VehicleModelSpec,
} from '@/data/vehicles';
import { createContactShadowMesh } from '@/engine/world/ContactShadow';
import { sanitizeLicensePlate } from '@/simulation/vehicleTuning';
import type { OwnedVehicle } from '@/types/game';

/**
 * Stylized semi-realistic customizable 3D VehicleRig.
 * Supports live updates of paint color/finish, wheels, window tint, underglow neon,
 * rear spoilers, interior leather color, CanvasTexture license plate and wheel steering/spin.
 */
export class VehicleRig {
  public readonly root = new THREE.Group();
  public readonly chassisGroup = new THREE.Group();

  private readonly spoilerContainer = new THREE.Group();
  private readonly contactShadowGroup = new THREE.Group();
  private readonly contactShadowMaterials: THREE.MeshBasicMaterial[] = [];
  private readonly wheelSteerPivots: THREE.Group[] = [];
  private readonly wheelSpinMeshes: THREE.Group[] = [];

  private readonly paintMat: THREE.MeshStandardMaterial;
  private readonly trimMat: THREE.MeshStandardMaterial;
  private readonly glassMat: THREE.MeshPhysicalMaterial;
  private readonly interiorMat: THREE.MeshStandardMaterial;
  private readonly tireMat: THREE.MeshStandardMaterial;
  private readonly rimMat: THREE.MeshStandardMaterial;
  private readonly headlightMat: THREE.MeshStandardMaterial;
  private readonly taillightMat: THREE.MeshStandardMaterial;
  private readonly neonMat: THREE.MeshStandardMaterial;
  private readonly plateMat: THREE.MeshStandardMaterial;

  private readonly plateCanvas: HTMLCanvasElement | null;
  private readonly plateTexture: THREE.CanvasTexture | null;
  private neonLight: THREE.PointLight | null = null;
  private readonly neonStrips: THREE.Mesh[] = [];

  private model: VehicleModelSpec;
  private currentModelId = '';
  private currentSpoilerId: string | null = '__init__';
  private currentPlate = '';

  constructor(config: OwnedVehicle) {
    this.root.name = 'VehicleRigRoot';
    this.root.add(this.chassisGroup);
    this.root.add(this.contactShadowGroup);

    this.model = getVehicleModel(config.modelId) ?? getVehicleModel('sedan_solaria')!;

    if (typeof document !== 'undefined') {
      this.plateCanvas = document.createElement('canvas');
      this.plateCanvas.width = 256;
      this.plateCanvas.height = 96;
      this.plateTexture = new THREE.CanvasTexture(this.plateCanvas);
      this.plateTexture.colorSpace = THREE.SRGBColorSpace;
    } else {
      this.plateCanvas = null;
      this.plateTexture = null;
    }

    this.paintMat = new THREE.MeshStandardMaterial({
      color: config.primaryColor,
      roughness: 0.2,
      metalness: 0.45,
    });
    this.trimMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      roughness: 0.42,
      metalness: 0.55,
    });
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      transparent: true,
      opacity: 0.55,
      roughness: 0.08,
      metalness: 0.2,
    });
    this.interiorMat = new THREE.MeshStandardMaterial({
      color: config.interiorColor,
      roughness: 0.72,
    });
    this.tireMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.88,
    });
    this.rimMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.24,
      metalness: 0.82,
    });
    this.headlightMat = new THREE.MeshStandardMaterial({
      color: '#fefce8',
      emissive: '#fef08a',
      emissiveIntensity: 0.9,
      roughness: 0.15,
    });
    this.taillightMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#dc2626',
      emissiveIntensity: 0.8,
      roughness: 0.15,
    });
    this.neonMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 2.0,
    });
    this.plateMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: this.plateTexture,
      roughness: 0.35,
    });

    this.applyConfig(config);
  }

  getModelSpec(): VehicleModelSpec {
    return this.model;
  }

  applyConfig(config: OwnedVehicle): void {
    const nextModel = getVehicleModel(config.modelId) ?? this.model;
    if (nextModel.id !== this.currentModelId) {
      this.model = nextModel;
      this.currentModelId = nextModel.id;
      this.currentSpoilerId = '__rebuild__';
      this.rebuildChassis();
    }

    // Paint & Finish
    this.paintMat.color.set(config.primaryColor);
    const finish = VEHICLE_FINISHES.find((f) => f.id === config.finish);
    if (finish) {
      this.paintMat.roughness = finish.roughness;
      this.paintMat.metalness = finish.metalness;
    }

    // Wheel rim color
    const wheelDef = VEHICLE_WHEELS.find((w) => w.id === config.wheelId);
    if (wheelDef) {
      this.rimMat.color.set(wheelDef.rimColor);
    }

    // Window tint (0 = clear light glass, 1 = dark limo tint)
    const tint = Math.max(0, Math.min(1, config.windowTint));
    this.glassMat.opacity = 0.28 + tint * 0.64;

    // Interior color
    this.interiorMat.color.set(config.interiorColor);

    // Underglow Neon
    const hasNeon = Boolean(config.neonColor);
    for (const strip of this.neonStrips) {
      strip.visible = hasNeon;
    }
    if (this.neonLight) {
      this.neonLight.visible = hasNeon;
      if (config.neonColor) {
        this.neonMat.color.set(config.neonColor);
        this.neonMat.emissive.set(config.neonColor);
        this.neonLight.color.set(config.neonColor);
      }
    }

    // Rear spoiler
    const spoilerKey = config.spoilerId ?? 'none';
    if (spoilerKey !== this.currentSpoilerId) {
      this.currentSpoilerId = spoilerKey;
      this.rebuildSpoiler(config.spoilerId);
    }

    // License plate canvas texture
    const safePlate = sanitizeLicensePlate(config.plate);
    if (safePlate !== this.currentPlate) {
      this.currentPlate = safePlate;
      this.redrawPlateTexture(safePlate);
    }
  }

  private clearGroupGeometries(group: THREE.Group): void {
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

  private rebuildChassis(): void {
    this.clearGroupGeometries(this.chassisGroup);
    this.clearGroupGeometries(this.contactShadowGroup);
    for (const mat of this.contactShadowMaterials) {
      mat.dispose();
    }
    this.contactShadowMaterials.length = 0;
    this.wheelSteerPivots.length = 0;
    this.wheelSpinMeshes.length = 0;
    this.neonStrips.length = 0;
    this.neonLight = null;

    const { width: w, height: h, length: l, wheelRadius, wheelbaseHalf, trackHalf } =
      this.model.dimensions;
    const style = this.model.bodyStyle;

    // Lower body height varies by body style
    const lowerH = style === 'suv' ? 0.68 : style === 'supercar' ? 0.44 : 0.54;
    const bodyBaseY = wheelRadius + lowerH * 0.5 - 0.08;

    // Main sculpted lower body
    const mainBody = this.makeMesh(new THREE.BoxGeometry(w, lowerH, l), this.paintMat);
    mainBody.position.set(0, bodyBaseY, 0);
    this.chassisGroup.add(mainBody);

    // Front bumper / grille accent
    const grille = this.makeMesh(new THREE.BoxGeometry(w * 0.72, lowerH * 0.42, 0.14), this.trimMat);
    grille.position.set(0, bodyBaseY - 0.08, l / 2 + 0.02);
    this.chassisGroup.add(grille);

    // Rear diffuser + dual exhaust tips
    const diffuser = this.makeMesh(new THREE.BoxGeometry(w * 0.78, lowerH * 0.34, 0.16), this.trimMat);
    diffuser.position.set(0, bodyBaseY - 0.12, -l / 2 - 0.02);
    this.chassisGroup.add(diffuser);

    // Interior seats & dashboard (visible through windows and fully open on convertible!)
    const seatY = bodyBaseY + lowerH * 0.38;
    for (const sx of [-w * 0.22, w * 0.22]) {
      const seat = this.makeMesh(new THREE.BoxGeometry(0.46, 0.54, 0.52), this.interiorMat);
      seat.position.set(sx, seatY, -0.15);
      this.chassisGroup.add(seat);
    }
    const dash = this.makeMesh(new THREE.BoxGeometry(w * 0.76, 0.24, 0.36), this.interiorMat);
    dash.position.set(0, seatY, 0.65);
    this.chassisGroup.add(dash);

    // Cabin / greenhouse based on body style
    const cabinTopY = bodyBaseY + lowerH * 0.5;
    if (style === 'convertible') {
      // Sleek slanted windshield only, open sky roof!
      const windshield = this.makeMesh(new THREE.BoxGeometry(w * 0.84, 0.48, 0.08), this.glassMat);
      windshield.position.set(0, cabinTopY + 0.2, 0.72);
      windshield.rotation.x = -0.45;
      this.chassisGroup.add(windshield);
    } else {
      const cabinLen =
        style === 'suv'
          ? l * 0.66
          : style === 'hatch'
            ? l * 0.58
            : style === 'supercar'
              ? l * 0.44
              : l * 0.52;
      const cabinH = Math.max(0.4, h - lowerH - 0.2);
      const cabinZ = style === 'suv' || style === 'hatch' ? -0.35 : -0.18;

      const glassHouse = this.makeMesh(
        new THREE.BoxGeometry(w * 0.84, cabinH, cabinLen),
        this.glassMat,
      );
      glassHouse.position.set(0, cabinTopY + cabinH * 0.5, cabinZ);
      this.chassisGroup.add(glassHouse);

      const roofCap = this.makeMesh(
        new THREE.BoxGeometry(w * 0.82, 0.08, cabinLen * 0.88),
        this.paintMat,
      );
      roofCap.position.set(0, cabinTopY + cabinH + 0.02, cabinZ);
      this.chassisGroup.add(roofCap);
    }

    // Headlights (front = +Z) & Taillights (rear = -Z)
    for (const sx of [-w * 0.34, w * 0.34]) {
      const hl = this.makeMesh(new THREE.BoxGeometry(0.42, 0.16, 0.1), this.headlightMat);
      hl.position.set(sx, bodyBaseY + 0.06, l / 2 + 0.01);
      this.chassisGroup.add(hl);

      const tl = this.makeMesh(new THREE.BoxGeometry(0.48, 0.15, 0.1), this.taillightMat);
      tl.position.set(sx, bodyBaseY + 0.08, -l / 2 - 0.01);
      this.chassisGroup.add(tl);
    }

    // Rear License Plate
    const plate = this.makeMesh(new THREE.PlaneGeometry(0.56, 0.2), this.plateMat);
    plate.position.set(0, bodyBaseY - 0.02, -l / 2 - 0.04);
    plate.rotation.y = Math.PI;
    this.chassisGroup.add(plate);

    // Underglow Neon strips + floor light
    const sideStripGeo = new THREE.BoxGeometry(0.06, 0.04, l * 0.68);
    for (const sx of [-w * 0.44, w * 0.44]) {
      const strip = new THREE.Mesh(sideStripGeo, this.neonMat);
      strip.position.set(sx, bodyBaseY - lowerH * 0.5 - 0.02, 0);
      this.chassisGroup.add(strip);
      this.neonStrips.push(strip);
    }
    const neonLight = new THREE.PointLight('#38bdf8', 2.2, 6.5);
    neonLight.position.set(0, 0.28, 0);
    this.chassisGroup.add(neonLight);
    this.neonLight = neonLight;

    // Spoiler mount
    this.spoilerContainer.position.set(0, cabinTopY, -l / 2 + 0.24);
    this.chassisGroup.add(this.spoilerContainer);

    // 4 Articulated Wheels (FL, FR, RL, RR)
    const wheelCoords: Array<[number, number]> = [
      [-trackHalf, wheelbaseHalf], // 0: Front-Left
      [trackHalf, wheelbaseHalf], // 1: Front-Right
      [-trackHalf, -wheelbaseHalf], // 2: Rear-Left
      [trackHalf, -wheelbaseHalf], // 3: Rear-Right
    ];

    for (const [wx, wz] of wheelCoords) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, wheelRadius, wz);

      const spinGroup = new THREE.Group();
      const tire = this.makeMesh(
        new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.28, 18),
        this.tireMat,
      );
      tire.rotation.z = Math.PI / 2;
      spinGroup.add(tire);

      const rim = this.makeMesh(
        new THREE.CylinderGeometry(wheelRadius * 0.64, wheelRadius * 0.64, 0.3, 12),
        this.rimMat,
      );
      rim.rotation.z = Math.PI / 2;
      spinGroup.add(rim);

      // Spoke bar so wheel rotation is visibly clear while driving!
      const spoke = this.makeMesh(
        new THREE.BoxGeometry(0.32, wheelRadius * 1.1, 0.07),
        this.trimMat,
      );
      spinGroup.add(spoke);

      pivot.add(spinGroup);
      this.chassisGroup.add(pivot);
      this.wheelSteerPivots.push(pivot);
      this.wheelSpinMeshes.push(spinGroup);
    }

    // Soft underbody + 4 subtle wheel contact shadows (shared radial texture)
    const bodyShadow = createContactShadowMesh(w * 1.24, l * 1.16, 0.6);
    bodyShadow.position.set(0, 0.032, 0);
    this.contactShadowGroup.add(bodyShadow);
    this.contactShadowMaterials.push(bodyShadow.material as THREE.MeshBasicMaterial);

    for (const [wx, wz] of wheelCoords) {
      const wheelShadow = createContactShadowMesh(0.56, wheelRadius * 2.1, 0.44);
      wheelShadow.position.set(wx, 0.034, wz);
      this.contactShadowGroup.add(wheelShadow);
      this.contactShadowMaterials.push(wheelShadow.material as THREE.MeshBasicMaterial);
    }
  }

  private rebuildSpoiler(spoilerId: string | null): void {
    this.clearGroupGeometries(this.spoilerContainer);
    if (!spoilerId || spoilerId === 'none') return;

    const w = this.model.dimensions.width;
    if (spoilerId === 'lip_sport') {
      const lip = this.makeMesh(new THREE.BoxGeometry(w * 0.86, 0.08, 0.2), this.trimMat);
      lip.position.set(0, 0.05, 0);
      this.spoilerContainer.add(lip);
    } else if (spoilerId === 'gt_wing' || spoilerId === 'carbon_aero') {
      const wingH = spoilerId === 'carbon_aero' ? 0.36 : 0.26;
      for (const sx of [-w * 0.3, w * 0.3]) {
        const strut = this.makeMesh(new THREE.BoxGeometry(0.06, wingH, 0.16), this.trimMat);
        strut.position.set(sx, wingH / 2, 0);
        this.spoilerContainer.add(strut);
      }
      const blade = this.makeMesh(new THREE.BoxGeometry(w * 0.96, 0.06, 0.28), this.trimMat);
      blade.position.set(0, wingH, -0.04);
      blade.rotation.x = 0.12;
      this.spoilerContainer.add(blade);

      if (spoilerId === 'carbon_aero') {
        const upperBlade = this.makeMesh(new THREE.BoxGeometry(w * 0.92, 0.05, 0.2), this.paintMat);
        upperBlade.position.set(0, wingH + 0.12, -0.08);
        upperBlade.rotation.x = 0.18;
        this.spoilerContainer.add(upperBlade);
      }
    }
  }

  private redrawPlateTexture(plateText: string): void {
    if (!this.plateCanvas || !this.plateTexture) return;
    const ctx = this.plateCanvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 96);

    // Top Mercosul/Solaria blue band
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 256, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SOLARIA BAY', 128, 16);

    // Border
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 92);

    // Plate characters
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 42px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(plateText, 128, 62);

    this.plateTexture.needsUpdate = true;
  }

  private makeMesh(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /**
   * 60 FPS wheel visual update (steering on front wheels, spin on all 4, suspension height, lights).
   */
  updateVisuals(
    steerAngle: number,
    wheelSpinRad: number,
    braking: boolean,
    nightLightsFactor: number,
    wheelLocalYs?: readonly number[],
  ): void {
    for (let i = 0; i < this.wheelSteerPivots.length; i++) {
      const pivot = this.wheelSteerPivots[i]!;
      const spin = this.wheelSpinMeshes[i]!;
      if (i < 2) {
        pivot.rotation.y = steerAngle;
      }
      if (wheelLocalYs && wheelLocalYs[i] !== undefined) {
        pivot.position.y = wheelLocalYs[i]!;
      }
      spin.rotation.x = wheelSpinRad;
    }

    this.headlightMat.emissiveIntensity = 0.45 + nightLightsFactor * 2.2;
    this.taillightMat.emissiveIntensity = braking ? 2.8 : 0.45 + nightLightsFactor * 1.1;
  }

  /**
   * Aligns the vehicle contact shadow decal with the road surface when chassis elevation changes.
   */
  updateContactShadow(chassisWorldY: number, groundY: number = 0): void {
    const height = chassisWorldY - groundY;
    this.contactShadowGroup.position.y = THREE.MathUtils.clamp(-height, -0.75, 0.05);
    const fade = THREE.MathUtils.clamp(1 - Math.max(0, height - 0.35) * 0.65, 0.08, 1);
    for (let i = 0; i < this.contactShadowMaterials.length; i++) {
      const mat = this.contactShadowMaterials[i]!;
      if (!mat.map) continue;
      mat.opacity = (i === 0 ? 0.58 : 0.42) * fade;
    }
  }

  dispose(): void {
    this.clearGroupGeometries(this.spoilerContainer);
    this.clearGroupGeometries(this.chassisGroup);
    this.clearGroupGeometries(this.contactShadowGroup);
    for (const mat of this.contactShadowMaterials) {
      mat.dispose();
    }
    this.contactShadowMaterials.length = 0;
    this.paintMat.dispose();
    this.trimMat.dispose();
    this.glassMat.dispose();
    this.interiorMat.dispose();
    this.tireMat.dispose();
    this.rimMat.dispose();
    this.headlightMat.dispose();
    this.taillightMat.dispose();
    this.neonMat.dispose();
    this.plateMat.dispose();
    this.plateTexture?.dispose();
  }
}
