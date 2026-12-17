import type * as THREE from 'three';
import type { AssetManager } from '@/engine/AssetManager';
import type { InputState } from '@/engine/InputManager';
import type { PhysicsWorld } from '@/engine/PhysicsWorld';
import type { GraphicsQuality } from '@/simulation/graphicsSettings';
import type { MinimapSnapshot } from '@/simulation/minimap';
import type { SceneId } from '@/types/game';

export interface SceneContext {
  physics: PhysicsWorld;
  assets: AssetManager;
}

export interface SceneController {
  readonly id: SceneId;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;

  init(ctx: SceneContext): Promise<void>;
  fixedUpdate(fixedDt: number, input: Readonly<InputState>): void;
  update(dt: number, input: Readonly<InputState>, minuteOfDay: number): void;
  onResize(width: number, height: number): void;
  dispose(): void;

  /** Optional hook fired when the user switches graphics preset (low/medium/high) */
  onGraphicsQualityChanged?(quality: GraphicsQuality): void;

  /** Optional debug/test hook for interactive actions triggered by HUD buttons */
  handleAction?(action: string, payload?: unknown): void;

  /** Optional telemetry for streamed world chunks */
  getActiveChunkCount?(): number;

  /** Optional low-frequency radar/minimap snapshot (reused object, never stored in React state) */
  getMinimapSnapshot?(): MinimapSnapshot | null;
}
