export type Shift = { x: number; y: number };
type Size = { width: number; height: number };
type Box = { left: number; top: number; width: number };

/** A panel this much of the screen's width is a bottom sheet, not a side panel. */
const SHEET_WIDTH = 0.8;

/**
 * How far to slide the picture, in pixels, so what was centred on screen is centred in the space
 * the close-up panel leaves free: to its left, or above it.
 */
export function viewShift(screen: Size, panel: Box): Shift {
  if (panel.width >= screen.width * SHEET_WIDTH) return { x: 0, y: (screen.height - panel.top) / 2 };
  return { x: (screen.width - panel.left) / 2, y: 0 };
}
