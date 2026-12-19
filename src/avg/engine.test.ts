import { describe, expect, it } from 'vitest';
import { EMPTY_CODEX, applyUnlocks, freshUnlocks } from '../rewards';
import {
  advance, autoDelayMs, back, bookFromChapters, choose, parseSceneKey, queueFromFresh, sceneKey, sceneUnlocked,
  skipAll, skipScene, startPlayback, toggleAuto, toggleLog, viewOf, waitingForChoice, type SceneRef, type ScriptBook,
} from './engine';
import { planVictory, shouldPlayOpening } from './loop';
import type { AvgLine } from './script';
import { EMPTY_AVG, hasSeen, markSeen, normalizePlayerName, protagonistName, readAvg, writeAvg } from './storage';

const win = (lives: number, winReason: 'territory' | 'boss' = 'territory') => ({ lives, maxLives: 3, winReason });

function book(lines: AvgLine[]): ScriptBook {
  return { lineCount: () => lines.length, line: (_ref, index) => lines[index] };
}

const three: AvgLine[] = [{ text: '一' }, { speaker: '甲', text: '二' }, { text: '三' }];
const ref = (kind: SceneRef['kind']): SceneRef => ({ levelId: 1, kind });

describe('story unlock queue', () => {
  it('orders a first clear as the matching stage scene only', () => {
    expect(queueFromFresh(3, ['perfect', 'clear', 'ninety'])).toEqual([
      { levelId: 3, kind: 'meetClear' },
      { levelId: 3, kind: 'giftClear' },
      { levelId: 3, kind: 'hiddenClear' },
    ]);
    expect(queueFromFresh(1, freshUnlocks(EMPTY_CODEX, win(3, 'boss'), 1)).map(scene => scene.kind)).toEqual(['meetClear']);
    expect(queueFromFresh(1, freshUnlocks(EMPTY_CODEX, win(1, 'boss'), 2)).map(scene => scene.kind)).toEqual(['giftClear']);
    expect(queueFromFresh(2, freshUnlocks(EMPTY_CODEX, win(3), 4)).map(scene => scene.kind)).toEqual(['meetClear']);
    expect(queueFromFresh(5, [])).toEqual([]);
  });

  it('plays only the scene a later stage newly unlocks', () => {
    const wounded = applyUnlocks(EMPTY_CODEX, win(1), 16);
    expect(queueFromFresh(6, wounded.fresh).map(scene => scene.kind)).toEqual(['meetClear']);
    const gift = applyUnlocks(wounded.codex, win(3), 17);
    expect(gift.fresh).toEqual(['ninety']);
    expect(queueFromFresh(6, gift.fresh).map(scene => scene.kind)).toEqual(['giftClear']);
    const hidden = applyUnlocks(gift.codex, win(2, 'boss'), 18);
    expect(hidden.fresh).toEqual(['perfect']);
    expect(queueFromFresh(6, hidden.fresh).map(scene => scene.kind)).toEqual(['hiddenClear']);
    expect(queueFromFresh(6, freshUnlocks(hidden.codex, win(3, 'boss'), 16))).toEqual([]);
  });

  it('maps gallery rewards onto scenes without rereading an owned chapter', () => {
    expect(sceneUnlocked({ clear: true, ninety: false, perfect: false }, 'meetClear')).toBe(true);
    expect(sceneUnlocked({ clear: true, ninety: false, perfect: false }, 'giftClear')).toBe(false);
    expect(sceneUnlocked({ clear: true, ninety: true, perfect: true }, 'hiddenClear')).toBe(true);
    expect(sceneKey({ levelId: 12, kind: 'giftClear' })).toBe('12:giftClear');
    expect(parseSceneKey('20:reward')).toEqual({ levelId: 20, kind: 'hiddenClear' });
    expect(parseSceneKey('3:opening')).toEqual({ levelId: 3, kind: 'meet' });
    expect(parseSceneKey('0:main')).toBeUndefined();
    expect(parseSceneKey('21:main')).toBeUndefined();
    expect(parseSceneKey('1:nope')).toBeUndefined();
  });
});

