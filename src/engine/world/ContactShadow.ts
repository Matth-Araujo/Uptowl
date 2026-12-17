import * as THREE from 'three';

let sharedShadowTexture: THREE.CanvasTexture | null | undefined;

/**
 * Lazily creates a single 128x128 radial-gradient CanvasTexture shared by all contact shadows.
 * Safe in headless Node/Vitest environments where `document` does not exist.
 */
function getSharedContactShadowTexture(): THREE.CanvasTexture | null {
  if (sharedShadowTexture !== undefined) {
    return sharedShadowTexture;
  }
  if (typeof document === 'undefined') {
    sharedShadowTexture = null;
    return null;
  }

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    sharedShadowTexture = null;
    return null;
  }

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0.0, 'rgba(6, 10, 20, 0.85)');
  grad.addColorStop(0.42, 'rgba(6, 10, 20, 0.48)');
  grad.addColorStop(0.74, 'rgba(6, 10, 20, 0.14)');
  grad.addColorStop(1.0, 'rgba(6, 10, 20, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  sharedShadowTexture = texture;
  return texture;
}

/**
 * Creates a soft ground contact-shadow decal lying flat on the XZ plane.
 * Uses a dedicated PlaneGeometry + MeshBasicMaterial so scene-wide traverse dispose
 * cannot accidentally free geometry/material owned by other rigs, while sharing the texture.
 */
export function createContactShadowMesh(
  width: number,
  depth: number,
  opacity: number = 0.5,
): THREE.Mesh {
  const texture = getSharedContactShadowTexture();
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: texture ? opacity : 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.name = 'ContactShadow';
  mesh.rotation.x = -Math.PI / 2;
  // Local Y maps to world -Z after rotating -90° around X
  mesh.scale.set(width, depth, 1);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 1;
  mesh.visible = texture !== null;
  return mesh;
}
