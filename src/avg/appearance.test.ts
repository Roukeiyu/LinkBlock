import { describe, expect, it } from 'vitest';
import { artworkRevision } from '../levels';
import { plateUrl, scenePlate } from './art';
import { appearancePairs, applyAppearance } from './appearance';
import { advance, bookFromChapters, choose, sceneUnlocked, startPlayback, viewOf } from './engine';
import { linesOf, type SceneKind } from './script';
import { CHAPTERS } from './story';

const PLAY: readonly SceneKind[] = ['meet', 'meetClear', 'gift', 'giftClear', 'hidden', 'hiddenClear'];

function pieces(levelId: number, kinds: readonly SceneKind[]): string[] {
  const chapter = CHAPTERS.find(item => item.levelId === levelId)!;
  return kinds.flatMap(kind => linesOf(chapter, kind).flatMap(line => [
    line.text,
    ...(line.choice?.flatMap(option => [option.label, option.reply]) ?? []),
  ]));
}

/** Sentence beats are stored apart. Appearance phrases still have to match the continuous prose. */
function prose(levelId: number, kinds: readonly SceneKind[]): string {
  return pieces(levelId, kinds).join('');
}

function shown(levelId: number, form: 'human' | 'monster'): string {
  const chapter = CHAPTERS.find(item => item.levelId === levelId)!;
  return PLAY.flatMap(kind => {
    const lines = linesOf(chapter, kind);
    const rewardAt = kind === 'hiddenClear' ? lines.findIndex(line => line.cutout === 'monster' || line.cutout === 'monster-ninety' || line.cutout === 'monster-perfect') : -1;
    return (rewardAt >= 0 ? lines.slice(0, rewardAt) : lines)
      .flatMap(line => [line.text, ...(line.choice?.flatMap(option => [option.label, option.reply]) ?? [])])
      .map(text => applyAppearance(levelId, kind, text, form));
  }).join('');
}

/** Human-face or human-body phrases that must not survive a monster-form reading. */
const DROP: Record<number, readonly string[]> = {
  1: ['长发', '旧疤', '左眼旁', '草鞋', '狼耳男人', '没长那张脸', '这张脸今天还在', '赤足的狼耳', '赤着脚'],
  2: ['短发整齐', '胡须修得很干净', '赤脚', '赤足', '赤着脚', '平静的眉', '没有说完的嘴角'],
  3: ['胸口一道缝线从颈侧直落到腰带'],
  4: ['银白的头发', '短须修过', '银白的发几乎'],
  5: ['胸口是裸的', '手掌向外', '用手掌抹', '那张刻好的笑', '三角眼，弯弯的笑'],
  6: ['长而卷的头发', '那缕白发', '尖耳', '颊边', '耳尖上的水光', '锁骨', '没进掌缘', '衬衫上的水会干'],
  7: ['头发松松束成髻', '更好看'],
  8: ['卷曲的金发', '小小的冰角', '浅蓝色的胸膛', '浅蓝色的皮肤', '他赤脚', '赤脚的巨人', '赤着脚'],
  9: ['短而暗的头发', '指节却有人的谨慎'],
  10: ['黑发乱着', '短须跟着下颌', '不大的角', '小角和短须'],
  11: ['黑发垂在额侧', '黑手套', '年纪看着很轻'],
  12: ['一张人的脸', '头上没有任何角', '长发还是那样', '赤脚', '人的脸'],
  13: ['他有人的脸', '不是兽吻', '那张人的脸', '用人的脸', '仍是人的脸', '卷曲的黑发'],
  14: ['脸上没有鳞', '眼睛是圆的，人的', '仍是人的脸', '没有鳞从袖口里长出来'],
  15: ['他的手是人的手', '脸上没有铜', '褐发微卷', '浅须'],
  16: ['栗色', '长发与袍襟'],
  17: ['黑白相间的卷发', '白半面具', '他摘下面具', '卷发仍是', '卷发软下来', '没有金花', '脸露出来'],
  18: ['蓝发', '头发是亮蓝色的'],
  19: ['银紫色的长发', '银紫的头发', '他的脸安静', '一缕头发'],
  20: ['短而黑的头发', '修短的胡茬', '短发、', '短发，'],
};

