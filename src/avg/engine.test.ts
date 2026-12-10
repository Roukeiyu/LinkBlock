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
  it('orders a first clear as main, then full-health extra, then monster reward', () => {
    expect(queueFromFresh(3, ['perfect', 'clear', 'ninety'])).toEqual([
      { levelId: 3, kind: 'main' },
      { levelId: 3, kind: 'extra' },
      { levelId: 3, kind: 'reward' },
    ]);
    expect(queueFromFresh(1, freshUnlocks(EMPTY_CODEX, win(3, 'boss'), 1)).map(scene => scene.kind)).toEqual(['main', 'extra', 'reward']);
    expect(queueFromFresh(2, freshUnlocks(EMPTY_CODEX, win(1, 'boss'), 2)).map(scene => scene.kind)).toEqual(['main', 'reward']);
    expect(queueFromFresh(4, freshUnlocks(EMPTY_CODEX, win(3), 4)).map(scene => scene.kind)).toEqual(['main', 'extra']);
    expect(queueFromFresh(5, [])).toEqual([]);
  });

  it('plays only the scenes a later, better clear newly unlocks', () => {
    const wounded = applyUnlocks(EMPTY_CODEX, win(1), 6);
    expect(queueFromFresh(6, wounded.fresh).map(scene => scene.kind)).toEqual(['main']);
    const healed = applyUnlocks(wounded.codex, win(3), 6);
    expect(healed.fresh).toEqual(['ninety']);
    expect(queueFromFresh(6, healed.fresh).map(scene => scene.kind)).toEqual(['extra']);
    const boss = applyUnlocks(healed.codex, win(2, 'boss'), 6);
    expect(boss.fresh).toEqual(['perfect']);
    expect(queueFromFresh(6, boss.fresh).map(scene => scene.kind)).toEqual(['reward']);
    expect(queueFromFresh(6, freshUnlocks(boss.codex, win(3, 'boss'), 6))).toEqual([]);
  });

  it('maps gallery rewards onto scenes without rereading an owned chapter', () => {
    expect(sceneUnlocked({ clear: true, ninety: false, perfect: false }, 'main')).toBe(true);
    expect(sceneUnlocked({ clear: true, ninety: false, perfect: false }, 'extra')).toBe(false);
    expect(sceneUnlocked({ clear: true, ninety: true, perfect: true }, 'reward')).toBe(true);
    expect(sceneKey({ levelId: 12, kind: 'extra' })).toBe('12:extra');
    expect(parseSceneKey('20:reward')).toEqual({ levelId: 20, kind: 'reward' });
    expect(parseSceneKey('3:opening')).toEqual({ levelId: 3, kind: 'opening' });
    expect(parseSceneKey('0:main')).toBeUndefined();
    expect(parseSceneKey('21:main')).toBeUndefined();
    expect(parseSceneKey('1:nope')).toBeUndefined();
  });
});