describe('playback, skip, and replay', () => {
  const script = book(three);

  it('advances line by line, then finishes the scene', () => {
    let state = startPlayback([ref('meetClear')]);
    expect(viewOf(state, script)?.line.text).toBe('一');
    let step = advance(state, script);
    expect(step.finished).toBe(false);
    expect(step.seen).toEqual([]);
    expect(viewOf(step.state, script)?.line.text).toBe('二');
    step = advance(step.state, script);
    step = advance(step.state, script);
    expect(step.finished).toBe(true);
    expect(step.seen).toEqual([ref('meetClear')]);
  });

  it('steps back within a scene and into the previous scene', () => {
    const state = startPlayback([ref('meetClear'), ref('giftClear')]);
    const mid = advance(advance(state, script).state, script).state;
    expect(viewOf(back(mid, script), script)?.line.text).toBe('二');
    const next = skipScene(state, script);
    expect(next.crossedChapter).toBe(false);
    expect(next.state.chapterFloor).toBe(0);
    expect(viewOf(next.state, script)?.ref.kind).toBe('giftClear');
    expect(viewOf(back(next.state, script), script)?.line.text).toBe('三');
    expect(back(state, script)).toBe(state);
  });

  it('seals the previous chapter once playback enters another level', () => {
    const queue: SceneRef[] = [
      { levelId: 1, kind: 'meetClear' },
      { levelId: 1, kind: 'giftClear' },
      { levelId: 2, kind: 'meet' },
    ];
    const same = skipScene(startPlayback(queue), script);
    expect(same.crossedChapter).toBe(false);
    expect(viewOf(back(same.state, script), script)?.ref).toEqual(queue[0]);
    const crossed = skipScene(toggleAuto(same.state), script);
    expect(crossed.crossedChapter).toBe(true);
    expect(crossed.finished).toBe(false);
    expect(crossed.state.auto).toBe(true);
    expect(crossed.state.chapterFloor).toBe(2);
    expect(crossed.state.logOpen).toBe(false);
    expect(viewOf(crossed.state, script)?.ref).toEqual(queue[2]);
    expect(viewOf(crossed.state, script)?.canBack).toBe(false);
    expect(back(crossed.state, script)).toBe(crossed.state);
    const later = advance(crossed.state, script).state;
    expect(later.chapterFloor).toBe(2);
    expect(viewOf(later, script)?.line.text).toBe('二');
    expect(viewOf(later, script)?.canBack).toBe(true);
    const returned = back(later, script);
    expect(viewOf(returned, script)?.line.text).toBe('一');
    expect(viewOf(returned, script)?.ref.levelId).toBe(2);
    expect(back(returned, script)).toBe(returned);
    const walked = startPlayback([{ levelId: 6, kind: 'giftClear' }, { levelId: 7, kind: 'meet' }]);
    const atEnd = advance(advance(walked, script).state, script).state;
    const intoNext = advance(atEnd, script);
    expect(intoNext.crossedChapter).toBe(true);
    expect(intoNext.seen).toEqual([{ levelId: 6, kind: 'giftClear' }]);
    expect(intoNext.state.chapterFloor).toBe(1);
    expect(back(intoNext.state, script)).toBe(intoNext.state);
    const skipped = skipAll(startPlayback(queue), script);
    expect(skipped.crossedChapter).toBe(false);
    expect(skipped.finished).toBe(true);
  });

  it('skips the current scene or the rest of the queue', () => {
    const state = startPlayback([ref('meetClear'), ref('giftClear'), ref('hiddenClear')]);
    const skipped = skipScene(state, script);
    expect(skipped.seen).toEqual([ref('meetClear')]);
    expect(skipped.finished).toBe(false);
    expect(viewOf(skipped.state, script)?.ref.kind).toBe('giftClear');
    const rest = skipAll(skipped.state, script);
    expect(rest.finished).toBe(true);
    expect(rest.seen.map(scene => scene.kind)).toEqual(['giftClear', 'hiddenClear']);
    const only = skipScene(startPlayback([ref('hiddenClear')]), script);
    expect(only.finished).toBe(true);
    expect(only.seen).toEqual([ref('hiddenClear')]);
  });

  it('replays one already-seen scene from the first line', () => {
    const replay = startPlayback([ref('hiddenClear')]);
    expect(replay.lineIndex).toBe(0);
    expect(replay.sceneIndex).toBe(0);
    expect(viewOf(replay, script)?.lineCount).toBe(3);
    expect(viewOf(advance(replay, script).state, script)?.log.map(line => line.text)).toEqual(['一', '二']);
    const logged = toggleLog(toggleAuto(replay));
    expect(logged.auto).toBe(true);
    expect(logged.logOpen).toBe(true);
  });

  it('pauses on a choice, merges back, and lets skip take the neutral option', () => {
    const choiceLine: AvgLine = {
      text: '他等你。',
      cutout: 'human-ninety',
      choice: [
        { label: '先听着', reply: '你继续。' },
        { label: '靠近一点', reply: '那我走近半步。', speaker: '卢坎', expression: 'soft' },
      ],
    };
    const lines: AvgLine[] = [choiceLine, { text: '下一句仍是同一件。' }];
    const scriptBook = book(lines);
    let state = startPlayback([ref('meet')]);
    expect(waitingForChoice(state, scriptBook)).toBe(true);
    const blocked = advance(state, scriptBook);
    expect(blocked.needsChoice).toBe(true);
    expect(blocked.state).toBe(state);
    const warm = choose(state, scriptBook, 1);
    expect(viewOf(warm, scriptBook)?.line).toMatchObject({ speaker: '卢坎', text: '那我走近半步。', expression: 'soft', cutout: 'human-ninety' });
    expect(waitingForChoice(warm, scriptBook)).toBe(false);
    const merged = advance(warm, scriptBook);
    expect(viewOf(merged.state, scriptBook)?.line.text).toBe('下一句仍是同一件。');
    const other = advance(choose(state, scriptBook, 0), scriptBook);
    expect(viewOf(other.state, scriptBook)?.line.text).toBe('下一句仍是同一件。');
    expect(viewOf(back(warm, scriptBook), scriptBook)?.waitingChoice).toBe(true);
    const skipped = skipScene(state, scriptBook);
    expect(skipped.finished).toBe(true);
    expect(skipped.defaults).toEqual([{ levelId: 1, kind: 'meet', lineIndex: 0, optionIndex: 0 }]);
  });

  it('plays an opening before a new level and continues a first clear into the next one', () => {
    expect(shouldPlayOpening({ levelId: 1, cleared: false, seenOpening: false, resume: false })).toBe(true);
    expect(shouldPlayOpening({ levelId: 1, cleared: false, seenOpening: true, resume: false })).toBe(false);
    expect(shouldPlayOpening({ levelId: 1, cleared: true, seenOpening: false, resume: false })).toBe(false);
    expect(shouldPlayOpening({ levelId: 4, cleared: false, seenOpening: false, resume: true })).toBe(false);
    const first = planVictory({ levelId: 16, levelCount: 60, fresh: ['clear'], seenOpening: () => false });
    expect(first.after).toBe('next-level');
    expect(first.nextLevelId).toBe(17);
    expect(first.queue.map(scene => `${scene.levelId}:${scene.kind}`)).toEqual(['6:meetClear', '6:gift']);
    const seenNext = planVictory({ levelId: 16, levelCount: 60, fresh: ['clear'], seenOpening: id => id === 17 });
    expect(seenNext.queue.map(scene => scene.kind)).toEqual(['meetClear']);
    expect(seenNext.after).toBe('next-level');
    const gift = planVictory({ levelId: 17, levelCount: 60, fresh: ['ninety'], seenOpening: () => false });
    expect(gift.nextLevelId).toBe(19);
    expect(gift.queue.map(scene => `${scene.levelId}:${scene.kind}`)).toEqual(['6:giftClear', '7:meet']);
    const hidden = planVictory({ levelId: 18, levelCount: 60, fresh: ['perfect'], seenOpening: () => false });
    expect(hidden).toMatchObject({ after: 'settlement', queue: [{ levelId: 6, kind: 'hiddenClear' }] });
    const finale = planVictory({ levelId: 59, levelCount: 60, fresh: ['ninety'], seenOpening: () => false });
    expect(finale.after).toBe('settlement');
    expect(finale.queue.map(scene => scene.kind)).toEqual(['giftClear']);
    expect(planVictory({ levelId: 3, levelCount: 60, fresh: [], seenOpening: () => false })).toEqual({ queue: [], after: 'settlement' });
  });

  it('waits longer on a longer line', () => {
    expect(autoDelayMs('短')).toBeLessThan(autoDelayMs('这是一句长得多的话，足够让人看完。'));
    expect(autoDelayMs('甲'.repeat(400))).toBeLessThanOrEqual(8000);
  });
});