const NEED: Record<number, string> = {
  1: '完整的狼首',
  2: '金色的眼睛',
  3: '脸上也有缝线',
  4: '口鼻是蝠的形状',
  5: '肋骨之间烧着火',
  6: '头颅是龙与鱼的',
  7: '头是狐的',
  8: '通身已是冰晶',
  9: '头是石像鬼的',
  10: '头是魔的骨',
  11: '蛛的头颅',
  12: '鹿的面容',
  13: '牛的头颅',
  14: '脸是蛇的',
  15: '头是铜与齿',
  16: '龙的形貌',
  17: '白面具仍是他的脸',
  18: '狼形的雷',
  19: '紫蓝的羽翼',
  20: '许多只眼睛在金盔里',
};

const PORTRAIT = new Set(['soft', 'shy', 'warm', 'tense']);

function standeeFile(levelId: number, form: 'human' | 'monster', outfit: '' | '-ninety' | '-perfect', expression?: string): string {
  if (!outfit && expression && PORTRAIT.has(expression)) return `review/expressions/${levelId}-${form}-mood-${expression}.webp`;
  return `review/cutouts/${levelId}-${form}${outfit}.webp`;
}

/** Level 17 white shirt. soft and tense have their own face; every other mood stays on the plain plate. */
function whiteShirt(form: 'human' | 'monster', expression?: string): string {
  if (expression === 'soft' || expression === 'tense') return `review/expressions/17-${form}-ninety-mood-${expression}.webp`;
  return `review/cutouts/17-${form}-ninety.webp`;
}

