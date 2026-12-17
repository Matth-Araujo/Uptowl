import * as THREE from 'three';

const DROP_COUNT = 850;
const VOLUME_WIDTH = 44;
const VOLUME_HEIGHT = 24;
const DROP_LENGTH = 0.65;
const FALL_SPEED = 24;

/**
 * Single draw-call stylized rain effect centered dynamically around the player.
 */
export class RainEffect {
  public readonly object: THREE.LineSegments;
  private readonly positions: Float32Array;
  private readonly offsets: Float32Array;

  constructor() {
    this.positions = new Float32Array(DROP_COUNT * 2 * 3);
    this.offsets = new Float32Array(DROP_COUNT * 3);

    for (let i = 0; i < DROP_COUNT; i++) {
      this.offsets[i * 3] = (Math.random() - 0.5) * VOLUME_WIDTH;
      this.offsets[i * 3 + 1] = Math.random() * VOLUME_HEIGHT;
      this.offsets[i * 3 + 2] = (Math.random() - 0.5) * VOLUME_WIDTH;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));

    const material = new THREE.LineBasicMaterial({
      color: '#cbd5e1',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });

    this.object = new THREE.LineSegments(geometry, material);
    this.object.frustumCulled = false;
    this.object.visible = false;
  }

  update(dt: number, centerX: number, centerZ: number, intensity: number): void {
    const active = intensity > 0.05;
    this.object.visible = active;
    if (!active) return;

    const attr = this.object.geometry.getAttribute('position') as THREE.BufferAttribute;

    for (let i = 0; i < DROP_COUNT; i++) {
      const ox = this.offsets[i * 3] ?? 0;
      let oy = (this.offsets[i * 3 + 1] ?? 0) - FALL_SPEED * dt;
      const oz = this.offsets[i * 3 + 2] ?? 0;

      if (oy < 0) {
        oy += VOLUME_HEIGHT;
      }
      this.offsets[i * 3 + 1] = oy;

      const wx = centerX + ox;
      const wz = centerZ + oz;

      const idx = i * 6;
      this.positions[idx] = wx;
      this.positions[idx + 1] = oy;
      this.positions[idx + 2] = wz;

      this.positions[idx + 3] = wx - 0.08;
      this.positions[idx + 4] = oy + DROP_LENGTH;
      this.positions[idx + 5] = wz;
    }

    attr.needsUpdate = true;
  }

  dispose(): void {
    this.object.geometry.dispose();
    (this.object.material as THREE.Material).dispose();
  }
}
