export type Vec2 = { x: number; z: number };
export type Segment = { a: Vec2; b: Vec2 };

const EPSILON = 1e-9;
const RESOLVE_ITERATIONS = 3;

function closestPointOnSegment(p: Vec2, { a, b }: Segment): Vec2 {
  const abX = b.x - a.x;
  const abZ = b.z - a.z;
  const lengthSq = abX * abX + abZ * abZ;
  if (lengthSq < EPSILON) return a;
  const t = ((p.x - a.x) * abX + (p.z - a.z) * abZ) / lengthSq;
  const clamped = Math.min(1, Math.max(0, t));
  return { x: a.x + abX * clamped, z: a.z + abZ * clamped };
}

/** Pushes a circle out of any segments it overlaps. */
export function resolveCircle(position: Vec2, radius: number, segments: readonly Segment[]): Vec2 {
  let { x, z } = position;
  for (let i = 0; i < RESOLVE_ITERATIONS; i++) {
    let moved = false;
    for (const segment of segments) {
      const closest = closestPointOnSegment({ x, z }, segment);
      let dx = x - closest.x;
      let dz = z - closest.z;
      let distance = Math.hypot(dx, dz);
      if (distance >= radius) continue;
      if (distance < EPSILON) {
        // Dead centre on the line, so push along the segment's normal.
        const abX = segment.b.x - segment.a.x;
        const abZ = segment.b.z - segment.a.z;
        const length = Math.hypot(abX, abZ) || 1;
        dx = -abZ / length;
        dz = abX / length;
        distance = 1;
        x = closest.x + dx * radius;
        z = closest.z + dz * radius;
      } else {
        x = closest.x + (dx / distance) * radius;
        z = closest.z + (dz / distance) * radius;
      }
      moved = true;
    }
    if (!moved) break;
  }
  return { x, z };
}

/** Moves in small steps so a large frame delta can't tunnel through a wall. */
export function moveWithCollision(
  from: Vec2,
  delta: Vec2,
  radius: number,
  segments: readonly Segment[],
): Vec2 {
  const length = Math.hypot(delta.x, delta.z);
  const steps = Math.max(1, Math.ceil(length / (radius * 0.5)));
  let position = from;
  for (let i = 0; i < steps; i++) {
    position = resolveCircle(
      { x: position.x + delta.x / steps, z: position.z + delta.z / steps },
      radius,
      segments,
    );
  }
  return position;
}

/** The four edges of an axis-aligned rectangle centred on (x, z). */
export function rectSegments(x: number, z: number, width: number, depth: number): Segment[] {
  const left = x - width / 2;
  const right = x + width / 2;
  const back = z - depth / 2;
  const front = z + depth / 2;
  return [
    { a: { x: left, z: back }, b: { x: right, z: back } },
    { a: { x: right, z: back }, b: { x: right, z: front } },
    { a: { x: right, z: front }, b: { x: left, z: front } },
    { a: { x: left, z: front }, b: { x: left, z: back } },
  ];
}
