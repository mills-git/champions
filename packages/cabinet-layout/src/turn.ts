/** Radians per pixel dragged, so a swipe across a phone turns a trophy about half way round. */
const TURN_PER_PIXEL = 0.01;
/** Radians a second while an arrow key is held. */
const TURN_SPEED = 2.4;

/** The angle of a trophy being turned. Dragging or pressing right brings its front round to the right. */
export function turnTrophy(angle: number, dragPixels: number, arrows: -1 | 0 | 1, seconds: number): number {
  return angle + dragPixels * TURN_PER_PIXEL + arrows * TURN_SPEED * seconds;
}
