/**
 * The homepage's trophy line-up. Both the live 3D hero and the still image rendered for phones
 * read this, so they always show the same trophies in the same places.
 */
export const HERO_LINEUP = [
  { design: "european-cup-team", x: -0.78, scale: 0.95, phase: 0.6 },
  { design: "wimbledon-person", x: 0, scale: 1.2, phase: 0 },
  { design: "premier-league-team", x: 0.78, scale: 0.95, phase: -0.6 },
] as const;

export const HERO_CAMERA = {
  /** Vertical field of view in degrees. */
  fov: 28,
  /** Closest distance; narrow screens step further back so nothing is cut off. */
  distance: 3.4,
  height: 0.55,
  target: { x: 0, y: 0.38, z: 0 },
  /** The line-up's width plus a margin, which must always fit across the view. */
  fitWidth: 2.5,
} as const;

export const HERO_PLINTH_RADIUS = 0.32;

/** Where the pipeline writes the still image, relative to the web app's public folder. */
export const HERO_POSTER_PATH = "hero/hero-poster.webp";

/**
 * The still image is framed exactly as the live view is from its closest distance: the
 * line-up's fit width across, the same field of view up and down. Shown scaled to fit the same
 * box, it then lines up with the live trophies on any screen, so swapping one for the other
 * doesn't jump.
 */
const posterAspect =
  HERO_CAMERA.fitWidth / (2 * Math.tan((HERO_CAMERA.fov * Math.PI) / 360) * HERO_CAMERA.distance);
export const HERO_POSTER_SIZE = { width: 1200, height: Math.round(1200 / posterAspect) } as const;
