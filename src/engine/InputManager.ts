export interface InputState {
  moveX: number;
  moveZ: number;
  lookX: number;
  lookY: number;
  zoomDelta: number;
  sprint: boolean;
  handbrake: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
  vehicleTogglePressed: boolean;
  rotatePressed: boolean;
  buildModePressed: boolean;
  cancelPressed: boolean;
  pausePressed: boolean;
  photoModePressed: boolean;
  debugPressed: boolean;
  /** Vertical free-camera input (-1 = Q down, +1 = E up) for Photo Mode */
  verticalMove: number;
  /** Normalized device coordinates (-1..1) of pointer over the canvas */
  pointerNdcX: number;
  pointerNdcY: number;
  /** True on the frame a clean left-click (without drag) occurred on the canvas */
  primaryClickPressed: boolean;
  /** True while the mouse cursor is locked to the canvas (GTA-style free look) */
  isPointerLocked: boolean;
  gamepadConnected: boolean;
}

const GAMEPAD_DEADZONE = 0.16;
const CLICK_DRAG_THRESHOLD_PX = 6;
const MAX_POINTER_LOCK_DELTA = 180;
const ESC_UNLOCK_GRACE_MS = 180;

function applyDeadzone(value: number, deadzone: number = GAMEPAD_DEADZONE): number {
  if (Math.abs(value) < deadzone) return 0;
  const sign = Math.sign(value);
  return sign * ((Math.abs(value) - deadzone) / (1 - deadzone));
}

/**
 * Unified Keyboard + Mouse + Gamepad API input manager.
 * Lives purely in the 60 FPS engine layer (never triggers React state).
 */
export class InputManager {
  private readonly keysDown = new Set<string>();
  private readonly keysJustPressed = new Set<string>();
  private readonly prevGamepadButtons = new Map<number, boolean>();

  private targetElement: HTMLElement | null = null;
  private activePointerButton: number | null = null;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDragged = false;

  private pendingLookX = 0;
  private pendingLookY = 0;
  private pendingZoomDelta = 0;
  private pendingPrimaryClick = false;
  private pointerNdcX = 0;
  private pointerNdcY = 0;
  private pointerLockAllowed = false;
  private pointerLocked = false;
  private programmaticUnlock = false;
  private lastPointerLockExitTime = -1000;

  private readonly state: InputState = {
    moveX: 0,
    moveZ: 0,
    lookX: 0,
    lookY: 0,
    zoomDelta: 0,
    sprint: false,
    handbrake: false,
    jumpPressed: false,
    interactPressed: false,
    vehicleTogglePressed: false,
    rotatePressed: false,
    buildModePressed: false,
    cancelPressed: false,
    pausePressed: false,
    photoModePressed: false,
    debugPressed: false,
    verticalMove: 0,
    pointerNdcX: 0,
    pointerNdcY: 0,
    primaryClickPressed: false,
    isPointerLocked: false,
    gamepadConnected: false,
  };

  attach(element: HTMLElement): void {
    this.detach();
    this.targetElement = element;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    element.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    element.addEventListener('wheel', this.handleWheel, { passive: false });
    element.addEventListener('contextmenu', this.handleContextMenu);
    if (typeof document !== 'undefined') {
      document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    }
  }

