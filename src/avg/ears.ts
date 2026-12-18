import { smoothstep } from './breath';

/** Standee plates are 864×1152. Mesh UV uses the same frame as the breath field. */
export const STANDEE_TEX_WIDTH = 864;
export const STANDEE_TEX_HEIGHT = 1152;

/** v is scaled so one unit matches one unit of u in pixels. The plate is taller than it is wide. */
const ASPECT = STANDEE_TEX_HEIGHT / STANDEE_TEX_WIDTH;

export interface EarPoint {
  /** 0 on the left edge, 1 on the right edge. */
  u: number;
  /** 0 on the bottom edge, 1 on the top edge. Matches the mesh after the texture flip. */
  v: number;
}

/** One animal ear. Coordinates are normalized mesh UVs. */
export interface EarAnchor {
  pivot: EarPoint;
  tip: EarPoint;
  /** Falloff radius as a fraction of image width. Pixels outside this do not move. */
  radius: number;
  /**
   * Peak outward rotation in radians.
   * The shorter ear uses a larger angle so both tips travel a similar, small distance.
   */
  amplitude: number;
}

export interface EarTwitchConfig {
  left: EarAnchor;
  right: EarAnchor;
}

export interface EarTwitchPose {
  /** 0 at rest, 1 at the outward flick. A small negative value is the spring past rest. */
  left: number;
  right: number;
}

/** Pixel on the 864×1152 plate, origin at the top-left, into mesh UV. */
export function imageUv(x: number, y: number): EarPoint {
  return { u: x / STANDEE_TEX_WIDTH, v: 1 - y / STANDEE_TEX_HEIGHT };
}

const REST = { x: 0, y: 0 };

/**
 * Displacement of one image point, in fractions of the image.
 * Positive x moves right. Positive y moves up. Same frame as `chestShift`.
 * `outward` is the flick amount for this ear. 0 leaves the mesh alone.
 * Left ears swing toward -u. Right ears swing toward +u. Both tips drop a little.
 * The pivot stays put, and anything outside the ear radius — face, eyes, muzzle — stays put.
 */
export function earDisplacement(
  u: number,
  v: number,
  ear: EarAnchor,
  side: 'left' | 'right',
  outward: number,
): { x: number; y: number } {
  if (outward === 0 || ear.amplitude === 0 || ear.radius <= 0) return REST;
  const du = u - ear.pivot.u;
  const dv = v - ear.pivot.v;
  const ax = ear.tip.u - ear.pivot.u;
  const ay = ear.tip.v - ear.pivot.v;
  const px = du;
  const py = dv * ASPECT;
  const bx = ax;
  const by = ay * ASPECT;
  const len2 = bx * bx + by * by;
  if (len2 < 1e-8) return REST;
  const t = (px * bx + py * by) / len2;
  if (t <= 0) return REST;
  const ox = px - t * bx;
  const oy = py - t * by;
  const dist = Math.hypot(ox, oy);
  if (dist >= ear.radius) return REST;
  let along = smoothstep(Math.min(1, t / 0.35));
  if (t > 1.08) along *= 1 - smoothstep(Math.min(1, (t - 1.08) / 0.35));
  if (along <= 0) return REST;
  const across = 1 - smoothstep(dist / ear.radius);
  const weight = along * across;
  if (weight <= 0.0001) return REST;
  const theta = outward * ear.amplitude * (side === 'left' ? 1 : -1);
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const rx = px * c - py * s;
  const ry = px * s + py * c;
  // A small extra drop so the flick reads outward and downward, not only sideways.
  const drop = outward * (3 / STANDEE_TEX_HEIGHT);
  return {
    x: (rx - px) * weight,
    y: ((ry - py) / ASPECT) * weight - drop * weight,
  };
}

/** Both ears. A missing config, or a zero pose, adds nothing — portraits without ears stay rigid. */
export function earField(
  u: number,
  v: number,
  config: EarTwitchConfig | null | undefined,
  pose: EarTwitchPose,
): { x: number; y: number } {
  if (!config || (pose.left === 0 && pose.right === 0)) return REST;
  const left = earDisplacement(u, v, config.left, 'left', pose.left);
  const right = earDisplacement(u, v, config.right, 'right', pose.right);
  return { x: left.x + right.x, y: left.y + right.y };
}
