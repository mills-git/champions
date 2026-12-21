import { describe, expect, it } from "vitest";
import { JUMP_SPEED, RUN_SPEED, STANDING, speedFor, stepJump, WALK_SPEED, type JumpState } from "../src/movement";

const FRAME = 1 / 60;

/** Runs the jump to the ground and reports the highest point and how many frames it took. */
function fullJump(): { peak: number; frames: number } {
  let state: JumpState = stepJump(STANDING, true, FRAME);
  let peak = state.height;
  let frames = 1;
  while (state.height > 0 && frames < 600) {
    state = stepJump(state, false, FRAME);
    peak = Math.max(peak, state.height);
    frames++;
  }
  return { peak, frames };
}

describe("speedFor", () => {
  it("is faster when running", () => {
    expect(speedFor(false)).toBe(WALK_SPEED);
    expect(speedFor(true)).toBe(RUN_SPEED);
    expect(RUN_SPEED).toBeGreaterThan(WALK_SPEED);
  });
});

describe("stepJump", () => {
  it("stays on the ground until asked", () => {
    expect(stepJump(STANDING, false, FRAME)).toEqual(STANDING);
  });

  it("rises when asked, then lands back at exactly zero", () => {
    const first = stepJump(STANDING, true, FRAME);
    expect(first.height).toBeGreaterThan(0);
    expect(first.velocity).toBeLessThan(JUMP_SPEED);

    const { frames } = fullJump();
    expect(frames).toBeLessThan(600);

    let state = first;
    for (let i = 0; i < 600 && state.height > 0; i++) state = stepJump(state, false, FRAME);
    expect(state).toEqual(STANDING);
  });

  it("peaks at about half a metre", () => {
    const { peak } = fullJump();
    expect(peak).toBeGreaterThan(0.45);
    expect(peak).toBeLessThan(0.55);
  });

  it("does not jump again in mid-air", () => {
    const rising = stepJump(STANDING, true, FRAME);
    const again = stepJump(rising, true, FRAME);
    const without = stepJump(rising, false, FRAME);
    expect(again).toEqual(without);
  });

  it("copes with a long frame without going below the floor", () => {
    const state = stepJump(STANDING, true, 5);
    expect(state).toEqual(STANDING);
  });
});