  detach(): void {
    this.exitPointerLock();
    if (typeof document !== 'undefined') {
      document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    if (this.targetElement) {
      this.targetElement.removeEventListener('pointerdown', this.handlePointerDown);
      this.targetElement.removeEventListener('wheel', this.handleWheel);
      this.targetElement.removeEventListener('contextmenu', this.handleContextMenu);
    }
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.targetElement = null;
    this.pointerLocked = false;
    this.pointerLockAllowed = false;
    this.programmaticUnlock = false;
    this.keysDown.clear();
    this.keysJustPressed.clear();
  }

  /**
   * Enables or disables GTA-style Pointer Lock on canvas click.
   * Automatically releases pointer lock when disabled (e.g. pause, modals, build mode).
   */
  setPointerLockAllowed(allowed: boolean): void {
    this.pointerLockAllowed = allowed;
    if (!allowed) {
      this.exitPointerLock();
    }
  }

  isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  exitPointerLock(): void {
    if (
      typeof document !== 'undefined' &&
      this.targetElement !== null &&
      document.pointerLockElement === this.targetElement
    ) {
      this.programmaticUnlock = true;
      try {
        document.exitPointerLock?.();
      } catch {
        this.programmaticUnlock = false;
      }
    }
  }

  poll(): Readonly<InputState> {
    let moveX = 0;
    let moveZ = 0;

    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) moveX -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) moveX += 1;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) moveZ -= 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) moveZ += 1;

    let lookX = this.pendingLookX;
    let lookY = this.pendingLookY;
    let sprint = this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight');
    let handbrake = this.keysDown.has('Space');
    let jumpPressed = this.keysJustPressed.has('Space');
    let interactPressed = this.keysJustPressed.has('KeyE');
    let vehicleTogglePressed = this.keysJustPressed.has('KeyF');
    let rotatePressed = this.keysJustPressed.has('KeyR');
    const buildModePressed = this.keysJustPressed.has('KeyB');
    const cancelPressed = this.keysJustPressed.has('KeyX') || this.keysJustPressed.has('Delete');
    const recentlyUnlockedByEsc = performance.now() - this.lastPointerLockExitTime < ESC_UNLOCK_GRACE_MS;
    let pausePressed =
      this.keysJustPressed.has('Escape') && !this.pointerLocked && !recentlyUnlockedByEsc;
    const photoModePressed = this.keysJustPressed.has('KeyP');
    const debugPressed = this.keysJustPressed.has('F3');
    const verticalMove =
      (this.keysDown.has('KeyE') ? 1 : 0) - (this.keysDown.has('KeyQ') ? 1 : 0);

    // Gamepad API polling
    let gamepadConnected = false;
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      const pads = navigator.getGamepads();
      const pad = pads.find((gp): gp is Gamepad => gp !== null && gp.connected);
      if (pad) {
        gamepadConnected = true;
        const lx = applyDeadzone(pad.axes[0] ?? 0);
        const ly = applyDeadzone(pad.axes[1] ?? 0);
        const rx = applyDeadzone(pad.axes[2] ?? 0);
        const ry = applyDeadzone(pad.axes[3] ?? 0);

        if (Math.abs(lx) > 0 || Math.abs(ly) > 0) {
          moveX = lx;
          moveZ = ly;
        }
        lookX += rx * 14;
        lookY += ry * 10;

        const aPressed = Boolean(pad.buttons[0]?.pressed);
        const bPressed = Boolean(pad.buttons[1]?.pressed);
        const xPressed = Boolean(pad.buttons[2]?.pressed);
        const yPressed = Boolean(pad.buttons[3]?.pressed);
        const startPressed = Boolean(pad.buttons[9]?.pressed);
        const lbPressed = Boolean(pad.buttons[4]?.pressed || pad.buttons[10]?.pressed);

        if (lbPressed) sprint = true;
        if (bPressed) handbrake = true;
        if (aPressed && !this.prevGamepadButtons.get(0)) jumpPressed = true;
        if (xPressed && !this.prevGamepadButtons.get(2)) interactPressed = true;
        if (yPressed && !this.prevGamepadButtons.get(3)) {
          rotatePressed = true;
          vehicleTogglePressed = true;
        }
        if (startPressed && !this.prevGamepadButtons.get(9)) pausePressed = true;

        this.prevGamepadButtons.set(0, aPressed);
        this.prevGamepadButtons.set(2, xPressed);
        this.prevGamepadButtons.set(3, yPressed);
        this.prevGamepadButtons.set(9, startPressed);
      }
    }

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    this.state.moveX = moveX;
    this.state.moveZ = moveZ;
    this.state.lookX = lookX;
    this.state.lookY = lookY;
    this.state.zoomDelta = this.pendingZoomDelta;
    this.state.sprint = sprint;
    this.state.handbrake = handbrake;
    this.state.jumpPressed = jumpPressed;
    this.state.interactPressed = interactPressed;
    this.state.vehicleTogglePressed = vehicleTogglePressed;
    this.state.rotatePressed = rotatePressed;
    this.state.buildModePressed = buildModePressed;
    this.state.cancelPressed = cancelPressed;
    this.state.pausePressed = pausePressed;
    this.state.photoModePressed = photoModePressed;
    this.state.debugPressed = debugPressed;
    this.state.verticalMove = verticalMove;
    this.state.pointerNdcX = this.pointerNdcX;
    this.state.pointerNdcY = this.pointerNdcY;
    this.state.primaryClickPressed = this.pendingPrimaryClick;
    this.state.isPointerLocked = this.pointerLocked;
    this.state.gamepadConnected = gamepadConnected;

    this.pendingLookX = 0;
    this.pendingLookY = 0;
    this.pendingZoomDelta = 0;
    this.pendingPrimaryClick = false;
    this.keysJustPressed.clear();

    return this.state;
  }

  private updatePointerNdc(clientX: number, clientY: number): void {
    if (!this.targetElement) return;
    const rect = this.targetElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerNdcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdcY = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const tag = (event.target as HTMLElement | null)?.tagName;
    if ((tag === 'INPUT' || tag === 'TEXTAREA') && event.code !== 'Escape' && event.code !== 'F3') {
      return;
    }

    if (event.code === 'Escape' && this.pointerLocked) {
      // Browser handles ESC by releasing pointer lock; do not also toggle pause on the same press
      return;
    }

    if (event.code === 'F3' || event.code === 'Space') {
      event.preventDefault();
    }

    if (!this.keysDown.has(event.code)) {
      this.keysJustPressed.add(event.code);
    }
    this.keysDown.add(event.code);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.keysDown.delete(event.code);
  };

  private readonly handleWindowBlur = (): void => {
    this.keysDown.clear();
    this.keysJustPressed.clear();
    this.activePointerButton = null;
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    this.updatePointerNdc(event.clientX, event.clientY);

    if (
      this.pointerLockAllowed &&
      !this.pointerLocked &&
      event.button === 0 &&
      event.target === this.targetElement &&
      this.targetElement &&
      typeof this.targetElement.requestPointerLock === 'function'
    ) {
      try {
        const result = this.targetElement.requestPointerLock() as unknown;
        if (result && typeof (result as Promise<void>).catch === 'function') {
          (result as Promise<void>).catch(() => {
            // Browser rejects rapid re-lock immediately after ESC; drag fallback remains active
          });
        }
      } catch {
        // Ignore SecurityError / unsupported browser
      }
      // Prevent the lock click itself from firing a primary world click on pointerup
      this.activePointerButton = event.button;
      this.pointerDownX = event.clientX;
      this.pointerDownY = event.clientY;
      this.lastPointerX = event.clientX;
      this.lastPointerY = event.clientY;
      this.pointerDragged = true;
      return;
    }

    if (event.button === 0 || event.button === 2) {
      this.activePointerButton = event.button;
      this.pointerDownX = event.clientX;
      this.pointerDownY = event.clientY;
      this.lastPointerX = event.clientX;
      this.lastPointerY = event.clientY;
      this.pointerDragged = false;
    }
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (this.pointerLocked) {
      const dx = Math.max(-MAX_POINTER_LOCK_DELTA, Math.min(MAX_POINTER_LOCK_DELTA, event.movementX));
      const dy = Math.max(-MAX_POINTER_LOCK_DELTA, Math.min(MAX_POINTER_LOCK_DELTA, event.movementY));
      this.pendingLookX += dx;
      this.pendingLookY += dy;
      return;
    }

    this.updatePointerNdc(event.clientX, event.clientY);
    if (this.activePointerButton === null) return;

    const totalDist = Math.hypot(
      event.clientX - this.pointerDownX,
      event.clientY - this.pointerDownY,
    );
    if (totalDist > CLICK_DRAG_THRESHOLD_PX) {
      this.pointerDragged = true;
    }

    const dx = event.clientX - this.lastPointerX;
    const dy = event.clientY - this.lastPointerY;
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
    this.pendingLookX += dx;
    this.pendingLookY += dy;
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    this.updatePointerNdc(event.clientX, event.clientY);
    if (this.activePointerButton === 0 && !this.pointerDragged && event.target === this.targetElement) {
      this.pendingPrimaryClick = true;
    }
    this.activePointerButton = null;
    this.pointerDragged = false;
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.pendingZoomDelta += Math.sign(event.deltaY);
  };

  private readonly handlePointerLockChange = (): void => {
    const locked =
      typeof document !== 'undefined' &&
      this.targetElement !== null &&
      document.pointerLockElement === this.targetElement;

    if (this.pointerLocked && !locked) {
      if (!this.programmaticUnlock) {
        this.lastPointerLockExitTime = performance.now();
      }
      this.programmaticUnlock = false;
      this.activePointerButton = null;
      this.pointerDragged = false;
      this.pendingLookX = 0;
      this.pendingLookY = 0;
    } else if (!this.pointerLocked && locked) {
      this.programmaticUnlock = false;
      this.pendingLookX = 0;
      this.pendingLookY = 0;
    }

    this.pointerLocked = locked;
  };

  private readonly handleContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };
}
