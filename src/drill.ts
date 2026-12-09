import type { Direction } from './engine';
import { inside, type Point, type Polygon } from './geometry';

/** The four moves, then one capture, that the first level teaches in order. */
export type DrillAction = Direction | 'capture';

const vectors: Record<Direction, Point> = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
};

export function directionVector(direction: Direction): Point {
  return vectors[direction];
}

export function namedDirection(vector: Point): Direction {
  return Math.abs(vector.x) >= Math.abs(vector.y) ? (vector.x < 0 ? 'left' : 'right') : (vector.y < 0 ? 'up' : 'down');
}

export interface ShoreStand { point: Point; reach: number }

/** A coast point where `direction` can actually walk, preferring the longest run. */
export function shoreStand(segments: readonly [Point, Point][], direction: Direction): ShoreStand | undefined {
  const vector = vectors[direction];
  let best: ShoreStand | undefined;
  for (const [a, b] of segments) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.35 || Math.abs(dx * vector.y - dy * vector.x) > 1e-3) continue;
    const forward = dx * vector.x + dy * vector.y >= 0 ? b : a;
    const back = forward === b ? a : b;
    const inset = Math.min(0.25, len * 0.12);
    const reach = len - inset;
    if (reach < 0.2) continue;
    const point = {
      x: back.x + (forward.x - back.x) * (inset / len),
      y: back.y + (forward.y - back.y) * (inset / len),
    };
    if (!best || reach > best.reach) best = { point, reach };
  }
  return best;
}

/** How far a direction step must travel before it counts. Short shores finish at the end. */
export function movementGoal(reach: number): number {
  return Math.min(6, Math.max(0.7, reach * 0.55));
}

export function travelAlong(from: Point, to: Point, direction: Direction): number {
  const vector = vectors[direction];
  return (to.x - from.x) * vector.x + (to.y - from.y) * vector.y;
}

export interface CaptureLeg { direction: Direction; distance: number }
export interface CapturePlan {
  stand: Point;
  /** Shore, out, across, and back onto the same shore. */
  points: Point[];
  legs: CaptureLeg[];
}

/**
 * A small loop off one real shore edge: leave into open water, run along the
 * edge, and come straight back. The side with the most room away from the
 * centre is preferred so the demo does not wrap the boss.
 */
export function capturePlan(
  coast: readonly [Point, Point][],
  water: readonly Polygon[],
  width: number,
  height: number,
): CapturePlan | undefined {
  const centre = { x: width / 2, y: height / 2 };
  let best: { score: number; plan: CapturePlan } | undefined;
  for (const [a, b] of coast) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1.5 || Math.min(Math.abs(dx), Math.abs(dy)) > 1e-3) continue;
    const tx = dx / len, ty = dy / len;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const normals = [{ x: -ty, y: tx }, { x: ty, y: -tx }];
    const outward = normals.find(normal => water.some(region => inside({
      x: mid.x + normal.x * 0.2, y: mid.y + normal.y * 0.2,
    }, region)));
    if (!outward) continue;
    const room = outward.x > 0.5 ? width - mid.x : outward.x < -0.5 ? mid.x
      : outward.y > 0.5 ? height - mid.y : outward.y < -0.5 ? mid.y : 0;
    const inset = Math.min(0.6, len * 0.08);
    // Use most of the open water and the shore edge, so the demo reads as a
    // full loop instead of a notch beside the character.
    const outDist = Math.min(12, room - 0.8);
    const alongDist = Math.min(14, len - inset * 2);
    if (outDist < 3.5 || alongDist < 3.5) continue;
    const stand = { x: a.x + tx * inset, y: a.y + ty * inset };
    const p1 = { x: stand.x + outward.x * outDist, y: stand.y + outward.y * outDist };
    const p2 = { x: p1.x + tx * alongDist, y: p1.y + ty * alongDist };
    const p3 = { x: p2.x - outward.x * outDist, y: p2.y - outward.y * outDist };
    if ([p1, p2].some(point => Math.hypot(point.x - centre.x, point.y - centre.y) < 6)) continue;
    const plan: CapturePlan = {
      stand,
      points: [stand, p1, p2, p3],
      legs: [
        { direction: namedDirection(outward), distance: outDist },
        { direction: namedDirection({ x: tx, y: ty }), distance: alongDist },
        { direction: namedDirection({ x: -outward.x, y: -outward.y }), distance: outDist + 0.45 },
      ],
    };
    const score = outDist * alongDist;
    if (!best || score > best.score) best = { score, plan };
  }
  return best?.plan;
}
