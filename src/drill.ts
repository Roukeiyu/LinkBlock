import type { Direction } from './engine';
import { closestPoint, distance, inside, type Point, type Polygon } from './geometry';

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

/** Close enough to a drill stand that the step can begin. Farther than this, the player walks. */
/**
 * The taught step can start. A direction stand counts once the player is on that
 * shore with room to walk it. A capture stand counts once they are on its shore,
 * close to the mark the demo path uses.
 */
export function readyForDrillStand(
  player: Point,
  stand: Point,
  action: Direction | 'capture',
  segments: readonly [Point, Point][],
): boolean {
  const vector = action === 'capture' ? undefined : directionVector(action);
  for (const [a, b] of segments) {
    if (distance(stand, a, b) > 0.08 || distance(player, a, b) > 0.08) continue;
    if (!vector) return Math.hypot(player.x - stand.x, player.y - stand.y) <= 0.6;
    const reach = Math.max(
      (a.x - player.x) * vector.x + (a.y - player.y) * vector.y,
      (b.x - player.x) * vector.x + (b.y - player.y) * vector.y,
    );
    if (reach >= 0.45) return true;
  }
  return false;
}

/**
 * Cardinal step along the real shore from `from` toward `to`.
 * Undefined once the player is on the stand, or when no shore connects them.
 */
export function approachDirection(
  from: Point,
  to: Point,
  segments: readonly [Point, Point][],
): Direction | undefined {
  const nodes: Point[] = [];
  const ids = new Map<string, number>();
  const id = (point: Point) => {
    const key = `${Math.round(point.x * 1000)},${Math.round(point.y * 1000)}`;
    let found = ids.get(key);
    if (found === undefined) {
      found = nodes.length;
      nodes.push({ x: point.x, y: point.y });
      ids.set(key, found);
    }
    return found;
  };
  const adjacent: [number, number][][] = [];
  const join = (a: Point, b: Point) => {
    const weight = Math.hypot(a.x - b.x, a.y - b.y);
    if (weight < 1e-4) return;
    const u = id(a);
    const v = id(b);
    (adjacent[u] ??= []).push([v, weight]);
    (adjacent[v] ??= []).push([u, weight]);
  };
  const pin = (point: Point): Point => {
    let best = point;
    let gap = Infinity;
    for (const [a, b] of segments) {
      const projected = closestPoint(point, a, b);
      const distance = Math.hypot(point.x - projected.x, point.y - projected.y);
      if (distance < gap) { gap = distance; best = projected; }
    }
    return gap <= 0.35 ? best : point;
  };
  const start = pin(from);
  const goal = pin(to);
  for (const [a, b] of segments) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const span = dx * dx + dy * dy || 1;
    const spots = [{ t: 0, point: a }, { t: 1, point: b }];
    for (const point of [start, goal]) {
      const t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / span;
      if (t < -1e-3 || t > 1 + 1e-3) continue;
      const clamped = Math.min(1, Math.max(0, t));
      const on = { x: a.x + dx * clamped, y: a.y + dy * clamped };
      if (Math.hypot(point.x - on.x, point.y - on.y) > 0.08) continue;
      spots.push({ t: clamped, point });
    }
    spots.sort((left, right) => left.t - right.t);
    for (let index = 1; index < spots.length; index++) join(spots[index - 1].point, spots[index].point);
  }
  const origin = id(start);
  const destination = id(goal);
  if (origin === destination) return undefined;
  const distance = new Array<number>(nodes.length).fill(Infinity);
  const previous = new Array<number>(nodes.length).fill(-1);
  distance[origin] = 0;
  const queue = [origin];
  while (queue.length) {
    queue.sort((left, right) => distance[left] - distance[right]);
    const current = queue.shift()!;
    if (current === destination) break;
    for (const [next, weight] of adjacent[current] ?? []) {
      const total = distance[current] + weight;
      if (total >= distance[next] - 1e-9) continue;
      distance[next] = total;
      previous[next] = current;
      queue.push(next);
    }
  }
  if (!Number.isFinite(distance[destination])) return undefined;
  let cursor = destination;
  const chain = [destination];
  while (previous[cursor] !== -1) {
    cursor = previous[cursor];
    chain.push(cursor);
  }
  chain.reverse();
  for (const index of chain) {
    const point = nodes[index];
    if (Math.hypot(point.x - from.x, point.y - from.y) <= 0.08) continue;
    return namedDirection({ x: point.x - from.x, y: point.y - from.y });
  }
  return undefined;
}
