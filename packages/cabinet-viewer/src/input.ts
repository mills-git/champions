/** Touch controls write here and PlayerControls drains it each frame. */
export type PlayerInput = {
  /** Joystick, each axis from -1 to 1. */
  strafe: number;
  forward: number;
  /** Set while the joystick is pushed far enough to run. */
  run: boolean;
  /** Look pixels accumulated since the last frame. */
  lookX: number;
  lookY: number;
};

export function createPlayerInput(): PlayerInput {
  return { strafe: 0, forward: 0, run: false, lookX: 0, lookY: 0 };
}
