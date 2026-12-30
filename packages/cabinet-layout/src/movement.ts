/** Metres per second on foot, and while holding the run key. */
export const WALK_SPEED = 3.2;
export const RUN_SPEED = 4.8;

/** Upward speed at take-off and downward pull, in metres and seconds. Together they peak at about half a metre. */
export const JUMP_SPEED = 3.1;
export const GRAVITY = 9.8;

export function speedFor(running: boolean): number {
  return running ? RUN_SPEED : WALK_SPEED;
}

/** How far the player is above the floor, and how fast that is changing. Both are 0 when standing. */
export type JumpState = { height: number; velocity: number };

export const STANDING: JumpState = { height: 0, velocity: 0 };

/** Jumping only starts from the ground, so asking again in mid-air does nothing. */
export function stepJump(state: JumpState, wantsJump: boolean, seconds: number): JumpState {
  const grounded = state.height === 0 && state.velocity === 0;
  if (grounded && !wantsJump) return state;

  const velocity = (grounded ? JUMP_SPEED : state.velocity) - GRAVITY * seconds;
  const height = state.height + velocity * seconds;
  return height <= 0 ? { ...STANDING } : { height, velocity };
}
