import { describe, expect, it } from 'vitest';
import { LEVELS } from '../levels';
import { FORMAL_CG_IN_GAME, formalCgFile, hasFormalCg, hasFormalCgReward, scenePlate, stageCgPath } from './art';
import { cgVariantAt, parseScript } from './script';
import { chapterById } from './story';

const CHAPTERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20] as const;

describe('formal chapter CGs', () => {
  it('routes live-game monster plates to the Chapter 1–20 formal CGs', () => {
    expect(FORMAL_CG_IN_GAME).toEqual([...CHAPTERS]);
    for (const chapter of CHAPTERS) {
      const level = LEVELS[chapter - 1];
      expect(stageCgPath(chapter, 'meet')).toBe(level.restored);
      expect(stageCgPath(chapter, 'gift')).toBe(level.rewardNinety);
      expect(stageCgPath(chapter, 'hidden')).toBe(level.rewardPerfect);
      expect(stageCgPath(chapter, 'hidden', false, 2)).toBe(level.rewardPerfect);
      expect(stageCgPath(chapter, 'meet', true)).toBe(`cg/${chapter}/meet-monster.webp`);
      expect(stageCgPath(chapter, 'gift', true, 2)).toBe(`cg/${chapter}/gift-monster-diff.webp`);
      expect(stageCgPath(chapter, 'hidden', true, 2)).toBe(`cg/${chapter}/hidden-monster-diff.webp`);
    }
  });

  it('still names the Chapter 1–20 monster-form review plates', () => {
    for (const chapter of CHAPTERS) {
      expect(formalCgFile(chapter, 'meet')).toBe(`cg/${chapter}/meet-monster.webp`);
      expect(formalCgFile(chapter, 'meet', 2)).toBe(`cg/${chapter}/meet-monster-diff.webp`);
      expect(formalCgFile(chapter, 'gift')).toBe(`cg/${chapter}/gift-monster.webp`);
      expect(formalCgFile(chapter, 'gift', 2)).toBe(`cg/${chapter}/gift-monster-diff.webp`);
      expect(formalCgFile(chapter, 'hidden')).toBe(`cg/${chapter}/hidden-monster.webp`);
      expect(formalCgFile(chapter, 'hidden', 2)).toBe(`cg/${chapter}/hidden-monster-diff.webp`);
    }
    expect(formalCgFile(21, 'meet')).toBeNull();
  });

  it('marks Chapter 1–20 monster-form post-clear scenes and gallery rewards as formal CGs', () => {
    for (const chapter of CHAPTERS) {
      expect(hasFormalCg(chapter, 'meetClear', 'monster')).toBe(true);
      expect(hasFormalCg(chapter, 'giftClear', 'monster')).toBe(true);
      expect(hasFormalCg(chapter, 'hiddenClear', 'monster')).toBe(true);
      expect(hasFormalCg(chapter, 'meetClear', 'human')).toBe(false);
      expect(hasFormalCg(chapter, 'giftClear')).toBe(false);
      expect(hasFormalCg(chapter, 'hiddenClear', 'human')).toBe(false);
      expect(hasFormalCg(chapter, 'meet', 'monster')).toBe(false);
      expect(hasFormalCg(chapter, 'gift', 'monster')).toBe(false);
      expect(hasFormalCg(chapter, 'hidden', 'monster')).toBe(false);
      expect(hasFormalCgReward(chapter, true)).toBe(true);
      expect(hasFormalCgReward(chapter)).toBe(false);
    }
    expect(hasFormalCg(21, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCgReward(21, true)).toBe(false);
    expect(scenePlate(1, 'meet', { text: '初见' }).background).toBe('review/backgrounds/1-bg-clear.webp');
    expect(scenePlate(1, 'meetClear', { text: '解封' }, 'monster').background).toBe('cg/1/meet-monster.webp');
    expect(scenePlate(1, 'giftClear', { text: '赠物' }, 'monster', 2).background).toBe('cg/1/gift-monster-diff.webp');
    expect(scenePlate(1, 'hiddenClear', { text: '亲密', cgVariant: 2 }, 'monster').background).toBe('cg/1/hidden-monster-diff.webp');
  });

  it('keeps opening dialogue and human-form post-clear scenes on the clean scene background', () => {
    for (const level of LEVELS) {
      expect(scenePlate(level.id, 'meetClear', { text: '解封' }, 'human').background).toBe(`review/backgrounds/${level.id}-bg-clear.webp`);
      expect(scenePlate(level.id, 'giftClear', { text: '赠物' }, 'human', 2).background).toBe(`review/backgrounds/${level.id}-bg-clear.webp`);
      expect(scenePlate(level.id, 'hiddenClear', { text: '亲密', cgVariant: 2 }, 'human').background).toBe(`review/backgrounds/${level.id}-bg-boss.webp`);
      for (const form of ['human', 'monster'] as const) {
        expect(scenePlate(level.id, 'meet', { text: '初见' }, form).background).toBe(`review/backgrounds/${level.id}-bg-clear.webp`);
        expect(scenePlate(level.id, 'gift', { text: '赠物' }, form).background).toBe(`review/backgrounds/${level.id}-bg-clear.webp`);
        expect(scenePlate(level.id, 'hidden', { text: '亲密' }, form).background).toBe(`review/backgrounds/${level.id}-bg-boss.webp`);
      }
    }
    expect(scenePlate(1, 'meetClear', { text: '空镜', cutout: null }).background).toBe('review/backgrounds/1-bg-clear.webp');
    expect(scenePlate(1, 'meetClear', { text: '空镜', cutout: null }).cutout).toBeNull();
    expect(scenePlate(1, 'meetClear', { text: '解封' }, 'monster').cutout).toBe('review/cutouts/1-monster.webp');
  });
});

describe('CG variant script state', () => {
  it('parses @cg tags and rejects unknown plates', () => {
    const lines = parseScript(`@cg 1
旁白
先看底图。

@cg 2
卢坎
再换成差分。

@cg 1
旁白
又回到底图。`);
    expect(lines.map(line => line.cgVariant)).toEqual([1, 2, 1]);
    expect(() => parseScript(`@cg 3\n旁白\n没有这张。`)).toThrow(/unknown CG variant/);
  });

  it('keeps a tagged plate sticky until the next @cg cue, including rewind', () => {
    const lines = parseScript(`@cg 1
旁白
开场。还有一句。

旁白
中间没有新标签。

@cg 2
旁白
换成差分。`);
    expect(cgVariantAt(lines, 0)).toBe(1);
    expect(cgVariantAt(lines, 1)).toBe(1);
    expect(cgVariantAt(lines, 2)).toBe(1);
    expect(cgVariantAt(lines, lines.length - 1)).toBe(2);
    expect(cgVariantAt(lines, 1)).toBe(1);
  });

  it('places chapter 1 differentials on the matching emotional beats', () => {
    const meet = chapterById(1).meetClear;
    const refuse = meet.findIndex(line => line.speaker === '沈照微' && line.text === '不行。');
    const stay = meet.findIndex(line => line.text.startsWith('印松开了，湖还是那面湖。'));
    expect(cgVariantAt(meet, 0)).toBe(1);
    expect(cgVariantAt(meet, refuse)).toBe(2);
    expect(cgVariantAt(meet, refuse - 1)).toBe(1);
    expect(cgVariantAt(meet, stay)).toBe(1);

    const gift = chapterById(1).giftClear;
    const smile = gift.findIndex(line => line.text.startsWith('他笑了一下，这次笑得很短'));
    expect(cgVariantAt(gift, 0)).toBe(1);
    expect(cgVariantAt(gift, smile)).toBe(2);
    expect(cgVariantAt(gift, smile - 1)).toBe(1);

    const hidden = chapterById(1).hiddenClear;
    const climax = hidden.findIndex(line => line.text.includes('把额头几乎抵上来'));
    expect(cgVariantAt(hidden, 0)).toBe(1);
    expect(cgVariantAt(hidden, climax)).toBe(2);
    const switched = hidden.findIndex(line => line.cgVariant === 2);
    expect(cgVariantAt(hidden, switched - 1)).toBe(1);
  });
});
