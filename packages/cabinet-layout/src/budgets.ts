export type Tier = "low" | "mid" | "desktop";

export type TierBudget = {
  fps: number;
  triangles: number;
  drawCalls: number;
  textureMemoryMb: number;
  dpr: number;
};

export const TIER_BUDGETS: Record<Tier, TierBudget> = {
  low: { fps: 30, triangles: 100_000, drawCalls: 80, textureMemoryMb: 96, dpr: 1.25 },
  mid: { fps: 30, triangles: 250_000, drawCalls: 120, textureMemoryMb: 192, dpr: 1.5 },
  desktop: { fps: 60, triangles: 1_000_000, drawCalls: 300, textureMemoryMb: 512, dpr: 2 },
};

/** Copies of one trophy on show, hero included. Beyond this the plaque carries the count. */
export const SHOWN_PER_EXHIBIT: Record<Tier, number> = { low: 5, mid: 10, desktop: 15 };

/** The asset gates allow at most three materials, so a model draws in at most three parts. */
export const MAX_PARTS = 3;

/**
 * The most a pipeline model may have. The asset gates enforce this, and the budget tests prove
 * that any cabinet built from models within it fits every device tier.
 */
export const MODEL_TRIANGLE_LIMITS = { lod0: 8000, lod1: 2000 } as const;

/** Ceilings the code-built stand-ins must stay under. A viewer test enforces them. */
export const STAND_IN_TRIANGLES = { lod0: 3000, lod1: 800 } as const;

export const SHELL_DRAWS = 4;
export const SHELL_TRIANGLES = 400;
export const PLINTH_TRIANGLES = 48;
/** Plinths, their trim and the floor glows are each one instanced draw for the whole scene. */
export const SHARED_DRAWS = 3;

/** What a version of the cabinet may spend on everything but its trophies, plaques and signs. */
export type RoomAllowance = {
  shellDraws: number;
  shellTriangles: number;
  plinthTriangles: number;
  sharedDraws: number;
};

export const CLASSIC_ROOM: RoomAllowance = {
  shellDraws: SHELL_DRAWS,
  shellTriangles: SHELL_TRIANGLES,
  plinthTriangles: PLINTH_TRIANGLES,
  sharedDraws: SHARED_DRAWS,
};

/** Walnut, plaster, stone, brass and lamps are each one draw for a whole room. */
const HALL_ROOM = { shellDraws: 5, plinthTriangles: PLINTH_TRIANGLES, sharedDraws: SHARED_DRAWS };

/** The trophy hall. Low-end phones have almost no triangles to spare, so they get plainer rooms. */
export const HALL_ROOMS: Record<Tier, RoomAllowance> = {
  low: { ...HALL_ROOM, shellTriangles: 700 },
  mid: { ...HALL_ROOM, shellTriangles: 5000 },
  desktop: { ...HALL_ROOM, shellTriangles: 5000 },
};
