import { describe, expect, it } from "vitest";
import { JOYSTICK_RADIUS, readStick, RUN_DISTANCE } from "../src/joystick";

describe("readStick", () => {
  it("walks in proportion to the drag inside the radius", () => {
    const stick = readStick(JOYSTICK_RADIUS / 2, 0);
    expect(stick).toMatchObject({ strafe: 0.5, forward: 0, run: false, knobX: JOYSTICK_RADIUS / 2 });
  });

  it("treats dragging up the screen as forward", () => {
    expect(readStick(0, -JOYSTICK_RADIUS).forward).toBe(1);
    expect(readStick(0, JOYSTICK_RADIUS).forward).toBe(-1);
  });

  it("holds at full walking speed just past the edge", () => {
    const stick = readStick(0, -RUN_DISTANCE);
    expect(stick.run).toBe(false);
    expect(stick.forward).toBeCloseTo(1);
    expect(stick.knobY).toBeCloseTo(-JOYSTICK_RADIUS);
  });

  it("runs when dragged well past the edge, in any direction", () => {
    const stick = readStick(RUN_DISTANCE * 2, 0);
    expect(stick.run).toBe(true);
    expect(stick.strafe).toBeCloseTo(1);
    expect(stick.knobX).toBeCloseTo(RUN_DISTANCE);
    expect(readStick(0, -RUN_DISTANCE - 1).run).toBe(true);
    expect(readStick(0, RUN_DISTANCE + 1).run).toBe(true);
  });

  it("stands still with no drag", () => {
    expect(readStick(0, 0)).toEqual({ strafe: 0, forward: 0, run: false, knobX: 0, knobY: 0 });
  });
});