describe('character form plates', () => {
  it('uses monster plates for opening, main, and extra when the setting is 魔物', () => {
    expect(scenePlate(1, 'meet', { text: '初见' }, 'monster').cutout).toBe('review/cutouts/1-monster.webp');
    expect(scenePlate(1, 'meetClear', { text: '软', expression: 'soft' }, 'monster').cutout).toBe('review/expressions/1-monster-mood-soft.webp');
    expect(scenePlate(1, 'meetClear', { text: '暖', expression: 'warm' }, 'monster').cutout).toBe('review/expressions/1-monster-mood-warm.webp');
    expect(scenePlate(1, 'giftClear', { text: '余韵' }, 'monster').cutout).toBe('review/cutouts/1-monster-ninety.webp');
    expect(scenePlate(1, 'meet', { text: '紧', expression: 'tense' }, 'monster').cutout).toBe('review/expressions/1-monster-mood-tense.webp');
    expect(scenePlate(7, 'giftClear', { text: '余韵', expression: 'smile' }, 'monster').cutout).toBe('review/cutouts/7-monster-ninety.webp');
    expect(scenePlate(17, 'meetClear', { text: '侧边', cutout: 'human-ninety' }, 'monster').cutout).toBe('review/cutouts/17-monster-ninety.webp');
    expect(scenePlate(17, 'meetClear', { text: '侧边', cutout: 'human-ninety', expression: 'soft' }, 'monster').cutout).toBe('review/expressions/17-monster-ninety-mood-soft.webp');
    expect(scenePlate(17, 'meetClear', { text: '侧边', cutout: 'human-ninety', expression: 'shy' }, 'monster').cutout).toBe('review/cutouts/17-monster-ninety.webp');
    expect(scenePlate(4, 'giftClear', { text: '满', cutout: 'human-ninety', expression: 'tense' }, 'monster').cutout).toBe('review/cutouts/4-monster-ninety.webp');
  });

  it('keeps human plates for opening, main, and extra when the setting is 人形', () => {
    expect(scenePlate(1, 'meet', { text: '初见' }, 'human').cutout).toBe('review/cutouts/1-human.webp');
    expect(scenePlate(1, 'meetClear', { text: '软', expression: 'soft' }, 'human').cutout).toBe('review/expressions/1-human-mood-soft.webp');
    expect(scenePlate(1, 'meetClear', { text: '羞', expression: 'shy' }, 'human').cutout).toBe('review/expressions/1-human-mood-shy.webp');
    expect(scenePlate(7, 'giftClear', { text: '余韵' }, 'human').cutout).toBe('review/cutouts/7-human-ninety.webp');
    expect(scenePlate(17, 'meetClear', { text: '侧边', cutout: 'human-ninety' }, 'human').cutout).toBe('review/cutouts/17-human-ninety.webp');
    expect(scenePlate(17, 'meetClear', { text: '侧边', cutout: 'human-ninety', expression: 'tense' }, 'human').cutout).toBe('review/expressions/17-human-ninety-mood-tense.webp');
    expect(scenePlate(17, 'meetClear', { text: '侧边', cutout: 'human-ninety', expression: 'smile' }, 'human').cutout).toBe('review/cutouts/17-human-ninety.webp');
    expect(scenePlate(17, 'giftClear', { text: '击', cutout: 'human-perfect', expression: 'soft' }, 'human').cutout).toBe('review/cutouts/17-human-perfect.webp');
  });

  it('honors explicit @monster and @none, and does not force a human plate on main', () => {
    expect(scenePlate(3, 'meetClear', { text: '空镜', cutout: null }, 'monster').cutout).toBeNull();
    expect(scenePlate(3, 'meetClear', { text: '空镜', cutout: null }, 'human').cutout).toBeNull();
    expect(scenePlate(4, 'meetClear', { text: '相', cutout: 'monster' }, 'human').cutout).toBe('review/cutouts/4-monster.webp');
    expect(scenePlate(4, 'meet', { text: '相', cutout: 'monster-perfect' }, 'human').cutout).toBe('review/cutouts/4-monster-perfect.webp');
    expect(scenePlate(1, 'meet', { text: '伤', expression: 'hurt' }, 'human').cutout).toBe('review/cutouts/1-human.webp');
    expect(scenePlate(4, 'meet', { text: '相', cutout: 'monster-perfect', expression: 'warm' }, 'human').cutout).toBe('review/cutouts/4-monster-perfect.webp');
    expect(scenePlate(4, 'giftClear', { text: '满', cutout: 'human-perfect', expression: 'shy' }, 'monster').cutout).toBe('review/cutouts/4-monster-perfect.webp');
    expect(artworkRevision('review/expressions/1-human-mood-soft.webp')).toBe('?v=avg-expression-1');
    expect(plateUrl('review/expressions/1-human-mood-soft.webp')).toBe('review/expressions/1-human-mood-soft.webp?v=avg-expression-1');
    expect(plateUrl('review/expressions/17-human-ninety-mood-soft.webp')).toBe('review/expressions/17-human-ninety-mood-soft.webp?v=avg-expression-1');
  });

  it('follows 人形 on 魔物相认, including an authored @monster tag', () => {
    expect(scenePlate(1, 'hiddenClear', { text: '相认' }, 'human').cutout).toBe('review/cutouts/1-human-perfect.webp');
    expect(scenePlate(1, 'hiddenClear', { text: '暖', expression: 'smile' }, 'human').cutout).toBe('review/cutouts/1-human-perfect.webp');
    expect(scenePlate(1, 'hiddenClear', { text: '软', expression: 'soft' }, 'human').cutout).toBe('review/cutouts/1-human-perfect.webp');
    expect(scenePlate(1, 'hiddenClear', { text: '软', expression: 'soft' }, 'monster').cutout).toBe('review/cutouts/1-monster-perfect.webp');
    expect(scenePlate(17, 'hiddenClear', { text: '相', cutout: 'monster-ninety' }, 'human').cutout).toBe('review/cutouts/17-human-ninety.webp');
    expect(scenePlate(17, 'hiddenClear', { text: '相', cutout: 'monster-perfect', expression: 'soft' }, 'human').cutout).toBe('review/cutouts/17-human-perfect.webp');
    expect(scenePlate(20, 'hiddenClear', { text: '相认' }, 'monster').cutout).toBe('review/cutouts/20-monster-perfect.webp');
    for (const chapter of CHAPTERS) {
      for (const line of linesOf(chapter, 'hiddenClear')) {
        const human = scenePlate(chapter.levelId, 'hiddenClear', line, 'human').cutout;
        const monster = scenePlate(chapter.levelId, 'hiddenClear', line, 'monster').cutout;
        if (line.cutout == null) continue;
        const outfit = line.cutout.includes('perfect') ? '-perfect' : line.cutout.includes('ninety') ? '-ninety' : '';
        expect(human, `${chapter.levelId} ${line.text.slice(0, 16)}`).toBe(standeeFile(chapter.levelId, 'human', outfit, line.expression));
        expect(monster, `${chapter.levelId} ${line.text.slice(0, 16)}`).toBe(standeeFile(chapter.levelId, 'monster', outfit, line.expression));
      }
    }
    const moons = linesOf(CHAPTERS.find(item => item.levelId === 5)!, 'hiddenClear').find(line => line.text === '天上有两轮月亮。');
    expect(moons?.cutout).toBe('monster');
    expect(scenePlate(5, 'hiddenClear', moons!, 'human').cutout).toBe('review/cutouts/5-human.webp');
    expect(scenePlate(5, 'hiddenClear', moons!, 'monster').cutout).toBe('review/cutouts/5-monster.webp');
  });
});

