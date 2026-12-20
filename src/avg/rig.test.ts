// The game tsconfig does not include Node types; vitest still runs this file in Node.
// @ts-expect-error node builtin is available to the test runner
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { resolveStandeeRig, standeeRigMetaFile } from './art';
import {
  boneChainFor, boneWeightsAt, buildBoneChain, createHairFollow, hairFollowDrive, hairWaveShare, headDiffFiles,
  isLongHairLayer, isManeLayer, isMistLayer, mistDrive, parseRigMeta,
  rigMoodFromExpression, rootPin, skinMaterialOf, skinPairDrive, skinPoint, solveBones,
  standeeRigFolder, standeeRigId, stepHairFollow, wingLiftSign,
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
    expect(nereion.zOrder.map(layer => layer.id)).toEqual(['coatBack', 'coatLeft', 'coatRight', 'body', 'earLeft', 'head']);
    expect(nereion.pivots.earRight).toBeUndefined();
    expect(boneChainFor(nereion, 'coatLeft')?.joints.length).toBe(5);
    expect(boneChainFor(nereion, 'coatBack')?.joints.length).toBe(5);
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
    expect(kamui.zOrder.map(layer => layer.id)).toEqual(['maneBack', 'mane', 'coatBack', 'coatLeft', 'coatRight', 'body', 'earLeft', 'earRight', 'head']);
    expect(boneChainFor(kamui, 'mane')?.joints.length).toBe(5);
    expect(boneChainFor(kamui, 'maneBack')?.joints.length).toBe(5);
    expect(boneChainFor(kamui, 'coatLeft')?.joints.length).toBe(5);
    expect(boneChainFor(kamui, 'coatBack')?.joints.length).toBe(5);
    const kyle = parseRigMeta(JSON.parse(readFileSync(new URL('../../art/review/rigs/19-monster/rig-meta.json', import.meta.url), 'utf8')));
    expect(kyle.zOrder.map(layer => layer.id)).toEqual(['wingLeft', 'wingRight', 'coatBack', 'coatLeft', 'coatRight', 'body', 'togaFront', 'head']);
    expect(boneChainFor(kyle, 'wingLeft')?.mesh.x0).toBeLessThanOrEqual(13);
    expect(boneChainFor(kyle, 'wingRight')?.mesh.x1).toBeGreaterThanOrEqual(863);
    expect(boneChainFor(kyle, 'coatLeft')?.joints.length).toBe(5);
    expect(boneChainFor(kyle, 'coatRight')?.joints.length).toBe(5);
    expect(boneChainFor(kyle, 'coatBack')?.joints.length).toBe(4);
    expect(boneChainFor(kyle, 'togaFront')?.joints.length).toBe(4);
    expect(skinMaterialOf('wingLeft')).toBe('wing');
    expect(skinMaterialOf('togaFront')).toBe('cloth');
  });
});

