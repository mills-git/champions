/** How far the thumb travels, in pixels, to walk at full speed. */
export const JOYSTICK_RADIUS = 56;
/** Past this the player runs. It is well clear of the walking edge, so a firm walk doesn't start a sprint. */
export const RUN_DISTANCE = JOYSTICK_RADIUS * 1.6;

export type Stick = {
  /** Each axis from -1 to 1, with right and forward positive. */
  strafe: number;
  forward: number;
  run: boolean;
  /** Where to draw the knob, in pixels from where the thumb went down. */
  knobX: number;
  knobY: number;
};

/** Reads a drag of `dx`, `dy` pixels from where the thumb went down. */
export function readStick(dx: number, dy: number): Stick {
  const distance = Math.hypot(dx, dy);
  const run = distance > RUN_DISTANCE;
  const scale = distance > JOYSTICK_RADIUS ? JOYSTICK_RADIUS / distance : 1;
  /** While running the knob sits further out, to show it. */
  const reach = run ? RUN_DISTANCE / distance : scale;
  return {
    strafe: (dx * scale) / JOYSTICK_RADIUS,
    /** Screen y grows downwards. Subtracting from 0 keeps a still thumb at 0 rather than -0. */
    forward: (0 - dy * scale) / JOYSTICK_RADIUS,
    run,
    knobX: dx * reach,
    knobY: dy * reach,
  };
}
