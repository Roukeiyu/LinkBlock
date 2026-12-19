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
    for (const id of ['2-monster', '3-monster', '4-monster', '5-monster', '6-monster', '7-monster', '8-monster', '9-monster', '10-monster', '11-monster', '12-monster', '13-monster', '14-monster', '15-monster', '16-monster', '17-monster', '18-monster', '19-monster', '20-monster']) {
      expect(resolveStandeeRig(`review/cutouts/${id}.webp`)).toBe(id);
      expect(resolveStandeeRig(`review/expressions/${id}-mood-soft.webp`)).toBe(id);
      expect(standeeRigFolder(id)).toBe(`review/rigs/${id}`);
      expect(standeeRigMetaFile(id)).toBe(`review/rigs/${id}/rig-meta.json`);
      expect(headDiffFiles(`${id}-head.webp`)).toEqual({
        half: `${id}-head-talk-half.webp`,
        talk: `${id}-head-talk.webp`,
        blink: `${id}-head-blink.webp`,
      });
    }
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

describe('published monster rigs 02-07', () => {
  const ids = ['2-monster', '3-monster', '4-monster', '5-monster', '6-monster', '7-monster'] as const;

  it('loads every new rig-meta and builds each bone chain', () => {
    for (const id of ids) {
      const raw = JSON.parse(readFileSync(new URL(`../../art/review/rigs/${id}/rig-meta.json`, import.meta.url), 'utf8'));
      const meta = parseRigMeta(raw);
      expect(meta.canvas).toEqual({ width: 864, height: 1152 });
      expect(meta.zOrder.some(layer => layer.id === 'head')).toBe(true);
      expect(meta.zOrder.some(layer => layer.id === 'body')).toBe(true);
      const head = meta.zOrder.find(layer => layer.id === 'head')!;
      expect(headDiffFiles(head.file).blink).toBe(`${id}-head-blink.webp`);
      for (const layer of meta.zOrder) {
        const spec = boneChainFor(meta, layer.id);
        if (!spec) continue;
        const chain = buildBoneChain(spec.joints);
        expect(chain.bones.length).toBeGreaterThanOrEqual(1);
        expect(spec.sigma).toBeGreaterThan(0);
      }
    }
  });

  it('keeps 不知火 on a four-bone tail and 涅里翁 on a single left fin', () => {
    const fox = parseRigMeta(JSON.parse(readFileSync(new URL('../../art/review/rigs/7-monster/rig-meta.json', import.meta.url), 'utf8')));
    expect(fox.zOrder.map(layer => layer.id)).toEqual(['tail', 'body', 'earLeft', 'earRight', 'head']);
    expect(buildBoneChain(boneChainFor(fox, 'tail')!.joints).bones).toHaveLength(4);
    const nereion = parseRigMeta(JSON.parse(readFileSync(new URL('../../art/review/rigs/6-monster/rig-meta.json', import.meta.url), 'utf8')));
    expect(nereion.zOrder.map(layer => layer.id)).toEqual(['coatLeft', 'coatRight', 'body', 'earLeft', 'head']);
    expect(nereion.pivots.earRight).toBeUndefined();
    expect(boneChainFor(nereion, 'coatLeft')?.joints.length).toBe(5);
    const lucian = parseRigMeta(JSON.parse(readFileSync(new URL('../../art/review/rigs/4-monster/rig-meta.json', import.meta.url), 'utf8')));
    expect(boneChainFor(lucian, 'capeBack')?.joints.length).toBe(5);
  });
});

describe('published monster rigs 08-20', () => {
  const ids = ['8-monster', '9-monster', '10-monster', '11-monster', '12-monster', '13-monster', '14-monster', '15-monster', '16-monster', '17-monster', '18-monster', '19-monster', '20-monster'] as const;

  it('loads every new rig-meta and builds each bone chain', () => {
    for (const id of ids) {
      const raw = JSON.parse(readFileSync(new URL(`../../art/review/rigs/${id}/rig-meta.json`, import.meta.url), 'utf8'));
      const meta = parseRigMeta(raw);
      expect(meta.canvas).toEqual({ width: 864, height: 1152 });
      expect(meta.zOrder.some(layer => layer.id === 'head')).toBe(true);
      expect(meta.zOrder.some(layer => layer.id === 'body')).toBe(true);
      const head = meta.zOrder.find(layer => layer.id === 'head')!;
      expect(headDiffFiles(head.file).blink).toBe(`${id}-head-blink.webp`);
      for (const layer of meta.zOrder) {
        const spec = boneChainFor(meta, layer.id);
        if (!spec) continue;
        const chain = buildBoneChain(spec.joints);
        expect(chain.bones.length).toBeGreaterThanOrEqual(1);
        expect(spec.sigma).toBeGreaterThan(0);
      }
    }
  });

  it('keeps 维斯珀 on wings plus a tail, 奥里昂 ears above the head, and 塞莱斯特 on rear hair', () => {
    const vesper = parseRigMeta(JSON.parse(readFileSync(new URL('../../art/review/rigs/9-monster/rig-meta.json', import.meta.url), 'utf8')));
    expect(vesper.zOrder.map(layer => layer.id)).toEqual(['tail', 'wingLeft', 'wingRight', 'body', 'head']);
    expect(buildBoneChain(boneChainFor(vesper, 'tail')!.joints).bones).toHaveLength(4);
    expect(boneChainFor(vesper, 'wingLeft')?.joints.length).toBe(5);
    expect(boneChainFor(vesper, 'wingRight')?.joints.length).toBe(5);
    const orion = parseRigMeta(JSON.parse(readFileSync(new URL('../../art/review/rigs/12-monster/rig-meta.json', import.meta.url), 'utf8')));
    expect(orion.zOrder.map(layer => layer.id)).toEqual(['body', 'cardiganLeft', 'cardiganRight', 'head', 'earLeft', 'earRight']);
    expect(orion.pivots.earLeft?.pivot).toHaveLength(2);
    expect(orion.pivots.earRight?.pivot).toHaveLength(2);
    const celeste = parseRigMeta(JSON.parse(readFileSync(new URL('../../art/review/rigs/17-monster/rig-meta.json', import.meta.url), 'utf8')));
    expect(celeste.zOrder.map(layer => layer.id)).toEqual(['hairBack', 'body', 'head']);
    expect(boneChainFor(celeste, 'hairBack')?.joints.length).toBe(5);
    const zephyr = parseRigMeta(JSON.parse(readFileSync(new URL('../../art/review/rigs/13-monster/rig-meta.json', import.meta.url), 'utf8')));
    expect(zephyr.zOrder.map(layer => layer.id)).toEqual(['togaBack', 'body', 'togaFront', 'head', 'earLeft', 'earRight']);
    expect(boneChainFor(zephyr, 'togaBack')?.joints.length).toBe(3);
    expect(boneChainFor(zephyr, 'togaFront')).toBeNull();
    const kamui = parseRigMeta(JSON.parse(readFileSync(new URL('../../art/review/rigs/18-monster/rig-meta.json', import.meta.url), 'utf8')));
    expect(boneChainFor(kamui, 'mane')?.joints.length).toBe(5);
    expect(boneChainFor(kamui, 'coatLeft')?.joints.length).toBe(5);
  });
});
