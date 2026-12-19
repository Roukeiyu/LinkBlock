// The game tsconfig does not include Node types; vitest still runs this file in Node.
// @ts-expect-error node builtin is available to the test runner
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resolveStandeeRig, standeeRigMetaFile } from './art';
import {
  boneChainFor, boneWeightsAt, buildBoneChain, headDiffFiles, parseRigMeta,
  rigMoodFromExpression, rootPin, skinPoint, solveBones, standeeRigFolder, standeeRigId,
} from './rig';

const META = JSON.parse(readFileSync(new URL('../../art/review/rigs/1-monster/rig-meta.json', import.meta.url), 'utf8'));

describe('monster standee rig lookup', () => {
  it('uses the default monster outfit and its mood faces, and leaves costumes on the mesh', () => {
    expect(resolveStandeeRig('review/cutouts/1-monster.webp')).toBe('1-monster');
    expect(resolveStandeeRig('review/expressions/1-monster-mood-tense.webp')).toBe('1-monster');
    expect(resolveStandeeRig('review/expressions/1-monster-mood-warm.webp')).toBe('1-monster');
    expect(standeeRigId('review/cutouts/2-monster.webp')).toBe('2-monster');
    expect(resolveStandeeRig('review/cutouts/1-monster-ninety.webp')).toBeNull();
    expect(resolveStandeeRig('review/cutouts/1-monster-perfect.webp')).toBeNull();
    expect(resolveStandeeRig('review/cutouts/1-human.webp')).toBeNull();
    expect(resolveStandeeRig('review/cutouts/protagonist.webp')).toBeNull();
    expect(standeeRigFolder('1-monster')).toBe('review/rigs/1-monster');
    expect(standeeRigMetaFile('1-monster')).toBe('review/rigs/1-monster/rig-meta.json');
    expect(headDiffFiles('1-monster-head.webp')).toEqual({
      half: '1-monster-head-talk-half.webp',
      talk: '1-monster-head-talk.webp',
      blink: '1-monster-head-blink.webp',
    });
  });

  it('maps AVG moods onto airplane, idle, and perked ear postures', () => {
    expect(rigMoodFromExpression('tense')).toBe('sad');
    expect(rigMoodFromExpression('hurt')).toBe('sad');
    expect(rigMoodFromExpression('warm')).toBe('happy');
    expect(rigMoodFromExpression('smile')).toBe('happy');
    expect(rigMoodFromExpression('soft')).toBe('idle');
    expect(rigMoodFromExpression(undefined)).toBe('idle');
  });
});

describe('five-bone linear blend skinning', () => {
  const meta = parseRigMeta(META);
  const spec = boneChainFor(meta, 'tail')!;
  const chain = buildBoneChain(spec.joints);

  it('reads 卢坎 as a five-bone tail with crown fur behind the ears', () => {
    expect(meta.zOrder.map(layer => layer.id)).toEqual(['tail', 'body', 'crownBack', 'earLeft', 'earRight', 'head']);
    expect(chain.bones).toHaveLength(5);
    expect(chain.joints).toHaveLength(6);
    expect(spec.sigma).toBeGreaterThan(0);
  });

  it('blends neighboring bones smoothly and pins the buried root', () => {
    const bend = boneWeightsAt(chain, 606, 808, spec.sigma);
    const beside = boneWeightsAt(chain, 610, 812, spec.sigma);
    const root = boneWeightsAt(chain, 522, 526, spec.sigma);
    let jump = 0;
    let sum = 0;
    for (let k = 0; k < bend.length; k++) {
      jump = Math.max(jump, Math.abs(bend[k]! - beside[k]!));
      sum += bend[k]!;
    }
    expect(sum).toBeCloseTo(1, 4);
    expect(jump).toBeLessThan(0.05);
    expect(bend[2]!).toBeGreaterThan(0.3);
    expect(root[0]!).toBeGreaterThan(0.9);
    expect(rootPin(chain, 522, 526)).toBeGreaterThan(0.99);
  });

  it('keeps the rest pose still and swings a bent chain without moving the hip joint', () => {
    const rest = solveBones(chain, [0, 0, 0, 0, 0]);
    expect(rest[0]).toMatchObject({ x: 522, y: 526 });
    const tip = rest[5]!;
    expect(Math.hypot(tip.x - 454, tip.y - 894)).toBeLessThan(0.01);
    const weights = boneWeightsAt(chain, 522, 526, spec.sigma);
    const pinned = skinPoint(chain, 522, 526, weights, rootPin(chain, 522, 526), solveBones(chain, [0.4, 0.2, -0.1, 0.1, -0.2]));
    expect(Math.hypot(pinned.x - 522, pinned.y - 526)).toBeLessThan(0.75);
  });
});
