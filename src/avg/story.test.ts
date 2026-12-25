import { describe, expect, it } from 'vitest';
import { artworkRevision, LEVELS } from '../levels';
import { plateUrl, scenePlate } from './art';
import { presentLine, substituteProtagonist } from './present';
import { sceneHanCount } from './script';
import { dialogueSpansKeptWhole } from './appearance';
import { splitDialoguePreserving, splitDialogueText } from './sentences';
import { NPC_NAMES } from './names';
import { CHAPTERS, OFFICE, PROTAGONIST, chapterById } from './story';

const scenes = (chapter: typeof CHAPTERS[number]) => [
  ...chapter.meet, ...chapter.meetClear, ...chapter.gift, ...chapter.giftClear, ...chapter.hidden, ...chapter.hiddenClear,
];

describe('twenty-chapter script', () => {
  it('follows the campaign one chapter per level', () => {
    expect(CHAPTERS.map(chapter => chapter.levelId)).toEqual(LEVELS.map(level => level.id));
    expect(new Set(CHAPTERS.map(chapter => chapter.name)).size).toBe(CHAPTERS.length);
  });

  it('keeps every chapter story long enough to bridge meet, gift, and hidden beats', () => {
    for (const chapter of CHAPTERS) {
      const n = sceneHanCount(chapter.meet) + sceneHanCount(chapter.meetClear) + sceneHanCount(chapter.gift) + sceneHanCount(chapter.giftClear);
      expect(n, `${chapter.levelId} ${chapter.name} ${n}`).toBeGreaterThanOrEqual(2000);
      expect(sceneHanCount(chapter.hiddenClear), chapter.name).toBeGreaterThanOrEqual(400);
    }
  });

  it('splits each chapter at enter beats and offers short merged choices', () => {
    for (const chapter of CHAPTERS) {
      for (const opening of [chapter.meet, chapter.gift, chapter.hidden]) {
        expect(opening.at(-1)?.enter, chapter.name).toBe(true);
        expect(opening.some(line => line.enter && line !== opening.at(-1)), chapter.name).toBe(false);
      }
      for (const closing of [chapter.meetClear, chapter.giftClear, chapter.hiddenClear]) {
        expect(closing.some(line => line.enter), chapter.name).toBe(false);
      }
      const choices = [...chapter.meet, ...chapter.meetClear, ...chapter.giftClear].filter(line => line.choice);
      expect(choices.length, chapter.name).toBeGreaterThanOrEqual(2);
      for (const line of choices) {
        expect(line.choice!.length, chapter.name).toBeGreaterThanOrEqual(2);
        expect(line.choice!.length, chapter.name).toBeLessThanOrEqual(3);
        expect(line.choice!.every(option => option.reply.length > 0), chapter.name).toBe(true);
      }
      const expressed = [...chapter.meet, ...chapter.meetClear].some(line => line.expression || line.choice?.some(option => option.expression));
      expect(expressed, chapter.name).toBe(true);
    }
  });

  it('ends the hidden intimate beat in departure', () => {
    for (const chapter of CHAPTERS) {
      const ending = chapter.hiddenClear.slice(-8).map(line => line.text).join('');
      expect(ending, chapter.name).toMatch(/离开|上路/);
    }
  });

  it('names 沈照微 and composites each cutout over its plate', () => {
    expect(PROTAGONIST).toBe('沈照微');
    expect(OFFICE).toBe('巡印者');
    const firstLines = [...chapterById(1).meet, ...chapterById(1).meetClear];
    const first = firstLines.map(line => `${line.speaker ?? ''}${line.text}${line.choice?.map(option => option.reply).join('') ?? ''}`).join('');
    expect(first).toContain('沈照微');
    expect(substituteProtagonist('沈照微。巡印者。', '阿宁')).toBe('阿宁。巡印者。');
    expect(substituteProtagonist('沈照微在路上', PROTAGONIST)).toBe('沈照微在路上');
    expect(presentLine({ speaker: '沈照微', text: '沈照微把空籍摊开。', askName: true }, '阿宁')).toMatchObject({ speaker: '阿宁', text: '阿宁把空籍摊开。', askName: true });
    expect(first).toContain('卢坎');
    expect(first).toContain('不居之律');
    expect(CHAPTERS.map(chapter => chapter.name)).toEqual([...NPC_NAMES]);
    const askAt = chapterById(1).meet.findIndex(line => line.askName);
    expect(chapterById(1).meet[askAt - 2]).toMatchObject({ speaker: '卢坎', text: '路过的人也会有名字。' });
    expect(chapterById(1).meet[askAt - 1]).toMatchObject({ speaker: '卢坎', text: '你的呢？' });
    const campaign = CHAPTERS.flatMap(chapter => [chapter.name, ...scenes(chapter).flatMap(line => [line.speaker ?? '', line.text, ...line.choice?.flatMap(option => [option.label, option.reply, option.speaker ?? '']) ?? []])]).join('\n');
    for (const banned of ['阿澈', '临沙', '柯霁', '柯雊', '洛白', '赫秋', '潮生', '白绛', '霜峤', '暮衡', '烬川', '青角', '金砺', '枢', '珀炎', '夜歌', '霆川', '陨衡', '归衡', '吕西安', '希拉努伊', '奥里希梅', '薇奥莱特', '艾翁', '雅努斯', '阿南刻', 'Ahche', 'Linsha', 'Lucan', 'Menkhet', 'Oisín', 'Céleste', 'Shiranui', 'Orihime', 'Violet', 'Kosmos']) {
      expect(campaign, banned).not.toContain(banned);
    }
    expect(campaign).toContain('卢希安');
    expect(campaign).toContain('不知火');
    expect(campaign).toContain('丝络');
    expect(campaign).toContain('紫绎');
    const finaleLines = [...chapterById(20).meet, ...chapterById(20).meetClear, ...chapterById(20).giftClear];
    const finale = finaleLines.map(line => line.text).join('');
    expect(finale).toContain('科斯莫斯');
    expect(finale).toContain('沈照微');
    const boat = [...chapterById(14).meet, ...chapterById(14).meetClear, ...chapterById(14).giftClear].map(line => line.text).join('');
    expect(boat).toContain('紫藤画舫');
    expect(boat).not.toMatch(/画舸|画舟|画航|画船/);
    expect([...chapterById(11).meet, ...chapterById(11).meetClear].map(line => line.text).join('')).toContain('蜘蛛');
    const clear = scenePlate(1, 'meet', { text: '初见' });
    expect(clear).toEqual({ background: 'review/backgrounds/1-bg-clear.webp', cutout: 'review/cutouts/1-human.webp' });
    expect(scenePlate(1, 'meetClear', { text: '软', expression: 'soft' }).background).toBe('review/backgrounds/1-bg-clear.webp');
    expect(scenePlate(1, 'meetClear', { text: '软', expression: 'soft' }, 'monster').background).toBe('review/backgrounds/1-bg-clear.webp');
    expect(scenePlate(1, 'meetClear', { text: '软', expression: 'soft' }).cutout).toBe('review/expressions/1-human-mood-soft.webp');
    expect(scenePlate(1, 'meetClear', { text: '暖', expression: 'warm' }).cutout).toBe('review/expressions/1-human-mood-warm.webp');
    expect(scenePlate(1, 'hiddenClear', { text: '暖', expression: 'smile' }).cutout).toBe('review/cutouts/1-human-perfect.webp');
    expect(scenePlate(1, 'meet', { text: '紧', expression: 'tense' }).cutout).toBe('review/expressions/1-human-mood-tense.webp');
    expect(scenePlate(1, 'meet', { text: '伤', expression: 'hurt' }).cutout).toBe('review/cutouts/1-human.webp');
    expect(chapterById(1).meetClear.some(line => line.cutout === undefined)).toBe(true);
    expect(artworkRevision(clear.background)).toBe('?v=avg-bg-180');
    const namedAt = chapterById(1).meet.findIndex(line => line.askName);
    const named = chapterById(1).meet[namedAt];
    expect(named?.speaker).toBe('沈照微');
    expect(named?.text).toBe('沈照微。');
    expect(chapterById(1).meet[namedAt + 1]).toMatchObject({ speaker: '沈照微', text: '巡印者。' });
    expect(chapterById(1).meet[namedAt + 1].askName).toBeUndefined();
    expect(CHAPTERS.flatMap(scenes).filter(line => line.askName)).toHaveLength(1);
    expect(artworkRevision(clear.cutout!)).toBe('?v=avg-cutout-r2');
    expect(plateUrl(clear.cutout!)).toBe(`review/cutouts/1-human.webp${artworkRevision(clear.cutout!)}`);
    expect(scenePlate(7, 'giftClear', { text: '余韵' }).cutout).toBe('review/cutouts/7-human-ninety.webp');
    expect(scenePlate(20, 'hiddenClear', { text: '相认' }).cutout).toBe('review/cutouts/20-human-perfect.webp');
    expect(scenePlate(3, 'meetClear', { text: '空镜', cutout: null }).cutout).toBeNull();
  });

  it('keeps the player name out of narration and out of the opening before it is asked', () => {
    const opening = chapterById(1).meet;
    const askAt = opening.findIndex(line => line.askName);
    const before = opening.slice(0, askAt);
    expect(before.length).toBeGreaterThan(0);
    for (const line of before) {
      const shown = presentLine(line, '阿宁');
      const blob = [shown.speaker ?? '', shown.text, ...shown.choice?.flatMap(option => [option.speaker ?? '', option.label, option.reply]) ?? []].join('\n');
      expect(blob, line.text.slice(0, 24)).not.toContain(PROTAGONIST);
      expect(blob, line.text.slice(0, 24)).not.toContain('阿宁');
    }
    const stayed = before.findIndex(line => line.text.startsWith('我不住'));
    expect(before[stayed]).toMatchObject({ speaker: '我', text: '我不住。' });
    expect(before[stayed + 1]).toMatchObject({ speaker: '我', text: '路过这里，停一下。' });

    for (const chapter of CHAPTERS) {
      for (const line of scenes(chapter)) {
        if (!line.speaker) expect(line.text, `${chapter.levelId}`).not.toContain(PROTAGONIST);
        for (const option of line.choice ?? []) {
          if (!line.speaker) expect(option.label, chapter.name).not.toContain(PROTAGONIST);
          if (!option.speaker) expect(option.reply, chapter.name).not.toContain(PROTAGONIST);
        }
      }
    }

    const rememberedAt = chapterById(1).meet.findIndex(line => line.speaker === '卢坎' && line.text.includes(PROTAGONIST));
    expect(chapterById(1).meet.slice(rememberedAt, rememberedAt + 6).map(line => line.text)).toEqual([
      '沈照微。',
      '我嘴里不利落。',
      '可我记住了。',
      '巡印者是做什么的？',
      '盖章吗？',
      '我这儿的树不喜欢章。',
    ]);
    expect(chapterById(1).meet.slice(rememberedAt, rememberedAt + 6).every(line => line.speaker === '卢坎')).toBe(true);
    const named = chapterById(1).meet.find(line => line.askName);
    expect(presentLine(named!, '阿宁')).toMatchObject({ speaker: '阿宁', text: '阿宁。' });
    expect(presentLine({ speaker: '沈照微', text: '我是巡印者沈照微。' }, '阿宁')).toMatchObject({ speaker: '阿宁', text: '我是巡印者阿宁。' });
  });

  it('gives each full stop its own beat and leaves choices in one beat', () => {
    const main = chapterById(1).meetClear;
    const hurt = main.findIndex(line => line.text === '不是今晚这一下的伤。');
    expect(main.slice(hurt, hurt + 5).map(line => [line.speaker, line.text])).toEqual([
      ['沈照微', '不是今晚这一下的伤。'],
      ['沈照微', '是住进去才会有的那种。'],
      ['沈照微', '林子里要是还有别的说法，我没法替它作证。'],
      ['沈照微', '我只能告诉你，伤会落在把我留下来的人身上。'],
      ['沈照微', '所以我不能留。'],
    ]);
    const loosened = main.findIndex(line => line.text === '印松开了。');
    expect(main.slice(loosened, loosened + 4).map(line => line.text)).toEqual([
      '印松开了。',
      '松开的不是能留下来，只是咱们还能接着说话。',
      '卢坎的耳尖还热着，尾巴倒不抖了。',
      '他看着我，像还想再叫一遍我的名字。',
    ]);
    expect(main[loosened].speaker).toBeUndefined();
    const choice = chapterById(1).meet.find(line => line.choice);
    expect(choice?.text).toBe('狼耳偏过来，鼻尖还停在你袖口外头。卢坎把下一句让给你。');
    expect(choice?.choice?.[0].reply).toBe('你接着说。我听着，不会把这句当成留下来。');
    expect(splitDialogueText('他说「留下。天亮。」我摇头。他不说话。')).toEqual([
      '他说「留下。天亮。」我摇头。',
      '他不说话。',
    ]);
    for (const chapter of CHAPTERS) {
      const preserved = dialogueSpansKeptWhole(chapter.levelId);
      for (const line of scenes(chapter)) {
        if (line.choice) continue;
        expect(splitDialoguePreserving(line.text, preserved), line.text.slice(0, 24)).toEqual([line.text]);
      }
    }
  });
});