describe('monster rig material audit', () => {
  const ids = Array.from({ length: 20 }, (_, index) => `${index + 1}-monster`);
  const genuineTails = new Set(['1-monster', '7-monster', '9-monster']);

  it('keeps tailBones only on 卢坎, 不知火, and 维斯珀', () => {
    for (const id of ids) {
      const raw = JSON.parse(readFileSync(new URL(`../../art/review/rigs/${id}/rig-meta.json`, import.meta.url), 'utf8')) as {
        zOrder: { id: string }[];
        bones?: Record<string, unknown>;
        tailBones?: unknown;
      };
      const layerIds = raw.zOrder.map(layer => layer.id);
      const boneIds = Object.keys(raw.bones ?? {});
      if (genuineTails.has(id)) {
        expect(layerIds).toContain('tail');
        expect(raw.tailBones).toBeTruthy();
      } else {
        expect(layerIds).not.toContain('tail');
        expect(raw.tailBones).toBeUndefined();
        expect(boneIds).not.toContain('tail');
      }
      for (const layerId of [...layerIds, ...boneIds]) {
        if (layerId === 'tail') continue;
        expect(skinMaterialOf(layerId)).not.toBe('tail');
      }
    }
  });

  it('classifies cloth, wings, mist, and paired sides without treating them as tails', () => {
    expect(skinMaterialOf('coatLeft')).toBe('cloth');
    expect(skinMaterialOf('coatBack')).toBe('cloth');
    expect(skinMaterialOf('coatBack')).not.toBe('tail');
    expect(skinMaterialOf('cape')).toBe('cape');
    expect(skinMaterialOf('capeBack')).toBe('cape');
    expect(skinMaterialOf('wingLeft')).toBe('wing');
    expect(skinMaterialOf('bandages')).toBe('light');
    expect(isMistLayer('hairBack')).toBe(true);
    expect(isMistLayer('mane')).toBe(true);
    expect(isMistLayer('maneBack')).toBe(true);
    expect(isLongHairLayer('hairBack')).toBe(true);
    expect(isLongHairLayer('mane')).toBe(true);
    expect(isLongHairLayer('maneBack')).toBe(true);
    expect(isLongHairLayer('crownBack')).toBe(false);
    expect(isManeLayer('maneBack')).toBe(true);
    expect(skinMaterialOf('hairBack')).toBe('mist');
    expect(skinMaterialOf('mane')).toBe('mist');
    expect(skinMaterialOf('maneBack')).toBe('mist');
    expect(skinMaterialOf('maneBack')).not.toBe('tail');
    expect(mistDrive('mane').phase).not.toBe(mistDrive('maneBack').phase);
    expect(mistDrive('maneBack').amp).toBeLessThanOrEqual(mistDrive('mane').amp);
    expect(mistDrive('mane').amp).toBeLessThan(0.5);
    expect(skinPairDrive('maneBack').phase).toBeGreaterThan(skinPairDrive('mane').phase);
    expect(wingLiftSign('wingLeft')).toBe(1);
    expect(wingLiftSign('wingRight')).toBe(-1);
    expect(skinPairDrive('coatLeft').freqMul).toBe(1);
    expect(skinPairDrive('coatRight').freqMul).toBe(0.83);
    expect(skinPairDrive('coatRight').phase).toBeGreaterThan(1.1);
    expect(skinPairDrive('coatRight').phase).toBeLessThan(1.7);
    expect(skinPairDrive('coatBack').phase).toBeGreaterThan(skinPairDrive('coatLeft').phase);
    expect(skinPairDrive('coatBack').phase).toBeLessThan(skinPairDrive('coatRight').phase);
    expect(skinPairDrive('coatBack').ampMul).toBeLessThan(skinPairDrive('coatLeft').ampMul);
    expect(skinPairDrive('coatBack').ampMul).toBeLessThan(0.8);
  });

  it('finds long head-attached hair only on 塞莱斯特 and 卡穆伊', () => {
    const found: string[] = [];
    for (const id of ids) {
      const raw = JSON.parse(readFileSync(new URL(`../../art/review/rigs/${id}/rig-meta.json`, import.meta.url), 'utf8')) as {
        zOrder: { id: string }[];
      };
      for (const layer of raw.zOrder) {
        if (isLongHairLayer(layer.id)) found.push(`${id}:${layer.id}`);
      }
    }
    expect(found).toEqual(['17-monster:hairBack', '18-monster:maneBack', '18-monster:mane']);
  });
});

describe('head-coupled flowing hair', () => {
  it('lags a sudden tilt, then settles toward the head', () => {
    const hair = createHairFollow();
    stepHairFollow(hair, 0, 0, 0.016, 8.6, 0.7);
    const target = 12 * Math.PI / 180;
    stepHairFollow(hair, target, -4, 0.016, 8.6, 0.7);
    expect(hair.rot).toBeLessThan(target * 0.55);
    expect(hair.dy).toBeGreaterThan(-4);
    for (let i = 0; i < 90; i++) stepHairFollow(hair, target, -4, 0.016, 8.6, 0.7);
    expect(Math.abs(hair.rot - target)).toBeLessThan(0.01);
    expect(Math.abs(hair.dy + 4)).toBeLessThan(0.08);
  });

  it('gives 卡穆伊 layered manes distinct lag, and keeps the wave quiet at the root', () => {
    expect(hairFollowDrive('mane').phase).not.toBe(hairFollowDrive('maneBack').phase);
    expect(hairFollowDrive('maneBack').omegaN).toBeLessThan(hairFollowDrive('mane').omegaN);
    expect(hairFollowDrive('maneBack').lagGain).toBeGreaterThan(hairFollowDrive('mane').lagGain);
    expect(hairFollowDrive('hairBack').waveDeg).toBeLessThan(hairFollowDrive('mane').waveDeg);
    expect(hairWaveShare(0)).toBe(0);
    expect(hairWaveShare(0.5)).toBeGreaterThan(0.1);
    expect(hairWaveShare(1)).toBeGreaterThan(hairWaveShare(0.5));
  });
});
