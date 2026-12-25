import { describe, expect, it } from 'vitest';
import { LEVELS } from '../levels';
import { FORMAL_CG_IN_GAME, formalCgFile, hasFormalCg, hasFormalCgReward, scenePlate, stageCgPath } from './art';
import { cgVariantAt, parseScript } from './script';
import { chapterById } from './story';

describe('formal chapter CGs', () => {
  it('keeps live-game plates on placeholders while formal CGs stay review-only', () => {
    expect(FORMAL_CG_IN_GAME).toEqual([]);
    expect(stageCgPath(1, 'meet')).toBe(LEVELS[0].restored);
    expect(stageCgPath(1, 'gift')).toBe(LEVELS[0].rewardNinety);
    expect(stageCgPath(1, 'hidden')).toBe(LEVELS[0].rewardPerfect);
    expect(stageCgPath(1, 'hidden', false, 2)).toBe(LEVELS[0].rewardPerfect);
    expect(stageCgPath(1, 'meet', true)).toBe('monster/1/restored.webp');
    expect(stageCgPath(1, 'gift', true, 2)).toBe('monster/1/ninety.webp');
    expect(stageCgPath(1, 'hidden', true, 2)).toBe('monster/1/perfect.webp');
    expect(stageCgPath(2, 'meet')).toBe(LEVELS[1].restored);
    expect(stageCgPath(2, 'gift', true)).toBe('monster/2/ninety.webp');
    expect(stageCgPath(2, 'hidden', true, 2)).toBe('monster/2/perfect.webp');
    expect(stageCgPath(3, 'meet')).toBe(LEVELS[2].restored);
    expect(stageCgPath(3, 'gift', true)).toBe('monster/3/ninety.webp');
    expect(stageCgPath(3, 'hidden', true, 2)).toBe('monster/3/perfect.webp');
    expect(stageCgPath(4, 'meet')).toBe(LEVELS[3].restored);
    expect(stageCgPath(4, 'gift', true)).toBe('monster/4/ninety.webp');
    expect(stageCgPath(4, 'hidden', true, 2)).toBe('monster/4/perfect.webp');
    expect(stageCgPath(5, 'meet')).toBe(LEVELS[4].restored);
    expect(stageCgPath(5, 'gift', true)).toBe('monster/5/ninety.webp');
    expect(stageCgPath(5, 'hidden', true, 2)).toBe('monster/5/perfect.webp');
    expect(stageCgPath(6, 'meet')).toBe(LEVELS[5].restored);
    expect(stageCgPath(6, 'gift', true)).toBe('monster/6/ninety.webp');
    expect(stageCgPath(6, 'hidden', true, 2)).toBe('monster/6/perfect.webp');
    expect(stageCgPath(7, 'meet')).toBe(LEVELS[6].restored);
    expect(stageCgPath(7, 'gift', true)).toBe('monster/7/ninety.webp');
    expect(stageCgPath(7, 'hidden', true, 2)).toBe('monster/7/perfect.webp');
    expect(stageCgPath(8, 'meet')).toBe(LEVELS[7].restored);
    expect(stageCgPath(8, 'gift', true)).toBe('monster/8/ninety.webp');
    expect(stageCgPath(8, 'hidden', true, 2)).toBe('monster/8/perfect.webp');
    expect(stageCgPath(9, 'meet')).toBe(LEVELS[8].restored);
    expect(stageCgPath(9, 'gift', true)).toBe('monster/9/ninety.webp');
    expect(stageCgPath(9, 'hidden', true, 2)).toBe('monster/9/perfect.webp');
    expect(stageCgPath(11, 'meet')).toBe(LEVELS[10].restored);
    expect(stageCgPath(11, 'gift', true)).toBe('monster/11/ninety.webp');
    expect(stageCgPath(11, 'hidden', true, 2)).toBe('monster/11/perfect.webp');
    expect(stageCgPath(12, 'meet')).toBe(LEVELS[11].restored);
    expect(stageCgPath(12, 'gift', true)).toBe('monster/12/ninety.webp');
    expect(stageCgPath(12, 'hidden', true, 2)).toBe('monster/12/perfect.webp');
    expect(stageCgPath(13, 'meet')).toBe(LEVELS[12].restored);
    expect(stageCgPath(13, 'gift', true)).toBe('monster/13/ninety.webp');
    expect(stageCgPath(13, 'hidden', true, 2)).toBe('monster/13/perfect.webp');
    expect(stageCgPath(10, 'meet')).toBe(LEVELS[9].restored);
    expect(stageCgPath(10, 'gift', true)).toBe('monster/10/ninety.webp');
    expect(stageCgPath(10, 'hidden', true, 2)).toBe('monster/10/perfect.webp');
    expect(stageCgPath(14, 'meet')).toBe(LEVELS[13].restored);
    expect(stageCgPath(14, 'gift', true)).toBe('monster/14/ninety.webp');
    expect(stageCgPath(14, 'hidden', true, 2)).toBe('monster/14/perfect.webp');
    expect(stageCgPath(15, 'meet')).toBe(LEVELS[14].restored);
    expect(stageCgPath(15, 'gift', true)).toBe('monster/15/ninety.webp');
    expect(stageCgPath(15, 'hidden', true, 2)).toBe('monster/15/perfect.webp');
    expect(stageCgPath(16, 'meet')).toBe(LEVELS[15].restored);
    expect(stageCgPath(16, 'gift', true)).toBe('monster/16/ninety.webp');
    expect(stageCgPath(16, 'hidden', true, 2)).toBe('monster/16/perfect.webp');
    expect(stageCgPath(17, 'meet')).toBe(LEVELS[16].restored);
    expect(stageCgPath(17, 'gift', true)).toBe('monster/17/ninety.webp');
    expect(stageCgPath(17, 'hidden', true, 2)).toBe('monster/17/perfect.webp');
    expect(stageCgPath(18, 'meet')).toBe(LEVELS[17].restored);
    expect(stageCgPath(18, 'gift', true)).toBe('monster/18/ninety.webp');
    expect(stageCgPath(18, 'hidden', true, 2)).toBe('monster/18/perfect.webp');
    expect(stageCgPath(19, 'meet')).toBe(LEVELS[18].restored);
    expect(stageCgPath(19, 'gift', true)).toBe('monster/19/ninety.webp');
    expect(stageCgPath(19, 'hidden', true, 2)).toBe('monster/19/perfect.webp');
    expect(stageCgPath(20, 'meet')).toBe(LEVELS[19].restored);
    expect(stageCgPath(20, 'gift', true)).toBe('monster/20/ninety.webp');
    expect(stageCgPath(20, 'hidden')).toBe(LEVELS[19].rewardPerfect);
    expect(stageCgPath(20, 'hidden', true, 2)).toBe('monster/20/perfect.webp');
  });

  it('still names the Chapter 1–20 monster-form review plates', () => {
    for (const chapter of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20] as const) {
      expect(formalCgFile(chapter, 'meet')).toBe(`cg/${chapter}/meet-monster.webp`);
      expect(formalCgFile(chapter, 'meet', 2)).toBe(`cg/${chapter}/meet-monster-diff.webp`);
      expect(formalCgFile(chapter, 'gift')).toBe(`cg/${chapter}/gift-monster.webp`);
      expect(formalCgFile(chapter, 'gift', 2)).toBe(`cg/${chapter}/gift-monster-diff.webp`);
      expect(formalCgFile(chapter, 'hidden')).toBe(`cg/${chapter}/hidden-monster.webp`);
      expect(formalCgFile(chapter, 'hidden', 2)).toBe(`cg/${chapter}/hidden-monster-diff.webp`);
    }
    expect(formalCgFile(21, 'meet')).toBeNull();
  });

  it('does not mark any live-game scene or gallery reward as a formal CG', () => {
    expect(hasFormalCg(1, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(1, 'giftClear', 'monster')).toBe(false);
    expect(hasFormalCg(1, 'hiddenClear', 'monster')).toBe(false);
    expect(hasFormalCg(1, 'meetClear', 'human')).toBe(false);
    expect(hasFormalCg(1, 'giftClear')).toBe(false);
    expect(hasFormalCg(1, 'hiddenClear', 'human')).toBe(false);
    expect(hasFormalCg(1, 'meet', 'monster')).toBe(false);
    expect(hasFormalCg(1, 'gift', 'monster')).toBe(false);
    expect(hasFormalCg(1, 'hidden', 'monster')).toBe(false);
    expect(hasFormalCg(2, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(3, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(3, 'giftClear', 'monster')).toBe(false);
    expect(hasFormalCg(3, 'hiddenClear', 'monster')).toBe(false);
    expect(hasFormalCg(4, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(4, 'giftClear', 'monster')).toBe(false);
    expect(hasFormalCg(4, 'hiddenClear', 'monster')).toBe(false);
    expect(hasFormalCg(5, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(5, 'giftClear', 'monster')).toBe(false);
    expect(hasFormalCg(5, 'hiddenClear', 'monster')).toBe(false);
    expect(hasFormalCg(6, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(6, 'giftClear', 'monster')).toBe(false);
    expect(hasFormalCg(6, 'hiddenClear', 'monster')).toBe(false);
    expect(hasFormalCg(7, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(7, 'giftClear', 'monster')).toBe(false);
    expect(hasFormalCg(7, 'hiddenClear', 'monster')).toBe(false);
    expect(hasFormalCg(8, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(8, 'giftClear', 'monster')).toBe(false);
    expect(hasFormalCg(8, 'hiddenClear', 'monster')).toBe(false);
    expect(hasFormalCg(9, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(9, 'giftClear', 'monster')).toBe(false);
    expect(hasFormalCg(9, 'hiddenClear', 'monster')).toBe(false);
    expect(hasFormalCg(11, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(11, 'giftClear', 'monster')).toBe(false);
    expect(hasFormalCg(11, 'hiddenClear', 'monster')).toBe(false);
    expect(hasFormalCg(12, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(12, 'giftClear', 'monster')).toBe(false);
    expect(hasFormalCg(12, 'hiddenClear', 'monster')).toBe(false);
    expect(hasFormalCg(13, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(13, 'giftClear', 'monster')).toBe(false);
    expect(hasFormalCg(13, 'hiddenClear', 'monster')).toBe(false);
    expect(hasFormalCg(10, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(10, 'giftClear', 'monster')).toBe(false);
    expect(hasFormalCg(10, 'hiddenClear', 'monster')).toBe(false);
    expect(hasFormalCg(14, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(15, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(16, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(17, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(18, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(19, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(20, 'meetClear', 'monster')).toBe(false);
    expect(hasFormalCg(20, 'giftClear', 'monster')).toBe(false);
    expect(hasFormalCg(20, 'hiddenClear', 'monster')).toBe(false);
    expect(hasFormalCgReward(1, true)).toBe(false);
    expect(hasFormalCgReward(1)).toBe(false);
    expect(hasFormalCgReward(2, true)).toBe(false);
    expect(hasFormalCgReward(3, true)).toBe(false);
    expect(hasFormalCgReward(4, true)).toBe(false);
    expect(hasFormalCgReward(5, true)).toBe(false);
    expect(hasFormalCgReward(6, true)).toBe(false);
    expect(hasFormalCgReward(7, true)).toBe(false);
    expect(hasFormalCgReward(8, true)).toBe(false);
    expect(hasFormalCgReward(9, true)).toBe(false);
    expect(hasFormalCgReward(11, true)).toBe(false);
    expect(hasFormalCgReward(12, true)).toBe(false);
    expect(hasFormalCgReward(13, true)).toBe(false);
    expect(hasFormalCgReward(10, true)).toBe(false);
    expect(hasFormalCgReward(14, true)).toBe(false);
    expect(hasFormalCgReward(15, true)).toBe(false);
    expect(hasFormalCgReward(16, true)).toBe(false);
    expect(hasFormalCgReward(17, true)).toBe(false);
    expect(hasFormalCgReward(18, true)).toBe(false);
    expect(hasFormalCgReward(19, true)).toBe(false);
    expect(hasFormalCgReward(20, true)).toBe(false);
    expect(scenePlate(1, 'meet', { text: '初见' }).background).toBe('review/backgrounds/1-bg-clear.webp');
  });

  it('keeps post-clear dialogue on the clean scene background while standees stay on', () => {
    for (const level of LEVELS) {
      for (const form of ['human', 'monster'] as const) {
        expect(scenePlate(level.id, 'meetClear', { text: '解封' }, form).background).toBe(`review/backgrounds/${level.id}-bg-clear.webp`);
        expect(scenePlate(level.id, 'giftClear', { text: '赠物' }, form, 2).background).toBe(`review/backgrounds/${level.id}-bg-clear.webp`);
        expect(scenePlate(level.id, 'hiddenClear', { text: '亲密', cgVariant: 2 }, form).background).toBe(`review/backgrounds/${level.id}-bg-boss.webp`);
        expect(scenePlate(level.id, 'meet', { text: '初见' }, form).background).toBe(`review/backgrounds/${level.id}-bg-clear.webp`);
        expect(scenePlate(level.id, 'gift', { text: '赠物' }, form).background).toBe(`review/backgrounds/${level.id}-bg-clear.webp`);
        expect(scenePlate(level.id, 'hidden', { text: '亲密' }, form).background).toBe(`review/backgrounds/${level.id}-bg-boss.webp`);
      }
    }
    expect(scenePlate(1, 'meetClear', { text: '空镜', cutout: null }).background).toBe('review/backgrounds/1-bg-clear.webp');
    expect(scenePlate(1, 'meetClear', { text: '空镜', cutout: null }).cutout).toBeNull();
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
