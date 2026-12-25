// The game tsconfig does not include Node types; vitest still runs this file in Node.
// @ts-expect-error node builtin is available to the test runner
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEVELS, artworkRevision } from '../levels';
import { PROTAGONIST_CUTOUT, scenePlate, spokenCutout } from './art';
import { presentLine } from './present';
import { CHAPTERS, chapterById } from './story';
import { chapterTip } from './chapter-gate';
import { JOURNAL_UNKNOWN, journalCardTitle, journalHeading, journalPlaceKnown, journalSectionViews, lineVoice, speechSide } from './view';

describe('avg stage presentation', () => {
  it('fills the view with a cover plate and overlays the dialogue', () => {
    const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.avg-stage\{[^}]*position:absolute[^}]*inset:0/);
    expect(css).toMatch(/#avg-bg,#avg-bg-next\{[^}]*object-fit:cover/);
    expect(css).toMatch(/#avg-bg\{[^}]*opacity 320ms ease-out/);
    expect(css).toMatch(/\.avg\.is-formal-cg \.avg-plate\{[^}]*avg-cg-drift/);
    expect(css).toMatch(/@keyframes avg-cg-drift/);
    expect(css).toMatch(/\.avg-figure-slot\{[^}]*bottom:0/);
    expect(css).toMatch(/\.avg-figure-slot\.is-right\{[^}]*left:auto[^}]*right:0/);
    expect(css).toMatch(/\.avg-figure-slot\.is-center\{[^}]*left:50%/);
    expect(css).toMatch(/\.avg-figure-slot\.is-left\{[^}]*left:0/);
    expect(css).toMatch(/\.avg-figure-slot\.is-dim\{[^}]*brightness\(0\.55\)/);
    expect(css).toMatch(/\.avg-figure-slot\{[^}]*opacity 320ms ease-out/);
    expect(css).not.toMatch(/\.avg:has\(\.avg-panel\.is-player\) #avg-figure\{[^}]*brightness/);
    expect(css).not.toMatch(/@keyframes avg-breathe/);
    expect(css).not.toMatch(/@keyframes avg-speak/);
    expect(css).not.toMatch(/animation:avg-breathe/);
    expect(css).toMatch(/\.avg-figure-canvas\{[^}]*drop-shadow\(0 18px 22px #0006\)/);
    expect(css).toMatch(/\.avg-figure-slot\.is-left/);
    expect(css).toMatch(/@media\(min-width:621px\) and \(min-height:561px\),\(orientation:landscape\) and \(max-height:560px\)\{[\s\S]*?\.avg-figure-slot\{[^}]*height:128%/);
    expect(css).toMatch(/#avg-figure,#avg-player\{[^}]*object-position:top center/);
    expect(css).toMatch(/@media\(max-width:620px\) and \(orientation:portrait\)\{[\s\S]*?\.avg-figure-slot\.is-right\{[^}]*translateX\(18%\)/);
    expect(css).toMatch(/@media\(max-width:620px\) and \(orientation:portrait\)\{[\s\S]*?translateX\(-24%\)/);
    expect(css).toMatch(/@media\(prefers-reduced-motion:reduce\)\{\s*\.avg-figure-motion,\.avg-figure-canvas\{[^}]*animation:none/);
    expect(css).toMatch(/@media\(prefers-reduced-motion:reduce\)\{[\s\S]*?\.avg-figure-slot\{[^}]*transition:none/);
    expect(css).toMatch(/\.avg-untyped\{[^}]*color:transparent/);
    expect(css).toMatch(/\.avg-dock\{[^}]*position:absolute/);
    expect(css).toMatch(/\.avg\.is-text-hidden \.avg-dock[^{]*\{[^}]*visibility:hidden/);
    expect(css).toMatch(/@media\(max-width:620px\) and \(orientation:portrait\)\{[\s\S]*?#avg-bg,#avg-bg-next\{[^}]*object-fit:cover/);
    expect(css).toMatch(/@media\(min-width:621px\) and \(min-height:561px\)\{[\s\S]*?#app\{[^}]*aspect-ratio:16\/9/);
    expect(css).toMatch(/@media\(min-width:621px\) and \(min-height:561px\)\{[\s\S]*?#app\{[^}]*transform:translateZ\(0\)/);
    expect(css).toMatch(/\.name-roll[^{]*\{[^}]*width:44px[^}]*height:44px/);
    const html = readFileSync(new URL('../main.ts', import.meta.url), 'utf8');
    expect(html).toContain('id="avg-bg-next"');
    expect(html).toContain('id="avg-figure-talk"');
    expect(html).toContain('id="avg-figure-blink"');
    expect(html).toContain('id="avg-player-slot"');
    expect(html).toContain('id="avg-player"');
    expect(html).toContain('avg-figure-motion');
    expect(html).toMatch(/id="avg-name"[\s\S]*id="avg-name-roll"[\s\S]*<\/label>/);
    expect(html).not.toMatch(/id="menu-name/);
    const nameLabel = html.slice(html.indexOf('id="avg-name"'), html.indexOf('id="avg-advance"'));
    expect(nameLabel).toContain('id="avg-name-roll"');
  });

  it('paints spoken lines on a wood plaque and narration on torn parchment', () => {
    const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.avg-panel\.is-narration \.avg-box\{[^}]*torn-parchment\.webp/);
    expect(css).toMatch(/\.avg-panel\.is-narration \.avg-box\{[^}]*background:transparent/);
    expect(css).toMatch(/\.avg-box\{[^}]*appearance:none/);
    expect(css).toMatch(/\.avg-box:disabled\{[^}]*opacity:1/);
    expect(css).toMatch(/\.avg-box:focus,\.avg-box:focus-visible[^{]*\{outline:none\}/);
    expect(css).toMatch(/\.avg:focus,\.avg:focus-visible,\.avg-stage:focus,\.avg-stage:focus-visible,\.avg-panel:focus,\.avg-panel:focus-visible,\.avg-dock:focus,\.avg-dock:focus-visible,\.avg-chapter:focus,\.avg-chapter:focus-visible\{outline:none\}/);
    expect(css).toMatch(/\.avg-ornament-cap\{[^}]*aspect-ratio:460 \/ 320/);
    expect(css).toMatch(/\.avg-ornament-mid\{[^}]*auto 100%/);
    expect(css).not.toMatch(/page_frame_top_band/);
    const html = readFileSync(new URL('../main.ts', import.meta.url), 'utf8');
    expect(html).toContain("['--page-frame-band-cap', 'page_frame_band_cap.png']");
    expect(html).toContain("['--page-frame-band-tile', 'page_frame_band_tile.png']");
    expect(css).toMatch(/\.avg-meta\{[^}]*display:none/);
    expect(css).toMatch(/\.avg-panel\.is-speech \.avg-box\{[^}]*border-image:none/);
    expect(css).toMatch(/\.avg-panel\.is-speech \.avg-box\{[^}]*#3a2414/);
    expect(css).toMatch(/\.avg-panel\.is-speech \.avg-box\{[^}]*#e7d3a4/);
    expect(css).toMatch(/\.avg-panel\.is-speech \.avg-box\{[^}]*#f4e6cc/);
    expect(css).toMatch(/\.avg-panel\.is-speech \.avg-nameplate\{[^}]*border-bottom:2px solid #e7d3a4/);
    expect(css).toMatch(/\.avg-panel\.is-speech \.avg-nameplate\[hidden\]\{[^}]*display:none/);
    expect(css).toMatch(/\.avg\.is-text-hidden \.avg-dock[^{]*\{[^}]*visibility:hidden/);
    expect(lineVoice(undefined)).toBe('narration');
    expect(lineVoice('旁白')).toBe('narration');
    expect(lineVoice('  ')).toBe('narration');
    expect(lineVoice('卢坎')).toBe('speech');
    expect(lineVoice('沈照微')).toBe('speech');
    expect(speechSide(undefined, '沈照微')).toBe('narration');
    expect(speechSide('旁白', '阿宁')).toBe('narration');
    expect(speechSide('我', '沈照微')).toBe('player');
    expect(speechSide('沈照微', '沈照微')).toBe('player');
    expect(speechSide('阿宁', '阿宁')).toBe('player');
    expect(speechSide('卢坎', '阿宁')).toBe('npc');
    expect(css).toMatch(/\.avg-panel\.is-npc \.avg-box\{[^}]*align-self:stretch[^}]*width:100%/);
    expect(css).toMatch(/\.avg-panel\.is-npc \.avg-box\{[^}]*#c9965a/);
    expect(css).toMatch(/\.avg-panel\.is-npc \.avg-nameplate\{[^}]*flex-start/);
    expect(css).toMatch(/\.avg-panel\.is-player \.avg-box\{[^}]*align-self:stretch[^}]*width:100%/);
    expect(css).toMatch(/\.avg-panel\.is-player \.avg-box\{[^}]*#f8edd4/);
    expect(css).toMatch(/\.avg-panel\.is-player \.avg-box\{[^}]*#8a3a32/);
    expect(css).toMatch(/\.avg-panel\.is-player \.avg-nameplate\{[^}]*flex-end/);
    expect(css).toMatch(/@container play \(min-width:600px\)\{[^}]*\.avg-box\{[^}]*clamp\(22px/);
    const view = readFileSync(new URL('./view.ts', import.meta.url), 'utf8');
    expect(view).toContain('aria-roledescription');
    expect(view).toContain('is-speech');
    expect(view).toContain('is-narration');
    expect(view).toContain('is-player');
    expect(view).toContain('is-npc');
    expect(view).toContain('createStandeeRenderer');
    expect(view).toContain('consumeStandeeTap');
    expect(view).toContain('tapClient');
    expect(view).toContain('breathInhale');
    expect(view).toContain('mouthChain');
    expect(view).toContain('dataset.voice');
    expect(view).toContain('dataset.side');
    expect(view).toContain('stageCast');
    expect(view).toContain('resolveFade');
  });

  it('shows the protagonist standee only while the player speaks', () => {
    const npc = scenePlate(1, 'meet', { speaker: '卢坎', text: '谁在路上。' }).cutout;
    expect(npc).toBe('review/cutouts/1-human.webp');
    expect(spokenCutout(npc, 'npc')).toBe(npc);
    expect(spokenCutout(npc, 'narration')).toBe(npc);
    expect(spokenCutout(null, 'narration')).toBeNull();
    expect(spokenCutout(npc, 'player')).toBe(PROTAGONIST_CUTOUT);
    expect(spokenCutout(null, 'player')).toBe(PROTAGONIST_CUTOUT);
    expect(artworkRevision(PROTAGONIST_CUTOUT)).toBe('?v=avg-protagonist-1');
    const mine = chapterById(1).meet.find(line => line.speaker === '我');
    expect(mine?.text.startsWith('我不住')).toBe(true);
    expect(speechSide(mine?.speaker, '沈照微')).toBe('player');
    expect(speechSide('沈照微', '芬里克')).toBe('player');
    expect(speechSide('芬里克', '芬里克')).toBe('player');
    expect(speechSide('卢坎', '芬里克')).toBe('npc');
    expect(speechSide(undefined, '沈照微')).toBe('narration');
  });

  it('names the next chapter on a black card and keeps that card between levels only', () => {
    expect(chapterTip('第二关 · 沙漠神殿', 'meet')).toEqual({ kicker: '下一章', title: '第二关 · 沙漠神殿', kind: '初见' });
    expect(chapterTip('第十章 · 熔冠终庭', 'hiddenClear')).toEqual({ kicker: '下一章', title: '第十章 · 熔冠终庭', kind: '亲密' });
    const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
    const html = readFileSync(new URL('../main.ts', import.meta.url), 'utf8');
    const view = readFileSync(new URL('./view.ts', import.meta.url), 'utf8');
    expect(css).toMatch(/\.avg-chapter\{[^}]*background:#000/);
    expect(css).toMatch(/\.avg-chapter\[hidden\]\{[^}]*display:none/);
    expect(html).toContain('id="avg-chapter"');
    expect(html).toContain('id="avg-chapter-kicker"');
    expect(html).toContain('id="avg-chapter-title"');
    expect(html).toContain('ink_divider.png');
    expect(view).toContain('CHAPTER_GATE_MS');
    expect(view).toContain('crossedChapter');
    expect(view).toContain('setLayerLocked');
  });

  it('uses icon-only story controls on phones and keeps the Chinese names', () => {
    const html = readFileSync(new URL('../main.ts', import.meta.url), 'utf8');
    const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
    const view = readFileSync(new URL('./view.ts', import.meta.url), 'utf8');
    for (const label of ['上一句', '记录', '自动', '隐藏', '跳过本段', '全部跳过', '返回', '显示']) {
      expect(html).toContain(`aria-label="${label}"`);
      expect(html).toContain(`>${label}</span>`);
    }
    for (const name of ['back', 'log', 'play', 'eye', 'eyeOff', 'skip', 'skipAll', 'leave']) {
      expect(html).toContain(`${name}:`);
    }
    expect(html).toContain('avg-ico-play');
    expect(html).toContain('avg-ico-pause');
    expect(view).toContain('自动中');
    expect(view).not.toMatch(/autoButton\.textContent/);
    expect(view).toContain("querySelector('.avg-ico-play')");
    expect(view).toContain("querySelector('.avg-ico-pause')");
    const phone = css.slice(css.indexOf('icon-only squares'));
    expect(phone).toMatch(/@media\(max-width:620px\),\(orientation:landscape\) and \(max-height:560px\) and \(max-width:1000px\)/);
    expect(phone).toMatch(/\.avg-controls\{[^}]*flex-wrap:nowrap/);
    expect(phone).toMatch(/\.avg-controls button,\.avg-reveal\{[^}]*width:44px[^}]*height:44px[^}]*min-width:44px/);
    expect(phone).toMatch(/\.avg-label[^}]*clip-path:inset\(50%\)/);
    expect(css).toMatch(/\.avg-controls button>svg,\.avg-reveal>svg,\.avg-controls \.avg-ico\{display:none\}/);
    expect(css).toMatch(/\.avg-controls button\[hidden\],\.avg-reveal\[hidden\],\.avg-controls \.avg-ico\[hidden\]\{display:none !important\}/);
  });

  it('uses the typed name on the nameplate and in the line', () => {
    const line = presentLine({ speaker: '沈照微', text: '沈照微。巡印者。', askName: true }, '阿宁');
    expect(line).toMatchObject({ speaker: '阿宁', text: '阿宁。巡印者。', askName: true });
    expect(presentLine({ text: '沈照微站住。' }, '沈照微').text).toBe('沈照微站住。');
  });

  it('does not put the player name on the plate or in the line before it is asked', () => {
    const opening = chapterById(1).meet;
    const askAt = opening.findIndex(line => line.askName);
    for (const line of opening.slice(0, askAt)) {
      const shown = presentLine(line, '阿宁');
      expect(shown.speaker ?? '').not.toContain('沈照微');
      expect(shown.speaker ?? '').not.toContain('阿宁');
      expect(shown.text).not.toContain('沈照微');
      expect(shown.text).not.toContain('阿宁');
    }
    const asked = opening.find(line => line.askName)!;
    expect(presentLine(asked, '阿宁')).toMatchObject({ speaker: '阿宁', text: '阿宁。' });
  });
});

const noRewards = { clear: false, ninety: false, perfect: false };
const unseen = () => false;

function journalText(sections: ReturnType<typeof journalSectionViews>) {
  return sections.flatMap(section => [section.heading, ...section.cards.map(card => `${card.title} ${card.note}`)]).join('\n');
}

describe('story journal masks unknown places', () => {
  it('replaces an unknown shore and its person with question marks, and keeps the chapter kinds', () => {
    expect(journalHeading('第一章 · 月下封林', false)).toBe('第一章 · ？？？');
    expect(journalHeading('第二十章 · 万象封门', false)).toBe('第二十章 · ？？？');
    expect(journalHeading('没有分隔', false)).toBe(JOURNAL_UNKNOWN);
    expect(journalHeading('第一章 · 月下封林', true)).toBe('第一章 · 月下封林');
    expect(journalCardTitle('卢坎', 'meet', false)).toBe('？？？ · 初见');
    expect(journalCardTitle('卢坎', 'hiddenClear', true)).toBe('卢坎 · 亲密');
    expect(journalPlaceKnown(false, noRewards)).toBe(false);
    expect(journalPlaceKnown(true, noRewards)).toBe(true);
    expect(journalPlaceKnown(false, { clear: false, ninety: true, perfect: false })).toBe(true);

    const sections = journalSectionViews({ seen: unseen, rewardsFor: () => noRewards });
    expect(sections).toHaveLength(LEVELS.length);
    const text = journalText(sections);
    for (const level of LEVELS) {
      const place = level.title.split(' · ')[1];
      expect(text, place).not.toContain(place);
      expect(sections[level.id - 1].heading).toBe(`第${['一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十'][level.id - 1]}章 · ${JOURNAL_UNKNOWN}`);
    }
    for (const chapter of CHAPTERS) expect(text, chapter.name).not.toContain(chapter.name);
    expect(sections[0].cards.map(card => card.title)).toEqual([
      '？？？ · 初见', '？？？ · 解封', '？？？ · 临别', '？？？ · 赠物', '？？？ · 再访', '？？？ · 亲密',
    ]);
    expect(sections[0].cards.every(card => !card.open && card.note === '未解锁')).toBe(true);
    expect(sections[1].heading).toBe('第二章 · ？？？');
    expect(sections[4].cards.every(card => card.title.startsWith('？？？ · '))).toBe(true);
  });

  it('keeps 卢坎 on locked sequels after 初见, and still hides later shores', () => {
    const sections = journalSectionViews({
      seen: (levelId, kind) => levelId === 1 && kind === 'meet',
      rewardsFor: () => noRewards,
    });
    expect(sections[0].heading).toBe('第一章 · 月下封林');
    expect(sections[0].cards.map(card => [card.title, card.open, card.note])).toEqual([
      ['卢坎 · 初见', true, '已读 · 重看'],
      ['卢坎 · 解封', false, '未解锁'],
      ['卢坎 · 临别', false, '未解锁'],
      ['卢坎 · 赠物', false, '未解锁'],
      ['卢坎 · 再访', false, '未解锁'],
      ['卢坎 · 亲密', false, '未解锁'],
    ]);
    const hidden = ['沙漠神殿', '门赫特', '雷雨实验室', '康拉德', '玫瑰古堡', '卢希安', '秋夜南瓜谷', '哈伦'];
    const rest = journalText(sections.slice(1));
    for (const name of hidden) expect(rest, name).not.toContain(name);
    expect(sections[1].heading).toBe('第二章 · ？？？');
    expect(sections[1].cards[0].title).toBe('？？？ · 初见');
    expect(sections[4].heading).toBe('第五章 · ？？？');
  });

  it('reveals a visited shore from a seal when 初见 was not stored, and leaves the next shore masked', () => {
    const sections = journalSectionViews({
      seen: unseen,
      rewardsFor: levelId => levelId === 4 ? { clear: true, ninety: true, perfect: false } : noRewards,
    });
    expect(sections[3].heading).toBe('第四章 · 玫瑰古堡');
    expect(sections[3].cards.map(card => [card.title, card.open, card.note])).toEqual([
      ['卢希安 · 初见', true, '阅读'],
      ['卢希安 · 解封', true, '阅读'],
      ['卢希安 · 临别', true, '阅读'],
      ['卢希安 · 赠物', true, '阅读'],
      ['卢希安 · 再访', true, '阅读'],
      ['卢希安 · 亲密', false, '未解锁'],
    ]);
    const next = journalText([sections[4]]);
    expect(next).not.toContain('哈伦');
    expect(next).not.toContain('秋夜南瓜谷');
    expect(sections[4].heading).toBe('第五章 · ？？？');
  });

  it('shows every shore once it has been read', () => {
    const sections = journalSectionViews({
      seen: () => true,
      rewardsFor: () => ({ clear: true, ninety: true, perfect: true }),
    });
    expect(journalText(sections)).not.toContain(JOURNAL_UNKNOWN);
    expect(sections.map(section => section.heading)).toEqual(LEVELS.map(level => `第${['一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十'][level.id - 1]}章 · ${level.title.split(' · ')[1]}`));
    expect(sections.map(section => section.cards[0].title)).toEqual(CHAPTERS.map(chapter => `${chapter.name} · 初见`));
    expect(sections.every(section => section.cards.every(card => card.open && card.note === '已读 · 重看'))).toBe(true);
  });

  it('paints the journal list from those masked sections', () => {
    const view = readFileSync(new URL('./view.ts', import.meta.url), 'utf8');
    const render = view.slice(view.indexOf('function renderJournal'), view.indexOf('function openJournal'));
    expect(render).toContain('journalSectionViews');
    expect(render).not.toContain('chapter.name');
    expect(render).not.toContain('level.title');
  });
});
