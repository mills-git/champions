import { describe, expect, it, vi } from "vitest";
import { createPointerLockMemory } from "../src/pointerLock";

function setup({ locked = true, connected = true } = {}) {
  const requestPointerLock = vi.fn(() => Promise.resolve());
  const canvas = { isConnected: connected, requestPointerLock } as unknown as Element;
  const doc = { pointerLockElement: locked ? canvas : null, exitPointerLock: vi.fn() };
  return { memory: createPointerLockMemory(doc), doc, requestPointerLock };
}

describe("pointer lock memory", () => {
  it("lets go of the mouse and takes it back once", () => {
    const { memory, doc, requestPointerLock } = setup();
    memory.release();
    expect(doc.exitPointerLock).toHaveBeenCalledOnce();
    memory.restore();
    memory.restore();
    expect(requestPointerLock).toHaveBeenCalledOnce();
  });

  it("leaves the mouse free if it was free to begin with", () => {
    const { memory, requestPointerLock } = setup({ locked: false });
    memory.release();
    memory.restore();
    expect(requestPointerLock).not.toHaveBeenCalled();
  });

  it("remembers the mouse was held through a second release", () => {
    const { memory, doc, requestPointerLock } = setup();
    memory.release();
    doc.pointerLockElement = null;
    memory.release();
    memory.restore();
    expect(requestPointerLock).toHaveBeenCalledOnce();
  });

  it("can be told not to take it back", () => {
    const { memory, requestPointerLock } = setup();
    memory.release();
    memory.forget();
    memory.restore();
    expect(requestPointerLock).not.toHaveBeenCalled();
  });

  it("ignores a canvas that has gone", () => {
    const { memory, requestPointerLock } = setup({ connected: false });
    memory.release();
    memory.restore();
    expect(requestPointerLock).not.toHaveBeenCalled();
  });

  it("shrugs off a refused request", async () => {
    const { memory, requestPointerLock } = setup();
    requestPointerLock.mockReturnValueOnce(Promise.reject(new Error("refused")));
    memory.release();
    memory.restore();
    await Promise.resolve();
    expect(requestPointerLock).toHaveBeenCalledOnce();
  });
});