/** First sentence of the 满血余韵 beat where the ninety standee comes in, then stays. */
const EXTRA_CLIMAX: Record<number, string> = {
  1: '我站着。',
  2: '我停在荫外。',
  3: '我走近，停在链子碰得到的距离。',
  4: '他走近，停在红宝石会碰到衣襟的距离。',
  5: '他走到马肩旁边',
  6: '我站在他身侧',
  7: '我看着那只停住的手',
  8: '他说得仍旧少。',
  9: '钟在远处蓄着力',
  10: '他们站在柱边的火盆旁。',
  11: '他们并肩站到雕花窗前。',
  12: '他们在小桥上站了一小会儿。',
  13: '他们沿着柱廊走到红帘边上。',
  14: '莲灯的光铺在敞开的袍上。',
  15: '小齿轮转到他肩侧',
  16: '你要是脱靴',
  17: '你要是在暗里再站一会儿',
  18: '云在脚下翻。',
  19: '两个人听了一会儿柱间的风。',
  20: '炉火把两个人的影子投在石地上',
};

describe('level 17 white shirt survives the unsealing moods', () => {
  it('keeps the ninety outfit on the coat-off speech and the tense and soft narration', () => {
    const chapter = CHAPTERS.find(item => item.levelId === 17)!;
    const seen = chapter.meet.filter(line => line.text.startsWith('看清楚'));
    expect(seen.length).toBeGreaterThan(0);
    for (const line of seen) expect(line.cutout).toBe('human-ninety');
    const tense = chapter.meet.filter(line => line.expression === 'tense');
    expect(tense.length).toBeGreaterThan(0);
    expect(tense.at(-1)?.enter).toBe(true);
    for (const line of tense) {
      expect(line.cutout).toBe('human-ninety');
      expect(scenePlate(17, 'meet', line, 'human').cutout).toBe(whiteShirt('human', line.expression));
      expect(scenePlate(17, 'meet', line, 'monster').cutout).toBe(whiteShirt('monster', line.expression));
    }
    const soft: typeof chapter.meetClear = [];
    for (const line of chapter.meetClear) {
      if (line.expression !== 'soft') break;
      soft.push(line);
    }
    expect(soft[0]?.text.startsWith('空椅子还空着')).toBe(true);
    for (const line of soft) {
      expect(line.cutout).toBe('human-ninety');
      expect(scenePlate(17, 'meetClear', line, 'human').cutout).toBe(whiteShirt('human', line.expression));
      expect(scenePlate(17, 'meetClear', line, 'monster').cutout).toBe(whiteShirt('monster', line.expression));
    }
    expect(chapter.meet.some(line => line.text.startsWith('他摘下面具') && line.cutout === 'human-ninety')).toBe(true);
  });

  it('keeps the white shirt from the coat coming off through the end of 通关解封, including the choice', () => {
    const chapter = CHAPTERS.find(item => item.levelId === 17)!;
    const coat = chapter.meet.findIndex(line => line.text.startsWith('他摘下面具'));
    expect(coat).toBeGreaterThan(0);
    expect(chapter.meet[coat - 1].cutout).not.toBe('human-ninety');
    const worn = [...chapter.meet.slice(coat), ...chapter.meetClear, ...chapter.giftClear].filter(line => line.cutout === 'human-ninety' || chapter.meet.slice(coat).includes(line));
    expect(worn.some(line => line.text.startsWith('我离开池座'))).toBe(true);
    expect([...chapter.meetClear, ...chapter.giftClear].some(line => line.text.includes('雷纹天城'))).toBe(true);
    for (const line of worn) {
      expect(line.cutout, line.text.slice(0, 24)).toBe('human-ninety');
      expect(scenePlate(17, 'meetClear', line, 'human').cutout, line.text.slice(0, 24)).toBe(whiteShirt('human', line.expression));
      expect(scenePlate(17, 'meetClear', line, 'monster').cutout, line.text.slice(0, 24)).toBe(whiteShirt('monster', line.expression));
    }
    const book = bookFromChapters(CHAPTERS);
    let state = startPlayback([{ levelId: 17, kind: 'meetClear' }]);
    for (let step = 0; step < 80 && !viewOf(state, book)?.waitingChoice; step++) {
      const next = advance(state, book);
      expect(next.needsChoice).toBe(false);
      state = next.state;
    }
    const prompt = viewOf(state, book);
    expect(prompt?.waitingChoice).toBe(true);
    expect(prompt?.line.text).toContain('印收成空白以后');
    expect(scenePlate(17, 'meetClear', prompt!.line, 'human').cutout).toBe('review/cutouts/17-human-ninety.webp');
    const stayed = viewOf(choose(state, book, 0), book);
    expect(stayed?.line.text).toContain('不居之律还在');
    expect(scenePlate(17, 'meetClear', stayed!.line, 'human').cutout).toBe('review/cutouts/17-human-ninety.webp');
    expect(scenePlate(17, 'meetClear', stayed!.line, 'monster').cutout).toBe('review/cutouts/17-monster-ninety.webp');
    const reply = viewOf(choose(state, book, 1), book);
    expect(reply?.line).toMatchObject({ text: '想留下，我听见了。走吧，我不拦。挽留是台上的事，我下班了。', expression: 'soft', cutout: 'human-ninety' });
    expect(scenePlate(17, 'meetClear', reply!.line, 'human').cutout).toBe('review/expressions/17-human-ninety-mood-soft.webp');
    expect(scenePlate(17, 'meetClear', reply!.line, 'monster').cutout).toBe('review/expressions/17-monster-ninety-mood-soft.webp');
    const otherChapters = CHAPTERS.filter(item => item.levelId !== 17);
    for (const other of otherChapters) {
      for (const line of [...other.meet, ...other.meetClear]) {
        expect(line.cutout, `${other.levelId} ${line.text.slice(0, 16)}`).not.toBe('human-ninety');
      }
    }
  });
});