describe('story progress storage', () => {
  const memory = () => {
    const saved = new Map<string, string>();
    return {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => { saved.set(key, value); },
    };
  };

  it('remembers seen scenes and ignores corrupt storage', () => {
    const storage = memory();
    expect(readAvg(storage)).toEqual(EMPTY_AVG);
    const saved = markSeen(readAvg(storage), [{ levelId: 1, kind: 'meetClear' }, { levelId: 1, kind: 'meetClear' }]);
    writeAvg(saved, storage);
    expect(readAvg(storage).seen).toEqual(['1:meetClear']);
    expect(hasSeen(readAvg(storage), { levelId: 1, kind: 'meetClear' })).toBe(true);
    expect(hasSeen(readAvg(storage), { levelId: 1, kind: 'giftClear' })).toBe(false);
    expect(readAvg({ getItem: () => '{' })).toEqual(EMPTY_AVG);
    expect(readAvg({ getItem: () => JSON.stringify({ seen: ['nope', '1:main', 3, '21:reward', '4:extra'] }) }).seen).toEqual(['1:giftClear', '4:hiddenClear']);
  });

  it('keeps a chosen name when seen scenes are cleared', () => {
    const storage = memory();
    expect(normalizePlayerName('  ')).toBe('');
    expect(normalizePlayerName('沈照微')).toBe('');
    expect(normalizePlayerName('阿 宁!')).toBe('阿宁');
    writeAvg({ seen: ['1:opening'], name: '阿宁' }, storage);
    expect(markSeen(readAvg(storage), [{ levelId: 2, kind: 'meetClear' }])).toEqual({ seen: ['1:meet', '2:meetClear'], name: '阿宁' });
    writeAvg({ seen: [], name: readAvg(storage).name }, storage);
    expect(readAvg(storage)).toEqual({ seen: [], name: '阿宁' });
    expect(protagonistName(readAvg(storage))).toBe('阿宁');
    expect(protagonistName(EMPTY_AVG)).toBe('沈照微');
    expect(readAvg({ getItem: () => JSON.stringify({ seen: [], name: '沈照微' }) })).toEqual({ seen: [] });
  });

  it('still finishes when private mode rejects the write', () => {
    const save = markSeen(EMPTY_AVG, [{ levelId: 8, kind: 'hiddenClear' }]);
    expect(() => writeAvg(save, { setItem: () => { throw new Error('denied'); } })).not.toThrow();
  });

  it('uses the real chapter book only as a line source', () => {
    const sample = bookFromChapters([{ levelId: 2, name: '门赫特', meet: three, meetClear: three, gift: three, giftClear: three, hidden: three, hiddenClear: three }]);
    expect(sample.lineCount({ levelId: 2, kind: 'giftClear' })).toBe(3);
    expect(sample.line({ levelId: 2, kind: 'meetClear' }, 1).speaker).toBe('甲');
  });
});
