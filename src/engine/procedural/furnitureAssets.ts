import * as THREE from 'three';
import {
  FURNITURE_CATALOG,
  FURNITURE_MATERIALS,
  type FurnitureCatalogItem,
  type FurnitureMaterialVariant,
} from '@/data/furniture';
import type { AssetManager } from '@/engine/AssetManager';

function addPart(
  group: THREE.Group,
  geo: THREE.BufferGeometry,
  color: string,
  pos: [number, number, number],
  options?: {
    tintRole?: 'primary' | 'accent';
    roughness?: number;
    metalness?: number;
    emissive?: string;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    rot?: [number, number, number];
  },
): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: options?.roughness ?? 0.6,
    metalness: options?.metalness ?? 0.08,
    emissive: options?.emissive ? new THREE.Color(options.emissive) : new THREE.Color('#000000'),
    emissiveIntensity: options?.emissiveIntensity ?? 0,
    transparent: options?.transparent ?? false,
    opacity: options?.opacity ?? 1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  if (options?.rot) {
    mesh.rotation.set(options.rot[0], options.rot[1], options.rot[2]);
  }
  mesh.castShadow = !options?.transparent;
  mesh.receiveShadow = true;
  if (options?.tintRole) {
    mesh.userData.tintRole = options.tintRole;
  }
  group.add(mesh);
  return mesh;
}

/**
 * Applies user-selected primary color & material variant (matte/wood/gloss/metallic)
 * to any furniture Object3D (procedural or future GLB).
 */
export function applyFurnitureStyle(
  root: THREE.Object3D,
  primaryColor?: string,
  materialVariant?: string,
): void {
  const matDef = FURNITURE_MATERIALS.find((m) => m.id === (materialVariant as FurnitureMaterialVariant));
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.userData.tintRole !== 'primary') return;

    const material = mesh.material;
    if (material instanceof THREE.MeshStandardMaterial) {
      // Clone material on first style mutation so cached templates are never mutated
      if (!mesh.userData.materialCloned) {
        mesh.material = material.clone();
        mesh.userData.materialCloned = true;
      }
      const targetMat = mesh.material as THREE.MeshStandardMaterial;
      if (primaryColor) {
        targetMat.color.set(primaryColor);
      }
      if (matDef) {
        targetMat.roughness = matDef.roughness;
        targetMat.metalness = matDef.metalness;
      }
    }
  });
}

