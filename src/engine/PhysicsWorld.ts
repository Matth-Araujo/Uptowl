import RAPIER from '@dimforge/rapier3d-compat';

let rapierInitPromise: Promise<typeof RAPIER> | null = null;

export function initRapier(): Promise<typeof RAPIER> {
  if (!rapierInitPromise) {
    rapierInitPromise = RAPIER.init().then(() => RAPIER);
  }
  return rapierInitPromise;
}

export class PhysicsWorld {
  public readonly rapier: typeof RAPIER;
  public readonly world: RAPIER.World;

  private constructor(rapier: typeof RAPIER) {
    this.rapier = rapier;
    this.world = new rapier.World({ x: 0, y: -9.81, z: 0 });
  }

  static async create(): Promise<PhysicsWorld> {
    const rapier = await initRapier();
    return new PhysicsWorld(rapier);
  }

  step(fixedDeltaSeconds: number): void {
    this.world.timestep = fixedDeltaSeconds;
    this.world.step();
  }

  createStaticBox(
    halfExtents: { x: number; y: number; z: number },
    position: { x: number; y: number; z: number },
  ): { body: RAPIER.RigidBody; collider: RAPIER.Collider } {
    const bodyDesc = this.rapier.RigidBodyDesc.fixed().setTranslation(
      position.x,
      position.y,
      position.z,
    );
    const body = this.world.createRigidBody(bodyDesc);
    const colliderDesc = this.rapier.ColliderDesc.cuboid(
      halfExtents.x,
      halfExtents.y,
      halfExtents.z,
    );
    const collider = this.world.createCollider(colliderDesc, body);
    return { body, collider };
  }

  createDynamicBox(
    halfExtents: { x: number; y: number; z: number },
    position: { x: number; y: number; z: number },
    restitution: number = 0.25,
  ): { body: RAPIER.RigidBody; collider: RAPIER.Collider } {
    const bodyDesc = this.rapier.RigidBodyDesc.dynamic().setTranslation(
      position.x,
      position.y,
      position.z,
    );
    const body = this.world.createRigidBody(bodyDesc);
    const colliderDesc = this.rapier.ColliderDesc.cuboid(
      halfExtents.x,
      halfExtents.y,
      halfExtents.z,
    )
      .setRestitution(restitution)
      .setFriction(0.65);
    const collider = this.world.createCollider(colliderDesc, body);
    return { body, collider };
  }

  removeBody(body: RAPIER.RigidBody): void {
    this.world.removeRigidBody(body);
  }

  getBodyCount(): number {
    return this.world.bodies.len();
  }

  dispose(): void {
    this.world.free();
  }
}