describe('full-health standee waits for the extra climax', () => {
  it('keeps opening and main on the normal outfit, including mood lines', () => {
    for (const chapter of CHAPTERS) {
      for (const kind of ['meet', 'meetClear'] as const) {
        for (const line of linesOf(chapter, kind)) {
          const human = scenePlate(chapter.levelId, kind, line, 'human').cutout;
          const monster = scenePlate(chapter.levelId, kind, line, 'monster').cutout;
          if (line.cutout === 'human-ninety') {
            expect(chapter.levelId, line.text.slice(0, 16)).toBe(17);
            expect(human, line.text.slice(0, 16)).toBe(whiteShirt('human', line.expression));
            expect(monster, line.text.slice(0, 16)).toBe(whiteShirt('monster', line.expression));
            continue;
          }
          expect(line.cutout, `${chapter.levelId} ${kind} ${line.text.slice(0, 16)}`).not.toBe('human-ninety');
          expect(line.cutout, `${chapter.levelId} ${kind}`).not.toBe('monster-ninety');
          expect(line.cutout, `${chapter.levelId} ${kind}`).not.toBe('human-perfect');
          expect(line.cutout, `${chapter.levelId} ${kind}`).not.toBe('monster-perfect');
          if (line.cutout === null) {
            expect(human).toBeNull();
            expect(monster).toBeNull();
            continue;
          }
          if (line.cutout === 'monster' || line.cutout === 'monster-perfect') {
            const outfit = line.cutout === 'monster-perfect' ? '-perfect' : '';
            const file = standeeFile(chapter.levelId, 'monster', outfit, line.expression);
            expect(human).toBe(file);
            expect(monster).toBe(file);
            continue;
          }
          expect(human, line.text.slice(0, 16)).toBe(standeeFile(chapter.levelId, 'human', '', line.expression));
          expect(monster, line.text.slice(0, 16)).toBe(standeeFile(chapter.levelId, 'monster', '', line.expression));
        }
      }
    }
  });

  it('switches each 满血余韵 to the ninety standee at its climax and keeps it', () => {
    for (const chapter of CHAPTERS) {
      const extra = linesOf(chapter, 'hiddenClear');
      const first = extra.findIndex(line => line.cutout === 'human-ninety');
      expect(first, chapter.name).toBeGreaterThan(0);
      expect(extra[first].text.startsWith(EXTRA_CLIMAX[chapter.levelId]), extra[first].text.slice(0, 24)).toBe(true);
      const rewardAt = extra.findIndex(line => line.cutout === 'monster' || line.cutout === 'monster-perfect' || line.cutout === 'monster-ninety');
      for (const [index, line] of extra.entries()) {
        if (rewardAt >= 0 && index >= rewardAt) break;
        if (index >= first && line.cutout !== 'human-ninety' && line.cutout !== 'monster-ninety') continue;
        const human = scenePlate(chapter.levelId, 'hiddenClear', line, 'human').cutout;
        const monster = scenePlate(chapter.levelId, 'hiddenClear', line, 'monster').cutout;
        const outfit = index < first ? '-perfect' : '-ninety';
        expect(human, `${chapter.name} ${index}`).toBe(standeeFile(chapter.levelId, 'human', outfit, line.expression));
        expect(monster, `${chapter.name} ${index}`).toBe(standeeFile(chapter.levelId, 'monster', outfit, line.expression));
      }
    }
  });
});

