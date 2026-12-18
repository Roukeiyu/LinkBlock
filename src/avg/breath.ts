import type { BreathTiming } from './standee';

/** Horizontal chest spread, as a fraction of image width, at a full inhale. */
export const CHEST_SPREAD = 0.0096;

/** Vertical chest lift, as a fraction of image height, at a full inhale. */
export const CHEST_LIFT = 0.0042;

/** Extra canvas on each side so the chest can expand without clipping the alpha edge. */
export const BREATH_PAD_X = 0.04;

/** Extra canvas above the head. The bottom stays flush so the feet cannot lift. */
export const BREATH_PAD_Y = 0.035;

export interface FigureSpan {
  /** Opaque bounds as fractions of the image. Origin is the top-left. */
  top: number;
  bottom: number;
  left: number;
  right: number;
  /** Upper-body center, so a tail or a wide hem does not pull the chest sideways. */
  center: number;
  /** Half the upper-body width. The chest expands around `center` by this much. */
  half: number;
}

export const FULL_SPAN: FigureSpan = {
  top: 0, bottom: 1, left: 0, right: 1, center: 0.5, half: 0.5,
};

export function smoothstep(t: number): number {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}

/**
 * Body-space gains. `bodyV` is 0 at the feet and 1 at the crown.
 * The waist and everything below it stay at zero. The chest peaks.
 * Shoulders keep most of that motion. The head only follows a little, and never sideways.
 */
export function chestGains(bodyV: number): { x: number; y: number } {
  if (bodyV <= 0.52) return { x: 0, y: 0 };
  const rise = smoothstep((bodyV - 0.52) / 0.12);
  const x = rise * (1 - smoothstep((bodyV - 0.72) / 0.14));
  const y = rise * (1 - 0.9 * smoothstep((bodyV - 0.78) / 0.16));
  return { x, y };
}

/** Opaque bounds of an RGBA buffer. Upper-body center ignores a low tail or a wide skirt. */
export function opaqueSpan(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  threshold = 16,
): FigureSpan | null {
  let top = height;
  let bottom = -1;
  let left = width;
  let right = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (data[row + x * 4 + 3] <= threshold) continue;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
      if (x < left) left = x;
      if (x > right) right = x;
    }
  }
  if (bottom < top) return null;
  const upperBottom = Math.min(height - 1, top + Math.max(1, Math.round((bottom - top) * 0.42)));
  let upperLeft = width;
  let upperRight = -1;
  for (let y = top; y <= upperBottom; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (data[row + x * 4 + 3] <= threshold) continue;
      if (x < upperLeft) upperLeft = x;
      if (x > upperRight) upperRight = x;
    }
  }
  if (upperRight < upperLeft) {
    upperLeft = left;
    upperRight = right;
  }
  return {
    top: top / height,
    bottom: (bottom + 1) / height,
    left: left / width,
    right: (right + 1) / width,
    center: ((upperLeft + upperRight) / 2) / width,
    half: Math.max(1, (upperRight - upperLeft) / 2) / width,
  };
}

/**
 * Displacement of one image point, in fractions of the image.
 * `u` is 0 on the left and 1 on the right. `vFromBottom` is 0 on the bottom edge.
 * `inhale` is 0 at rest and 1 at the top of the breath.
 * Positive x moves right. Positive y moves up. The bottom edge and the waist stay put.
 */
export function chestShift(
  u: number,
  vFromBottom: number,
  inhale: number,
  span: FigureSpan = FULL_SPAN,
): { x: number; y: number } {
  if (inhale <= 0) return { x: 0, y: 0 };
  const bodyH = span.bottom - span.top;
  const vFromTop = 1 - vFromBottom;
  const bodyV = bodyH > 0.05 ? (span.bottom - vFromTop) / bodyH : vFromBottom;
  const gains = chestGains(bodyV);
  if (gains.x === 0 && gains.y === 0) return { x: 0, y: 0 };
  const half = Math.max(0.08, span.half);
  const nx = (u - span.center) / half;
  const clamped = nx < -1 ? -1 : nx > 1 ? 1 : nx;
  return {
    x: gains.x === 0 ? 0 : clamped * CHEST_SPREAD * gains.x * inhale,
    y: gains.y === 0 ? 0 : CHEST_LIFT * gains.y * inhale,
  };
}

/** 0 at rest, 1 at the top of the inhale, then back to 0. The exhale is a little longer. */
export function breathInhale(nowMs: number, timing: BreathTiming): number {
  const dur = timing.durationMs;
  if (dur <= 0) return 0;
  const elapsed = nowMs - timing.delayMs;
  const phase = (((elapsed % dur) + dur) % dur) / dur;
  if (phase < 0.4) return smoothstep(phase / 0.4);
  return 1 - smoothstep((phase - 0.4) / 0.6);
}
