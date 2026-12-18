import { describe, expect, it } from 'vitest';
import {
  BREATH_PAD_X, CHEST_LIFT, CHEST_SPREAD, FULL_SPAN, breathInhale, chestGains, chestShift, opaqueSpan,
} from './breath';

describe('chest breathing field', () => {
  it('pins the bottom edge and the waist, and does not tilt or sway', () => {
    expect(chestShift(0.15, 0, 1)).toEqual({ x: 0, y: 0 });
    expect(chestShift(0.85, 0.2, 1)).toEqual({ x: 0, y: 0 });
    expect(chestShift(0.5, 0.52, 1)).toEqual({ x: 0, y: 0 });
    expect(chestGains(0.52)).toEqual({ x: 0, y: 0 });
    expect(chestShift(0.2, 0.66, 0)).toEqual({ x: 0, y: 0 });

    const left = chestShift(0, 0.66, 1);
    const right = chestShift(1, 0.66, 1);
    const mid = chestShift(0.5, 0.66, 1);
    expect(CHEST_SPREAD).toBe(0.0096);
    expect(CHEST_LIFT).toBe(0.0042);
    expect(left.x).toBeCloseTo(-0.0096, 5);
    expect(right.x).toBeCloseTo(-left.x, 5);
    expect(mid.x).toBe(0);
    expect(left.y).toBeCloseTo(0.0042, 5);
    expect(right.y).toBeCloseTo(left.y, 5);
    expect(mid.y).toBeCloseTo(left.y, 5);
    expect(Math.abs(left.x)).toBeLessThanOrEqual(CHEST_SPREAD + 1e-6);
    expect(left.y).toBeLessThanOrEqual(CHEST_LIFT + 1e-6);
  });

  it('lifts the shoulders with the chest and keeps the head nearly still', () => {
    const chest = chestShift(0.2, 0.66, 1);
    const shoulder = chestShift(0.2, 0.74, 1);
    const head = chestShift(0.2, 0.96, 1);
    const crown = chestShift(0.8, 0.99, 1);
    expect(Math.abs(shoulder.x)).toBeGreaterThan(Math.abs(chest.x) * 0.45);
    expect(shoulder.y).toBeGreaterThan(chest.y * 0.85);
    expect(head.x).toBe(0);
    expect(crown.x).toBe(0);
    expect(head.y).toBeGreaterThan(0);
    expect(head.y).toBeLessThan(chest.y * 0.2);
    expect(crown.y).toBeLessThan(chest.y * 0.2);
  });

  it('expands around the upper body when the figure is not centered on the canvas', () => {
    const span = { ...FULL_SPAN, center: 0.62, half: 0.16 };
    const left = chestShift(0.62 - 0.16, 0.66, 1, span);
    const right = chestShift(0.62 + 0.16, 0.66, 1, span);
    expect(left.x).toBeCloseTo(-CHEST_SPREAD, 3);
    expect(right.x).toBeCloseTo(CHEST_SPREAD, 3);
    expect(left.y).toBeCloseTo(right.y, 5);
    const outside = chestShift(0.05, 0.66, 1, span);
    expect(outside.x).toBeCloseTo(-CHEST_SPREAD, 3);
  });

  it('reads an opaque span from the upper body, not from a low wide prop', () => {
    const width = 20;
    const height = 20;
    const data = new Uint8ClampedArray(width * height * 4);
    const paint = (x: number, y: number) => { data[(y * width + x) * 4 + 3] = 255; };
    for (let y = 2; y <= 8; y++) for (let x = 8; x <= 12; x++) paint(x, y);
    for (let y = 12; y <= 18; y++) for (let x = 4; x <= 18; x++) paint(x, y);
    const span = opaqueSpan(data, width, height);
    expect(span).not.toBeNull();
    expect(span!.top).toBeCloseTo(2 / 20);
    expect(span!.bottom).toBeCloseTo(19 / 20);
    expect(span!.center).toBeCloseTo(10 / 20);
    expect(span!.half).toBeCloseTo(2 / 20);
  });

  it('inhales to a peak and settles back to a pinned rest', () => {
    const timing = { durationMs: 5000, delayMs: 0 };
    expect(breathInhale(0, timing)).toBe(0);
    expect(breathInhale(2000, timing)).toBe(1);
    expect(breathInhale(5000, timing)).toBe(0);
    expect(breathInhale(1000, timing)).toBeGreaterThan(breathInhale(0, timing));
    expect(breathInhale(1000, timing)).toBeLessThan(1);
    expect(breathInhale(3500, timing)).toBeLessThan(1);
    expect(breathInhale(3500, timing)).toBeGreaterThan(0);
    expect(BREATH_PAD_X).toBeGreaterThan(CHEST_SPREAD);
  });
});
