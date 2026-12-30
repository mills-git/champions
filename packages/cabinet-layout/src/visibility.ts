import {
  CLASSIC_ROOM,
  MAX_PARTS,
  SHOWN_PER_EXHIBIT,
  STAND_IN_TRIANGLES,
  type RoomAllowance,
  type Tier,
} from "./budgets";
import type { Layout } from "./layout";

export type Visibility = {
  /** Rooms whose walls are drawn. Neighbours are included so doorways never show a void. */
  shells: number[];
  /**
   * Rooms whose trophies are drawn. The room you're in shows every copy. Neighbours, only
   * glimpsed through a doorway, show one low-detail copy each. Low-end phones skip them.
   */
  exhibitRooms: number[];
};

/** The viewer and the budget tests both use this, so they can't disagree. */
export function visibleRooms(layout: Layout, current: number, tier: Tier): Visibility {
  const shells = [current - 1, current, current + 1].filter((i) => i >= 0 && i < layout.rooms.length);
  return { shells, exhibitRooms: tier === "low" ? [current] : shells };
}

export type Load = { drawCalls: number; triangles: number };

/** A worst-case estimate of what the viewer draws while standing in one room. */
export function estimateLoad(
  layout: Layout,
  current: number,
  tier: Tier,
  allowance: RoomAllowance = CLASSIC_ROOM,
): Load {
  const { shellDraws, shellTriangles, plinthTriangles, sharedDraws, sharedTriangles } = allowance;
  const { shells, exhibitRooms } = visibleRooms(layout, current, tier);
  let drawCalls = sharedDraws + shells.length * (shellDraws + 1);
  let triangles = sharedTriangles + shells.length * shellTriangles;

  /** The welcome hall is drawn with the first room: one more shell and its sign. */
  if (shells.includes(0)) {
    drawCalls += shellDraws + 1;
    triangles += shellTriangles;
  }

  for (const exhibit of layout.exhibits) {
    if (shells.includes(exhibit.roomIndex)) triangles += plinthTriangles;
    if (!exhibitRooms.includes(exhibit.roomIndex)) continue;

    const shown = Math.min(exhibit.count, SHOWN_PER_EXHIBIT[tier], exhibit.repeats.length + 1);
    const lod0 = exhibit.model?.lod0.triangles ?? STAND_IN_TRIANGLES.lod0;
    const lod1 = exhibit.model?.lod1.triangles ?? STAND_IN_TRIANGLES.lod1;
    if (exhibit.roomIndex === current) {
      drawCalls += MAX_PARTS + (shown > 1 ? MAX_PARTS : 0) + 1;
      triangles += lod0 + (shown - 1) * lod1;
    } else {
      drawCalls += MAX_PARTS;
      triangles += lod1;
    }
  }
  return { drawCalls, triangles };
}
