// The game tsconfig does not include Node types; vitest still runs this file in Node.
// @ts-expect-error node builtin is available to the test runner
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  applyTouchMouth, applyTouchTap, assembleHitModel, artToPaddedCanvas, createTouchRuntime,
  genuineTail, genuineWings, paddedCanvasToArt, personaOf, stepTouchRuntime, touchCastName,
  touchNotes, TOUCH_RIG_IDS, type AlphaMask, type TouchZone,
} from './rig-touch';

function filledMask(width: number, height: number, box: { x0: number; y0: number; x1: number; y1: number }): AlphaMask {
  const alpha = new Uint8Array(width * height);
  for (let y = box.y0; y <= box.y1; y++) {
    for (let x = box.x0; x <= box.x1; x++) alpha[y * width + x] = 255;
  }
  return { alpha, box };
}

describe('monster tap reactions', () => {
  it('keeps a personality table and escalating notes for all twenty monsters', () => {
    expect(TOUCH_RIG_IDS).toHaveLength(20);
    const kinds = new Set(TOUCH_RIG_IDS.map(id => personaOf(id).kind));
    expect(kinds.size).toBeGreaterThan(3);
    for (const id of TOUCH_RIG_IDS) {
      expect(touchCastName(id).length).toBeGreaterThan(0);
      expect(personaOf(id).gain).toBeGreaterThan(0.5);
      for (const zone of ['head', 'face', 'chest', 'thigh', 'groin'] as const) {
        expect(touchNotes(id, zone)).toHaveLength(3);
      }
    }
    expect(touchNotes('1-monster', 'chest')[0]).toContain('卢坎');
    expect(touchNotes('18-monster', 'chest')[0]).toContain('卡穆伊');
    expect(touchNotes('1-monster', 'chest')[0]).not.toBe(touchNotes('18-monster', 'chest')[0]);
  });

  it('escalates repeated taps on the same zone and then cools down', () => {
    const runtime = createTouchRuntime('1-monster');
    const first = applyTouchTap(runtime, 'chest', 0);
    const second = applyTouchTap(runtime, 'chest', 0.2);
    const third = applyTouchTap(runtime, 'chest', 0.4);
    expect(first?.combo).toBe(1);
    expect(second?.combo).toBe(2);
    expect(third?.combo).toBe(3);
    expect(third!.scale).toBeGreaterThan(second!.scale);
    expect(runtime.note).toContain('胸部');
    expect(runtime.blink).toBe(false);
    expect(runtime.mouth).toBe(1);
    expect(runtime.breathRate).toBeGreaterThan(0.4);
    const held = applyTouchTap(runtime, 'chest', 0.5);
    expect(held?.combo).toBe(3);
    runtime.clock = 2;
    stepTouchRuntime(runtime, 0.2);
    const reset = applyTouchTap(runtime, 'chest', runtime.clock);
    expect(reset?.combo).toBe(1);
  });

  it('opens the mouth from a tap only while the standee is not talking', () => {
    const runtime = createTouchRuntime('7-monster');
    applyTouchTap(runtime, 'face', 0);
    expect(applyTouchMouth([1, 0, 0], false, runtime)).toEqual([0, 0, 1]);
    expect(applyTouchMouth([0.2, 0.8, 0], true, runtime)).toEqual([0.2, 0.8, 0]);
    applyTouchTap(createTouchRuntime('2-monster'), 'chest', 0);
    const stoic = createTouchRuntime('2-monster');
    applyTouchTap(stoic, 'chest', 0);
    expect(applyTouchMouth([1, 0, 0], false, stoic)).toEqual([1, 0, 0]);
  });

  it('reads genuine tails and wings from published rig metadata', () => {
    const lukan = JSON.parse(readFileSync(new URL('../../art/review/rigs/1-monster/rig-meta.json', import.meta.url), 'utf8'));
    const kamui = JSON.parse(readFileSync(new URL('../../art/review/rigs/18-monster/rig-meta.json', import.meta.url), 'utf8'));
    const vesper = JSON.parse(readFileSync(new URL('../../art/review/rigs/9-monster/rig-meta.json', import.meta.url), 'utf8'));
    const pyralis = JSON.parse(readFileSync(new URL('../../art/review/rigs/16-monster/rig-meta.json', import.meta.url), 'utf8'));
    expect(genuineTail(lukan)).toBe(true);
    expect(genuineWings(lukan)).toBe(false);
    expect(genuineTail(kamui)).toBe(false);
    expect(genuineWings(kamui)).toBe(false);
    expect(genuineTail(vesper)).toBe(true);
    expect(genuineWings(vesper)).toBe(true);
    expect(genuineWings(pyralis)).toBe(true);
    expect(genuineTail(pyralis)).toBe(false);
  });

  it('hits chest, face, and tail on a synthetic 卢坎 plate and ignores empty space', () => {
    const width = 864;
    const height = 1152;
    const meta = JSON.parse(readFileSync(new URL('../../art/review/rigs/1-monster/rig-meta.json', import.meta.url), 'utf8'));
    const layers = {
      tail: filledMask(width, height, { x0: 80, y0: 620, x1: 220, y1: 980 }),
      body: filledMask(width, height, { x0: 280, y0: 280, x1: 600, y1: 1100 }),
      earLeft: filledMask(width, height, { x0: 300, y0: 40, x1: 370, y1: 160 }),
      earRight: filledMask(width, height, { x0: 490, y0: 40, x1: 560, y1: 160 }),
      head: filledMask(width, height, { x0: 330, y0: 70, x1: 540, y1: 280 }),
      crownBack: filledMask(width, height, { x0: 340, y0: 50, x1: 530, y1: 140 }),
    };
    const model = assembleHitModel(meta, layers, width, height);
    expect(model.zones).toEqual(expect.arrayContaining(['head', 'ear', 'face', 'chest', 'tail', 'thigh', 'groin'] satisfies TouchZone[]));
    expect(model.zones).not.toContain('wing');
    expect(model.hit(20, 20)).toBeNull();
    const chest = model.sample('chest');
    const face = model.sample('face');
    const tail = model.sample('tail');
    expect(chest).toBeTruthy();
    expect(face).toBeTruthy();
    expect(tail).toBeTruthy();
    expect(model.hit(chest!.x, chest!.y)).toBe('chest');
    expect(model.hit(face!.x, face!.y)).toBe('face');
    expect(model.hit(tail!.x, tail!.y)).toBe('tail');
    expect(model.hit(chest!.x, chest!.y - 6)).toBe('chest');
  });

  it('maps padded AVG canvas clicks back onto the rig plate', () => {
    const rect = { left: 100, top: 40, width: 432, height: 596.16 };
    const art = paddedCanvasToArt(100 + 216, 40 + 596.16 - 200, rect, 864, 1152, 0.04, 0.035);
    const client = artToPaddedCanvas(rect, 864, 1152, 0.04, 0.035, art.x, art.y);
    expect(client.x).toBeCloseTo(316, 5);
    expect(client.y).toBeCloseTo(436.16, 5);
  });
});
