import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { PhysicsWorld } from '@/engine/PhysicsWorld';
import {
  CITY_CHUNK_SIZE,
  CITY_ROAD_WIDTH,
  generateChunkBlueprint,
  getActiveChunkCoords,
  selectLodTier,
  type ChunkCoord,
  type LodTier,
} from '@/simulation/cityWorld';

interface LoadedChunk {
  coord: ChunkCoord;
  worldX: number;
  worldZ: number;
  root: THREE.Group;
  detailGroup: THREE.Group; // Visible in LOD 0
  midPropsGroup: THREE.Group; // Visible in LOD 0 & LOD 1
  bodies: RAPIER.RigidBody[];
  lodTier: LodTier;
}

function createTiledSidewalkTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#8b95a3';
  ctx.fillRect(0, 0, size, size);

  // Subtle deterministic concrete grain
  for (let i = 0; i < 1200; i++) {
    const x = (i * 73) % size;
    const y = (i * 151 + Math.floor(i / 4)) % size;
    const shade = 124 + ((i * 29) % 28);
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Concrete paver seam lines (2x2 slabs per tile)
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  tex.anisotropy = 4;
  return tex;
}

function createTiledAsphaltTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#27303f';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = (i * 97) % size;
    const y = (i * 193 + Math.floor(i / 3)) % size;
    const shade = 30 + ((i * 37) % 24);
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 28);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Streams 120m x 120m city chunks in/out around the player with InstancedMesh
 * for buildings, trees and streetlights, plus 3-tier distance LOD and Rapier colliders.
 * Keeps city draw calls well under the 150 draw-call budget.
 */
export class CityChunkManager {
  public readonly root = new THREE.Group();

  private readonly physics: PhysicsWorld;
  private readonly loaded = new Map<string, LoadedChunk>();