describe('playback, skip, and replay', () => {
  const script = book(three);

  it('advances line by line, then finishes the scene', () => {
    let state = startPlayback([ref('main')]);
    expect(viewOf(state, script)?.line.text).toBe('一');
    let step = advance(state, script);
    expect(step.finished).toBe(false);
    expect(step.seen).toEqual([]);
    expect(viewOf(step.state, script)?.line.text).toBe('二');
    step = advance(step.state, script);
    step = advance(step.state, script);
    expect(step.finished).toBe(true);
    expect(step.seen).toEqual([ref('main')]);
  });

  it('steps back within a scene and into the previous scene', () => {
    const state = startPlayback([ref('main'), ref('extra')]);
    const mid = advance(advance(state, script).state, script).state;
    expect(viewOf(back(mid, script), script)?.line.text).toBe('二');
    const next = skipScene(state, script);
    expect(next.crossedChapter).toBe(false);
    expect(next.state.chapterFloor).toBe(0);
    expect(viewOf(next.state, script)?.ref.kind).toBe('extra');
    expect(viewOf(back(next.state, script), script)?.line.text).toBe('三');
    expect(back(state, script)).toBe(state);
  });

  it('seals the previous chapter once playback enters another level', () => {
    const queue: SceneRef[] = [
      { levelId: 1, kind: 'main' },
      { levelId: 1, kind: 'extra' },
      { levelId: 2, kind: 'opening' },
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
    const walked = startPlayback([{ levelId: 6, kind: 'extra' }, { levelId: 7, kind: 'opening' }]);
    const atEnd = advance(advance(walked, script).state, script).state;
    const intoNext = advance(atEnd, script);
    expect(intoNext.crossedChapter).toBe(true);
    expect(intoNext.seen).toEqual([{ levelId: 6, kind: 'extra' }]);
    expect(intoNext.state.chapterFloor).toBe(1);
    expect(back(intoNext.state, script)).toBe(intoNext.state);
    const skipped = skipAll(startPlayback(queue), script);
    expect(skipped.crossedChapter).toBe(false);
    expect(skipped.finished).toBe(true);
  });

  it('skips the current scene or the rest of the queue', () => {
    const state = startPlayback([ref('main'), ref('extra'), ref('reward')]);
    const skipped = skipScene(state, script);
    expect(skipped.seen).toEqual([ref('main')]);
    expect(skipped.finished).toBe(false);
    expect(viewOf(skipped.state, script)?.ref.kind).toBe('extra');
    const rest = skipAll(skipped.state, script);
    expect(rest.finished).toBe(true);
    expect(rest.seen.map(scene => scene.kind)).toEqual(['extra', 'reward']);
    const only = skipScene(startPlayback([ref('reward')]), script);
    expect(only.finished).toBe(true);
    expect(only.seen).toEqual([ref('reward')]);
  });

  it('replays one already-seen scene from the first line', () => {
    const replay = startPlayback([ref('reward')]);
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
    let state = startPlayback([ref('opening')]);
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
    expect(skipped.defaults).toEqual([{ levelId: 1, kind: 'opening', lineIndex: 0, optionIndex: 0 }]);
  });

  it('plays an opening before a new level and continues a first clear into the next one', () => {
    expect(shouldPlayOpening({ levelId: 1, cleared: false, seenOpening: false, resume: false })).toBe(true);
    expect(shouldPlayOpening({ levelId: 1, cleared: false, seenOpening: true, resume: false })).toBe(false);
    expect(shouldPlayOpening({ levelId: 1, cleared: true, seenOpening: false, resume: false })).toBe(false);
    expect(shouldPlayOpening({ levelId: 4, cleared: false, seenOpening: false, resume: true })).toBe(false);
    const first = planVictory({ levelId: 6, levelCount: 20, fresh: ['clear', 'ninety'], seenOpening: () => false });
    expect(first.after).toBe('next-level');
    expect(first.nextLevelId).toBe(7);
    expect(first.queue.map(scene => `${scene.levelId}:${scene.kind}`)).toEqual(['6:main', '6:extra', '7:opening']);
    const seenNext = planVictory({ levelId: 6, levelCount: 20, fresh: ['clear'], seenOpening: id => id === 7 });
    expect(seenNext.queue.map(scene => scene.kind)).toEqual(['main']);
    expect(seenNext.after).toBe('next-level');
    const improved = planVictory({ levelId: 6, levelCount: 20, fresh: ['perfect'], seenOpening: () => false });
    expect(improved).toMatchObject({ after: 'settlement', queue: [{ levelId: 6, kind: 'reward' }] });
    const finale = planVictory({ levelId: 20, levelCount: 20, fresh: ['clear', 'ninety', 'perfect'], seenOpening: () => false });
    expect(finale.after).toBe('settlement');
    expect(finale.queue.map(scene => scene.kind)).toEqual(['main', 'extra', 'reward']);
    expect(planVictory({ levelId: 3, levelCount: 20, fresh: [], seenOpening: () => false })).toEqual({ queue: [], after: 'settlement' });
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
    const saved = markSeen(readAvg(storage), [{ levelId: 1, kind: 'main' }, { levelId: 1, kind: 'main' }]);
    writeAvg(saved, storage);
    expect(readAvg(storage).seen).toEqual(['1:main']);
    expect(hasSeen(readAvg(storage), { levelId: 1, kind: 'main' })).toBe(true);
    expect(hasSeen(readAvg(storage), { levelId: 1, kind: 'extra' })).toBe(false);
    expect(readAvg({ getItem: () => '{' })).toEqual(EMPTY_AVG);
    expect(readAvg({ getItem: () => JSON.stringify({ seen: ['nope', '1:main', 3, '21:reward', '4:extra'] }) }).seen).toEqual(['1:main', '4:extra']);
  });

  it('keeps a chosen name when seen scenes are cleared', () => {
    const storage = memory();
    expect(normalizePlayerName('  ')).toBe('');
    expect(normalizePlayerName('沈照微')).toBe('');
    expect(normalizePlayerName('阿 宁!')).toBe('阿宁');
    writeAvg({ seen: ['1:opening'], name: '阿宁' }, storage);
    expect(markSeen(readAvg(storage), [{ levelId: 2, kind: 'main' }])).toEqual({ seen: ['1:opening', '2:main'], name: '阿宁' });
    writeAvg({ seen: [], name: readAvg(storage).name }, storage);
    expect(readAvg(storage)).toEqual({ seen: [], name: '阿宁' });
    expect(protagonistName(readAvg(storage))).toBe('阿宁');
    expect(protagonistName(EMPTY_AVG)).toBe('沈照微');
    expect(readAvg({ getItem: () => JSON.stringify({ seen: [], name: '沈照微' }) })).toEqual({ seen: [] });
  });

  it('still finishes when private mode rejects the write', () => {
    const save = markSeen(EMPTY_AVG, [{ levelId: 8, kind: 'reward' }]);
    expect(() => writeAvg(save, { setItem: () => { throw new Error('denied'); } })).not.toThrow();
  });

  it('uses the real chapter book only as a line source', () => {
    const sample = bookFromChapters([{ levelId: 2, name: '门赫特', opening: three, main: three, extra: three, reward: three }]);
    expect(sample.lineCount({ levelId: 2, kind: 'extra' })).toBe(3);
    expect(sample.line({ levelId: 2, kind: 'main' }, 1).speaker).toBe('甲');
  });
});
