import { describe, expect, it } from 'vitest';
import { FULL_SPAN, chestShift } from './breath';
import { resolveStandeeEars } from './art';
import { STANDEE_TEX_HEIGHT, STANDEE_TEX_WIDTH, earField, imageUv } from './ears';
import { STANDEE_MESH_COLS, STANDEE_MESH_ROWS, standeeVertexShift } from './figure';

const MONSTER = 'review/cutouts/1-monster.webp';

function pixels(shift: { x: number; y: number }) {
  return { x: shift.x * STANDEE_TEX_WIDTH, y: shift.y * STANDEE_TEX_HEIGHT };
}

describe('wolf ear mesh', () => {
  const ears = resolveStandeeEars(MONSTER)!;
  const full = { left: 1, right: 1 };

  it('leaves a portrait with no ear config undeformed', () => {
    expect(earField(0.36, 0.95, null, full)).toEqual({ x: 0, y: 0 });
    expect(earField(ears.left.tip.u, ears.left.tip.v, ears, { left: 0, right: 0 })).toEqual({ x: 0, y: 0 });
    const u = 0.2;
    const v = 0.66;
    expect(standeeVertexShift(u, v, 0.8, FULL_SPAN, null, 1, 1)).toEqual(chestShift(u, v, 0.8));
    expect(standeeVertexShift(u, v, 0.8, FULL_SPAN, ears, 0, 0)).toEqual(chestShift(u, v, 0.8));
  });

  it('flicks each tip outward and down and keeps the pivot, eyes, and muzzle still', () => {
    const left = pixels(earField(ears.left.tip.u, ears.left.tip.v, ears, { left: 1, right: 0 }));
    const right = pixels(earField(ears.right.tip.u, ears.right.tip.v, ears, { left: 0, right: 1 }));
    expect(left.x).toBeLessThan(-4);
    expect(left.y).toBeLessThan(0);
    expect(right.x).toBeGreaterThan(4);
    expect(right.y).toBeLessThan(0);
    expect(Math.hypot(left.x, left.y)).toBeLessThan(12);
    expect(Math.hypot(right.x, right.y)).toBeLessThan(12);

    for (const anchor of [ears.left, ears.right]) {
      const pivot = pixels(earField(anchor.pivot.u, anchor.pivot.v, ears, full));
      expect(Math.hypot(pivot.x, pivot.y)).toBeLessThan(0.25);
    }

    const still = (x: number, y: number) => {
      const shift = pixels(earField(imageUv(x, y).u, imageUv(x, y).v, ears, full));
      expect(Math.hypot(shift.x, shift.y), `${x},${y}`).toBeLessThan(0.2);
    };
    for (let y = 130; y <= 147; y += 4) {
      for (let x = 358; x <= 411; x += 8) still(x, y);
    }
    for (let y = 166; y <= 232; y += 8) {
      for (let x = 350; x <= 433; x += 10) still(x, y);
    }
    still(370, 110);
    still(430, 400);
    still(300, 900);
  });

  it('lands a mesh vertex on each ear and does not drag the face', () => {
    let left = 0;
    let right = 0;
    let face = 0;
    for (let row = 0; row <= STANDEE_MESH_ROWS; row++) {
      const v = row / STANDEE_MESH_ROWS;
      const imageY = (1 - v) * STANDEE_TEX_HEIGHT;
      for (let col = 0; col <= STANDEE_MESH_COLS; col++) {
        const u = col / STANDEE_MESH_COLS;
        const shift = pixels(standeeVertexShift(u, v, 0, FULL_SPAN, ears, 1, 1));
        const travel = Math.hypot(shift.x, shift.y);
        if (imageY > 120 && travel > face) face = travel;
        if (imageY < 90 && u < 0.43 && travel > left) left = travel;
        if (imageY < 80 && u > 0.45 && travel > right) right = travel;
      }
    }
    expect(left).toBeGreaterThan(4);
    expect(right).toBeGreaterThan(4);
    expect(face).toBeLessThan(0.35);
  });

  it('matches the ear silhouette on the monster cutout and its mood plates', async () => {
    const sharp = (await import('sharp')).default;
    const cutout = await sharp('art/review/cutouts/1-monster.webp').ensureAlpha().raw().toBuffer();
    const width = STANDEE_TEX_WIDTH;
    const height = STANDEE_TEX_HEIGHT;
    expect(cutout.length).toBe(width * height * 4);

    let worst = { d: 0, x: 0, y: 0 };
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        if (cutout[(y * width + x) * 4 + 3] <= 20) continue;
        const uv = imageUv(x + 0.5, y + 0.5);
        const shift = pixels(earField(uv.u, uv.v, ears, full));
        const d = Math.hypot(shift.x, shift.y);
        if (y > 125 && d > worst.d) worst = { d, x, y };
      }
    }
    expect(worst.d, JSON.stringify(worst)).toBeLessThan(0.35);

    for (const mood of ['soft', 'shy', 'warm', 'tense']) {
      const plate = await sharp(`art/review/expressions/1-monster-mood-${mood}.webp`).ensureAlpha().raw().toBuffer();
      let diff = 0;
      for (let y = 0; y < 120; y++) {
        for (let x = 280; x < 500; x++) {
          const i = (y * width + x) * 4 + 3;
          if (plate[i] !== cutout[i]) diff++;
        }
      }
      expect(diff, mood).toBe(0);
    }

    const ninety = await sharp('art/review/cutouts/1-monster-ninety.webp').ensureAlpha().raw().toBuffer();
    const top = (data: Uint8Array) => {
      for (let y = 0; y < 80; y++) {
        for (let x = 400; x < 450; x++) {
          if (data[(y * width + x) * 4 + 3] > 30) return y;
        }
      }
      return -1;
    };
    expect(top(ninety)).not.toBe(top(cutout));
    expect(resolveStandeeEars('review/cutouts/1-monster-ninety.webp')).toBeNull();
  });
});