describe('reward unlock stays on perfect', () => {
  it('does not unlock 魔物相认 from the character-form setting', () => {
    expect(sceneUnlocked({ clear: true, ninety: true, perfect: false }, 'hiddenClear')).toBe(false);
    expect(sceneUnlocked({ clear: true, ninety: false, perfect: false }, 'hiddenClear')).toBe(false);
    expect(sceneUnlocked({ clear: false, ninety: false, perfect: false }, 'meetClear')).toBe(false);
    expect(sceneUnlocked({ clear: true, ninety: true, perfect: true }, 'hiddenClear')).toBe(true);
    expect(sceneUnlocked({ clear: false, ninety: false, perfect: true }, 'hiddenClear')).toBe(true);
  });
});

const OLD_NAMES = ['阿澈', '临沙', '柯霁', '洛白', '赫秋', '潮生', '白绛', '霜峤', '暮衡', '烬川', '青角', '金砺', '珀炎', '夜歌', '霆川', '陨衡', '归衡', '吕西安', '希拉努伊', '艾翁'];

describe('appearance variants', () => {
  it('keeps the player hand when the wolf pendant is shared', () => {
    const swapped = applyAppearance(1, 'meet', '吊坠夹在两只手里，他没有抽开。', 'monster');
    expect(swapped).toBe('吊坠夹在爪与手里，他没有抽开。');
    expect(swapped).not.toContain('两只爪');
  });

  it('switches opening, main, and extra wording with the setting and leaves 魔物相认 unchanged', () => {
    for (const chapter of CHAPTERS) {
      const human = shown(chapter.levelId, 'human');
      const monster = shown(chapter.levelId, 'monster');
      expect(human, chapter.name).toBe(shown(chapter.levelId, 'human'));
      expect(human.length, chapter.name).toBeGreaterThan(100);
      expect(monster, chapter.name).not.toBe(human);
      expect(monster, chapter.name).toContain(NEED[chapter.levelId]);
      for (const name of OLD_NAMES) expect(monster, `${chapter.name} ${name}`).not.toContain(name);
      for (const phrase of DROP[chapter.levelId]) {
        expect(human, `${chapter.name} source ${phrase}`).toContain(phrase);
        expect(monster, `${chapter.name} monster ${phrase}`).not.toContain(phrase);
      }
      for (const [from] of appearancePairs(chapter.levelId)) {
        expect(human, `${chapter.name} missing ${from.slice(0, 24)}`).toContain(from);
      }
      const reward = prose(chapter.levelId, ['hiddenClear']);
      expect(reward.length, chapter.name).toBeGreaterThan(0);
    }
  });

  it('refers to the player as 我 in both forms and keeps the wording pairs aligned', () => {
    for (const chapter of CHAPTERS) {
      for (const kind of PLAY) {
        for (const line of linesOf(chapter, kind)) {
          if (line.speaker) continue;
          const monster = applyAppearance(chapter.levelId, kind, line.text, 'monster');
          expect(line.text, `${chapter.levelId} ${kind}`).not.toContain('沈照微');
          expect(monster, `${chapter.levelId} ${kind} monster`).not.toContain('沈照微');
          expect(monster, `${chapter.levelId} ${kind}`).not.toContain('阿宁');
        }
      }
      for (const [from, to] of appearancePairs(chapter.levelId)) {
        expect(from, chapter.name).not.toContain('沈照微');
        expect(to, `${chapter.name} monster`).not.toContain('沈照微');
      }
    }
    const wolf = linesOf(CHAPTERS[0], 'meet').find(line => line.text.includes('长发又深又乱'))!;
    expect(applyAppearance(1, 'meet', wolf.text, 'monster')).toContain('完整的狼首');
    expect(applyAppearance(1, 'meet', wolf.text, 'monster')).toContain('黄眼睛');
    expect(applyAppearance(1, 'meet', wolf.text, 'human')).toBe(wolf.text);
    const step = linesOf(CHAPTERS[0], 'meet').find(line => line.text.includes('三步'))!;
    expect(step.text).toContain('他在离我三步的地方停下');
    expect(applyAppearance(1, 'meet', step.text, 'human')).toBe(step.text);
  });
});