  // Shared geometries & materials across all chunks to minimize GPU memory & state switches
  private readonly unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  private readonly trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.2, 8);
  private readonly canopyGeo = new THREE.DodecahedronGeometry(1.55, 1);
  private readonly poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 5.2, 8);
  private readonly bulbGeo = new THREE.SphereGeometry(0.24, 10, 8);
  private readonly roadStripGeo = new THREE.PlaneGeometry(CITY_ROAD_WIDTH, CITY_CHUNK_SIZE);
  private readonly laneDashGeo = new THREE.PlaneGeometry(0.35, 4.2);

  private readonly sidewalkTex = createTiledSidewalkTexture();
  private readonly asphaltTex = createTiledAsphaltTexture();
  private readonly groundMat = new THREE.MeshStandardMaterial({
    color: this.sidewalkTex ? '#ffffff' : '#8b95a3',
    map: this.sidewalkTex,
    roughness: 0.92,
    metalness: 0.02,
  });
  private readonly parkGroundMat = new THREE.MeshStandardMaterial({ color: '#4d7c4f', roughness: 0.94 });
  private readonly roadMat = new THREE.MeshStandardMaterial({
    color: this.asphaltTex ? '#ffffff' : '#27303f',
    map: this.asphaltTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  private readonly laneMarkMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  private readonly buildingMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.52,
    metalness: 0.22,
  });
  private readonly roofTrimMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.4,
    metalness: 0.45,
  });
  private readonly windowGlowMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 0.2,
    roughness: 0.2,
  });
  private readonly trunkMat = new THREE.MeshStandardMaterial({ color: '#78512f', roughness: 0.9 });
  private readonly canopyMat = new THREE.MeshStandardMaterial({ color: '#2f855a', roughness: 0.84 });
  private readonly poleMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.4,
    metalness: 0.7,
  });
  private readonly lampBulbMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#fbbf24',
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });
  private readonly lakeMat = new THREE.MeshStandardMaterial({
    color: '#0284c7',
    roughness: 0.14,
    metalness: 0.35,
  });

  constructor(physics: PhysicsWorld) {
    this.physics = physics;
    this.root.name = 'CityChunkManagerRoot';
  }

  /**
   * Streams chunks in/out based on player world position and updates 3-tier LOD visibility.
   */
  update(playerX: number, playerZ: number, nightLightsFactor: number): void {
    // Update shared emissive materials for city windows & streetlights at dusk/night
    this.windowGlowMat.emissiveIntensity = 0.08 + nightLightsFactor * 1.45;
    this.lampBulbMat.emissiveIntensity = 0.1 + nightLightsFactor * 2.2;

    const desiredCoords = getActiveChunkCoords(playerX, playerZ);
    const desiredKeys = new Set(desiredCoords.map((c) => c.key));

    // Unload chunks outside active radius
    for (const [key, chunk] of this.loaded.entries()) {
      if (!desiredKeys.has(key)) {
        this.unloadChunk(chunk);
        this.loaded.delete(key);
      }
    }

    // Load missing chunks
    for (const coord of desiredCoords) {
      if (!this.loaded.has(coord.key)) {
        const chunk = this.buildChunk(coord);
        this.loaded.set(coord.key, chunk);
        this.root.add(chunk.root);
      }
    }

    // Update 3-tier LOD for all loaded chunks
    for (const chunk of this.loaded.values()) {
      const dist = Math.hypot(chunk.worldX - playerX, chunk.worldZ - playerZ);
      const nextLod = selectLodTier(dist);
      if (nextLod !== chunk.lodTier) {
        chunk.lodTier = nextLod;
        chunk.detailGroup.visible = nextLod === 0;
        chunk.midPropsGroup.visible = nextLod <= 1;
      }
    }
  }

  getActiveChunkCount(): number {
    return this.loaded.size;
  }

  private buildChunk(coord: ChunkCoord): LoadedChunk {
    const bp = generateChunkBlueprint(coord.cx, coord.cz);
    const worldX = coord.cx * CITY_CHUNK_SIZE;
    const worldZ = coord.cz * CITY_CHUNK_SIZE;

    const chunkRoot = new THREE.Group();
    chunkRoot.position.set(worldX, 0, worldZ);
    chunkRoot.name = `CityChunk_${coord.key}`;

    const detailGroup = new THREE.Group();
    const midPropsGroup = new THREE.Group();
    chunkRoot.add(detailGroup, midPropsGroup);

    const bodies: RAPIER.RigidBody[] = [];

    // Ground slab (sidewalks / park grass)
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(CITY_CHUNK_SIZE, CITY_CHUNK_SIZE),
      bp.biome === 'park' ? this.parkGroundMat : this.groundMat,
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    chunkRoot.add(ground);

    // Cross-avenues running along local X=0 and Z=0
    const roadNS = new THREE.Mesh(this.roadStripGeo, this.roadMat);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.y = 0.02;
    roadNS.receiveShadow = true;
    chunkRoot.add(roadNS);

    const roadEW = new THREE.Mesh(this.roadStripGeo, this.roadMat);
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.rotation.z = Math.PI / 2;
    roadEW.position.y = 0.022;
    roadEW.receiveShadow = true;
    chunkRoot.add(roadEW);

    // Instanced road center dashes (1 draw call per chunk in LOD 0/1)
    const dashPositions: Array<{ x: number; z: number; rotZ: number }> = [];
    for (let d = -52; d <= 52; d += 12) {
      if (Math.abs(d) < 10) continue; // Keep intersection clear
      dashPositions.push({ x: 0, z: d, rotZ: 0 });
      dashPositions.push({ x: d, z: 0, rotZ: Math.PI / 2 });
    }
    const dashInst = new THREE.InstancedMesh(this.laneDashGeo, this.laneMarkMat, dashPositions.length);
    const dummy = new THREE.Object3D();
    dashPositions.forEach((p, idx) => {
      dummy.position.set(p.x, 0.04, p.z);
      dummy.rotation.set(-Math.PI / 2, 0, p.rotZ);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dashInst.setMatrixAt(idx, dummy.matrix);
    });
    dashInst.instanceMatrix.needsUpdate = true;
    midPropsGroup.add(dashInst);

    // Park lake in Central Park chunk
    if (bp.hasLake) {
      const lake = new THREE.Mesh(new THREE.CircleGeometry(14, 28), this.lakeMat);
      lake.rotation.x = -Math.PI / 2;
      lake.position.set(34, 0.04, 34);
      chunkRoot.add(lake);
    }

    // Instanced buildings (base silhouette always visible; roof trim & glowing window bands in LOD 0)
    if (bp.buildings.length > 0) {
      const bCount = bp.buildings.length;
      const bodyInst = new THREE.InstancedMesh(this.unitBoxGeo, this.buildingMat, bCount);
      bodyInst.castShadow = true;
      bodyInst.receiveShadow = true;

      const roofInst = new THREE.InstancedMesh(this.unitBoxGeo, this.roofTrimMat, bCount);
      const glowInst = new THREE.InstancedMesh(this.unitBoxGeo, this.windowGlowMat, bCount);
      const color = new THREE.Color();

      bp.buildings.forEach((b, idx) => {
        dummy.position.set(b.localX, b.height / 2, b.localZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(b.width, b.height, b.depth);
        dummy.updateMatrix();
        bodyInst.setMatrixAt(idx, dummy.matrix);
        color.set(b.color);
        bodyInst.setColorAt(idx, color);

        // LOD 0 roof architectural crown
        dummy.position.set(b.localX, b.height + 0.45, b.localZ);
        dummy.scale.set(b.width * 0.9, 0.9, b.depth * 0.9);
        dummy.updateMatrix();
        roofInst.setMatrixAt(idx, dummy.matrix);

        // LOD 0 glowing penthouse/facade accent band
        dummy.position.set(b.localX, b.height * 0.72, b.localZ);
        dummy.scale.set(b.width + 0.14, Math.min(2.2, b.height * 0.14), b.depth + 0.14);
        dummy.updateMatrix();
        glowInst.setMatrixAt(idx, dummy.matrix);
        color.set(b.accentColor ?? '#fef08a');
        glowInst.setColorAt(idx, color);

        // Rapier static collider so player & third-person camera collide with every building
        const col = this.physics.createStaticBox(
          { x: b.width / 2, y: b.height / 2, z: b.depth / 2 },
          { x: worldX + b.localX, y: b.height / 2, z: worldZ + b.localZ },
        );
        bodies.push(col.body);
      });

      bodyInst.instanceMatrix.needsUpdate = true;
      if (bodyInst.instanceColor) bodyInst.instanceColor.needsUpdate = true;
      roofInst.instanceMatrix.needsUpdate = true;
      glowInst.instanceMatrix.needsUpdate = true;
      if (glowInst.instanceColor) glowInst.instanceColor.needsUpdate = true;

      chunkRoot.add(bodyInst);
      detailGroup.add(roofInst, glowInst);
    }

    // Instanced Trees (2 draw calls total per chunk)
    if (bp.trees.length > 0) {
      const tCount = bp.trees.length;
      const trunkInst = new THREE.InstancedMesh(this.trunkGeo, this.trunkMat, tCount);
      const canopyInst = new THREE.InstancedMesh(this.canopyGeo, this.canopyMat, tCount);
      trunkInst.castShadow = true;
      canopyInst.castShadow = true;

      bp.trees.forEach((t, idx) => {
        dummy.position.set(t.localX, 1.1 * t.scale, t.localZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(t.scale, t.scale, t.scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(t.localX, 3.1 * t.scale, t.localZ);
        dummy.scale.set(t.scale, t.scale * 1.1, t.scale);
        dummy.updateMatrix();
        canopyInst.setMatrixAt(idx, dummy.matrix);
      });

      trunkInst.instanceMatrix.needsUpdate = true;
      canopyInst.instanceMatrix.needsUpdate = true;
      midPropsGroup.add(trunkInst, canopyInst);
    }

    // Instanced Streetlamps (2 draw calls total per chunk)
    if (bp.lamps.length > 0) {
      const lCount = bp.lamps.length;
      const poleInst = new THREE.InstancedMesh(this.poleGeo, this.poleMat, lCount);
      const bulbInst = new THREE.InstancedMesh(this.bulbGeo, this.lampBulbMat, lCount);

      bp.lamps.forEach((l, idx) => {
        dummy.position.set(l.localX, 2.6, l.localZ);
        dummy.rotation.set(0, l.facingAngle, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poleInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(l.localX, 5.25, l.localZ);
        dummy.updateMatrix();
        bulbInst.setMatrixAt(idx, dummy.matrix);
      });

      poleInst.instanceMatrix.needsUpdate = true;
      bulbInst.instanceMatrix.needsUpdate = true;
      midPropsGroup.add(poleInst, bulbInst);
    }

    return {
      coord,
      worldX,
      worldZ,
      root: chunkRoot,
      detailGroup,
      midPropsGroup,
      bodies,
      lodTier: 0,
    };
  }

  private unloadChunk(chunk: LoadedChunk): void {
    this.root.remove(chunk.root);
    for (const body of chunk.bodies) {
      this.physics.removeBody(body);
    }
    chunk.root.traverse((node) => {
      if ((node as THREE.InstancedMesh).isInstancedMesh) {
        (node as THREE.InstancedMesh).dispose();
      }
    });
  }

  dispose(): void {
    for (const chunk of this.loaded.values()) {
      this.unloadChunk(chunk);
    }
    this.loaded.clear();

    this.unitBoxGeo.dispose();
    this.trunkGeo.dispose();
    this.canopyGeo.dispose();
    this.poleGeo.dispose();
    this.bulbGeo.dispose();
    this.roadStripGeo.dispose();
    this.laneDashGeo.dispose();

    this.groundMat.dispose();
    this.sidewalkTex?.dispose();
    this.parkGroundMat.dispose();
    this.roadMat.dispose();
    this.asphaltTex?.dispose();
    this.laneMarkMat.dispose();
    this.buildingMat.dispose();
    this.roofTrimMat.dispose();
    this.windowGlowMat.dispose();
    this.trunkMat.dispose();
    this.canopyMat.dispose();
    this.poleMat.dispose();
    this.lampBulbMat.dispose();
    this.lakeMat.dispose();
  }
}
