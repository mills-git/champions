type LockDocument = Pick<Document, "pointerLockElement" | "exitPointerLock">;

/** Lets go of the mouse for a while, then takes it back only if it was held to begin with. */
export function createPointerLockMemory(doc: LockDocument) {
  let held: Element | null = null;
  return {
    release() {
      /** A second release, with the mouse already free, must not forget it was held. */
      held = doc.pointerLockElement ?? held;
      doc.exitPointerLock?.();
    },
    /** Needs no new click, because the browser allows it after a page lets go by itself. */
    restore() {
      const element = held;
      held = null;
      if (!element?.isConnected) return;
      void Promise.resolve(element.requestPointerLock()).catch(() => {});
    },
    forget() {
      held = null;
    },
  };
}