function buildFurnitureMesh(item: FurnitureCatalogItem): THREE.Object3D {
  const g = new THREE.Group();
  g.name = `Furniture_${item.id}`;
  const w = item.widthCells - 0.12;
  const d = item.depthCells - 0.12;
  const h = item.heightMeters;
  const c = item.defaultColor;

  switch (item.id) {
    case 'sofa_luxury': {
      addPart(g, new THREE.BoxGeometry(w, 0.36, d * 0.92), c, [0, 0.22, 0.02], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(w, 0.48, 0.2), c, [0, 0.62, -d * 0.36], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(0.18, 0.48, d * 0.92), c, [-w / 2 + 0.09, 0.44, 0.02], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(0.18, 0.48, d * 0.92), c, [w / 2 - 0.09, 0.44, 0.02], { tintRole: 'primary' });
      // Accent throw pillows
      addPart(g, new THREE.BoxGeometry(0.36, 0.3, 0.14), '#f8fafc', [-w * 0.3, 0.56, -d * 0.18], { rot: [0, 0.2, 0] });
      addPart(g, new THREE.BoxGeometry(0.36, 0.3, 0.14), '#38bdf8', [w * 0.3, 0.56, -d * 0.18], { rot: [0, -0.2, 0] });
      break;
    }
    case 'armchair_velvet': {
      addPart(g, new THREE.BoxGeometry(w * 0.85, 0.36, d * 0.85), c, [0, 0.24, 0], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(w * 0.85, 0.46, 0.18), c, [0, 0.6, -d * 0.32], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(0.14, 0.44, d * 0.85), c, [-w * 0.36, 0.44, 0], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(0.14, 0.44, d * 0.85), c, [w * 0.36, 0.44, 0], { tintRole: 'primary' });
      break;
    }
    case 'coffee_table': {
      addPart(g, new THREE.BoxGeometry(w * 0.92, 0.08, d * 0.84), c, [0, 0.4, 0], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(w * 0.82, 0.04, d * 0.72), '#e2e8f0', [0, 0.18, 0], { roughness: 0.3 });
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addPart(g, new THREE.CylinderGeometry(0.03, 0.03, 0.4, 10), '#1e293b', [sx * (w * 0.4), 0.2, sz * (d * 0.32)], { metalness: 0.7 });
        }
      }
      break;
    }
    case 'tv_console': {
      addPart(g, new THREE.BoxGeometry(w, 0.48, d * 0.62), c, [0, 0.24, 0], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(w * 0.82, 0.92, 0.06), '#09090b', [0, 1.04, -0.06], { roughness: 0.15 });
      addPart(g, new THREE.BoxGeometry(w * 0.78, 0.85, 0.02), '#0ea5e9', [0, 1.04, -0.02], {
        emissive: '#0284c7',
        emissiveIntensity: 0.55,
        roughness: 0.1,
      });
      break;
    }
    case 'bookshelf_modern': {
      addPart(g, new THREE.BoxGeometry(w, h, 0.08), c, [0, h / 2, -d * 0.35], { tintRole: 'primary' });
      for (let i = 0; i < 5; i++) {
        const y = 0.2 + i * 0.44;
        addPart(g, new THREE.BoxGeometry(w, 0.06, d * 0.72), c, [0, y, 0], { tintRole: 'primary' });
        if (i < 4) {
          addPart(g, new THREE.BoxGeometry(0.32, 0.28, 0.22), '#ef4444', [-w * 0.26, y + 0.17, 0]);
          addPart(g, new THREE.BoxGeometry(0.24, 0.24, 0.22), '#38bdf8', [w * 0.2, y + 0.15, 0]);
        }
      }
      break;
    }
    case 'rug_designer': {
      addPart(g, new THREE.BoxGeometry(w + 0.06, 0.03, d + 0.06), c, [0, 0.015, 0], { tintRole: 'primary', roughness: 0.92 });
      addPart(g, new THREE.BoxGeometry(w * 0.78, 0.035, d * 0.74), '#94a3b8', [0, 0.018, 0], { roughness: 0.92 });
      break;
    }
    case 'floor_lamp': {
      addPart(g, new THREE.CylinderGeometry(0.22, 0.24, 0.06, 20), '#1e293b', [0, 0.03, 0], { metalness: 0.6 });
      addPart(g, new THREE.CylinderGeometry(0.024, 0.028, 1.78, 12), c, [0, 0.92, 0], { tintRole: 'primary', metalness: 0.7 });
      addPart(g, new THREE.SphereGeometry(0.18, 16, 12), '#fef3c7', [0, 1.82, 0], {
        emissive: '#fbbf24',
        emissiveIntensity: 1.1,
        roughness: 0.2,
      });
      break;
    }
    case 'dining_table': {
      addPart(g, new THREE.BoxGeometry(w * 0.85, 0.08, d * 0.85), c, [0, 0.76, 0], { tintRole: 'primary' });
      addPart(g, new THREE.CylinderGeometry(0.12, 0.22, 0.74, 16), '#1e293b', [0, 0.37, 0]);
      // 4 minimalist chairs tucked around table
      const chairOffsets: [number, number][] = [
        [-0.65, 0],
        [0.65, 0],
        [0, -0.65],
        [0, 0.65],
      ];
      for (const [cx, cz] of chairOffsets) {
        addPart(g, new THREE.BoxGeometry(0.4, 0.44, 0.4), '#475569', [cx, 0.22, cz]);
      }
      break;
    }
    case 'bed_king': {
      addPart(g, new THREE.BoxGeometry(w, 0.36, d), '#334155', [0, 0.18, 0]);
      addPart(g, new THREE.BoxGeometry(w * 0.94, 0.26, d * 0.92), c, [0, 0.48, 0.04], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(w * 0.96, 0.22, d * 0.56), '#475569', [0, 0.52, 0.45]);
      // Headboard + pillows
      addPart(g, new THREE.BoxGeometry(w * 1.02, 1.05, 0.16), '#5c4033', [0, 0.52, -d / 2 + 0.08]);
      addPart(g, new THREE.BoxGeometry(0.68, 0.16, 0.38), '#ffffff', [-0.44, 0.68, -d * 0.32]);
      addPart(g, new THREE.BoxGeometry(0.68, 0.16, 0.38), '#ffffff', [0.44, 0.68, -d * 0.32]);
      break;
    }
    case 'wardrobe_glass': {
      addPart(g, new THREE.BoxGeometry(w, h, d * 0.78), c, [0, h / 2, 0], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(w * 0.42, h * 0.88, 0.04), '#bae6fd', [-w * 0.24, h * 0.5, d * 0.4], {
        transparent: true,
        opacity: 0.45,
        roughness: 0.1,
      });
      addPart(g, new THREE.BoxGeometry(w * 0.42, h * 0.88, 0.04), '#bae6fd', [w * 0.24, h * 0.5, d * 0.4], {
        transparent: true,
        opacity: 0.45,
        roughness: 0.1,
      });
      break;
    }
    case 'nightstand': {
      addPart(g, new THREE.BoxGeometry(w * 0.78, 0.54, d * 0.72), c, [0, 0.27, 0], { tintRole: 'primary' });
      addPart(g, new THREE.CylinderGeometry(0.11, 0.13, 0.22, 14), '#fef3c7', [0, 0.68, 0], {
        emissive: '#f59e0b',
        emissiveIntensity: 0.75,
      });
      break;
    }
    case 'desk_setup': {
      addPart(g, new THREE.BoxGeometry(w, 0.07, d * 0.78), c, [0, 0.75, 0], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(0.08, 0.74, d * 0.72), '#334155', [-w * 0.44, 0.37, 0]);
      addPart(g, new THREE.BoxGeometry(0.08, 0.74, d * 0.72), '#334155', [w * 0.44, 0.37, 0]);
      // Ultrawide monitor
      addPart(g, new THREE.BoxGeometry(0.95, 0.42, 0.04), '#09090b', [0, 1.06, -0.15]);
      addPart(g, new THREE.BoxGeometry(0.9, 0.37, 0.02), '#38bdf8', [0, 1.06, -0.12], {
        emissive: '#0284c7',
        emissiveIntensity: 0.65,
      });
      break;
    }
    case 'vanity_mirror': {
      addPart(g, new THREE.BoxGeometry(w * 0.92, 0.76, d * 0.65), c, [0, 0.38, 0], { tintRole: 'primary' });
      addPart(g, new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24), '#e0f2fe', [0, 1.24, -0.18], {
        rot: [Math.PI / 2, 0, 0],
        metalness: 0.85,
        roughness: 0.08,
      });
      break;
    }
    case 'kitchen_island': {
      addPart(g, new THREE.BoxGeometry(w, 0.88, d * 0.88), c, [0, 0.44, 0], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(w + 0.06, 0.07, d * 0.96), '#f8fafc', [0, 0.91, 0], { roughness: 0.18 });
      break;
    }
    case 'fridge_smart': {
      addPart(g, new THREE.BoxGeometry(w * 0.92, h, d * 0.88), c, [0, h / 2, 0], {
        tintRole: 'primary',
        metalness: 0.65,
        roughness: 0.25,
      });
      addPart(g, new THREE.BoxGeometry(0.03, 0.85, 0.04), '#e2e8f0', [-0.08, 1.25, d * 0.46], { metalness: 0.8 });
      addPart(g, new THREE.BoxGeometry(0.03, 0.85, 0.04), '#e2e8f0', [0.08, 1.25, d * 0.46], { metalness: 0.8 });
      addPart(g, new THREE.BoxGeometry(0.24, 0.36, 0.02), '#0ea5e9', [0.22, 1.35, d * 0.45], {
        emissive: '#0284c7',
        emissiveIntensity: 0.45,
      });
      break;
    }
    case 'stove_oven': {
      addPart(g, new THREE.BoxGeometry(w * 0.92, 0.9, d * 0.88), c, [0, 0.45, 0], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(w * 0.82, 0.04, d * 0.78), '#09090b', [0, 0.92, 0], { roughness: 0.15 });
      for (const [bx, bz] of [
        [-0.2, -0.18],
        [0.2, -0.18],
        [-0.2, 0.18],
        [0.2, 0.18],
      ] as const) {
        addPart(g, new THREE.CylinderGeometry(0.11, 0.11, 0.02, 14), '#fb923c', [bx, 0.945, bz], {
          emissive: '#ea580c',
          emissiveIntensity: 0.35,
        });
      }
      break;
    }
    case 'kitchen_counter': {
      addPart(g, new THREE.BoxGeometry(w, 0.88, d * 0.86), c, [0, 0.44, 0], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(w + 0.04, 0.06, d * 0.9), '#e2e8f0', [0, 0.91, 0], { roughness: 0.2 });
      addPart(g, new THREE.BoxGeometry(0.58, 0.05, 0.42), '#94a3b8', [0, 0.94, 0], { metalness: 0.8 });
      break;
    }
    case 'espresso_bar': {
      addPart(g, new THREE.BoxGeometry(w * 0.84, 0.85, d * 0.74), '#334155', [0, 0.425, 0]);
      addPart(g, new THREE.BoxGeometry(0.42, 0.38, 0.36), c, [0, 1.04, 0], { tintRole: 'primary', metalness: 0.6 });
      break;
    }
    case 'spa_bathtub': {
      addPart(g, new THREE.BoxGeometry(w * 0.96, 0.64, d * 0.88), c, [0, 0.32, 0], { tintRole: 'primary', roughness: 0.18 });
      addPart(g, new THREE.BoxGeometry(w * 0.82, 0.1, d * 0.72), '#38bdf8', [0, 0.61, 0], {
        transparent: true,
        opacity: 0.72,
        roughness: 0.08,
      });
      break;
    }
    case 'bath_vanity': {
      addPart(g, new THREE.BoxGeometry(w, 0.82, d * 0.72), c, [0, 0.41, 0], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(w * 0.92, 0.68, 0.04), '#e0f2fe', [0, 1.32, -d * 0.3], {
        metalness: 0.85,
        roughness: 0.08,
      });
      break;
    }
    case 'shower_glass': {
      addPart(g, new THREE.BoxGeometry(w * 0.95, 0.1, d * 0.95), '#f1f5f9', [0, 0.05, 0]);
      addPart(g, new THREE.BoxGeometry(w * 0.92, 2.15, 0.05), '#bae6fd', [0, 1.12, d * 0.45], {
        transparent: true,
        opacity: 0.34,
        roughness: 0.08,
      });
      addPart(g, new THREE.BoxGeometry(0.05, 2.15, d * 0.92), '#bae6fd', [w * 0.45, 1.12, 0], {
        transparent: true,
        opacity: 0.34,
        roughness: 0.08,
      });
      addPart(g, new THREE.CylinderGeometry(0.14, 0.14, 0.05, 16), c, [0, 2.12, 0], {
        tintRole: 'primary',
        metalness: 0.8,
      });
      break;
    }
    case 'toilet_modern': {
      addPart(g, new THREE.BoxGeometry(0.46, 0.82, 0.24), c, [0, 0.41, -0.26], { tintRole: 'primary', roughness: 0.2 });
      addPart(g, new THREE.CylinderGeometry(0.22, 0.18, 0.42, 16), c, [0, 0.21, 0.08], { tintRole: 'primary', roughness: 0.2 });
      break;
    }
    case 'sun_lounger': {
      addPart(g, new THREE.BoxGeometry(w * 0.82, 0.22, d * 0.94), '#78512f', [0, 0.22, 0]);
      addPart(g, new THREE.BoxGeometry(w * 0.76, 0.1, d * 0.65), c, [0, 0.38, 0.24], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(w * 0.76, 0.1, 0.56), c, [0, 0.54, -0.56], {
        tintRole: 'primary',
        rot: [0.55, 0, 0],
      });
      break;
    }
    case 'balcony_jacuzzi': {
      addPart(g, new THREE.BoxGeometry(w * 0.95, 0.86, d * 0.95), c, [0, 0.43, 0], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(w * 0.82, 0.1, d * 0.82), '#38bdf8', [0, 0.84, 0], {
        emissive: '#0ea5e9',
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 0.85,
        roughness: 0.08,
      });
      break;
    }
    case 'potted_palm': {
      addPart(g, new THREE.CylinderGeometry(0.26, 0.18, 0.48, 16), c, [0, 0.24, 0], { tintRole: 'primary' });
      addPart(g, new THREE.CylinderGeometry(0.05, 0.07, 0.95, 10), '#713f12', [0, 0.85, 0]);
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        addPart(
          g,
          new THREE.ConeGeometry(0.24, 0.78, 6),
          '#15803d',
          [Math.cos(angle) * 0.26, 1.48, Math.sin(angle) * 0.26],
          { rot: [Math.sin(angle) * 0.65, 0, -Math.cos(angle) * 0.65] },
        );
      }
      break;
    }
    case 'firepit_table': {
      addPart(g, new THREE.BoxGeometry(w * 0.92, 0.52, d * 0.82), c, [0, 0.26, 0], { tintRole: 'primary' });
      addPart(g, new THREE.BoxGeometry(w * 0.52, 0.12, 0.28), '#fb923c', [0, 0.55, 0], {
        emissive: '#f97316',
        emissiveIntensity: 1.5,
      });
      break;
    }
    default: {
      addPart(g, new THREE.BoxGeometry(w, h, d), c, [0, h / 2, 0], { tintRole: 'primary' });
    }
  }

  return g;
}

export function registerFurnitureProcedurals(assets: AssetManager): void {
  for (const item of FURNITURE_CATALOG) {
    assets.registerProcedural(item.assetId, () => buildFurnitureMesh(item));
  }
}
