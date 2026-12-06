import { describe, expect, it } from 'vitest';
import { EMPTY_CODEX, applyUnlocks, freshUnlocks } from '../rewards';
import {
  advance, autoDelayMs, back, bookFromChapters, parseSceneKey, queueFromFresh, sceneKey, sceneUnlocked,
  skipAll, skipScene, startPlayback, toggleAuto, toggleLog, viewOf, type SceneRef, type ScriptBook,
} from './engine';
import type { AvgLine } from './script';
import { EMPTY_AVG, hasSeen, markSeen, readAvg, writeAvg } from './storage';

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
    const next = skipScene(state, script).state;
    expect(viewOf(next, script)?.ref.kind).toBe('extra');
    expect(viewOf(back(next, script), script)?.line.text).toBe('三');
    expect(back(state, script)).toBe(state);
  });

  it('skips the current scene or the rest of the queue', () => {
    const state = startPlayback([ref('main'), ref('extra'), ref('reward')]);
    const skipped = skipScene(state, script);
    expect(skipped.seen).toEqual([ref('main')]);
    expect(skipped.finished).toBe(false);
    expect(viewOf(skipped.state, script)?.ref.kind).toBe('extra');
    const rest = skipAll(skipped.state);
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

  it('still finishes when private mode rejects the write', () => {
    const save = markSeen(EMPTY_AVG, [{ levelId: 8, kind: 'reward' }]);
    expect(() => writeAvg(save, { setItem: () => { throw new Error('denied'); } })).not.toThrow();
  });

  it('uses the real chapter book only as a line source', () => {
    const sample = bookFromChapters([{ levelId: 2, name: '临沙', main: three, extra: three, reward: three }]);
    expect(sample.lineCount({ levelId: 2, kind: 'extra' })).toBe(3);
    expect(sample.line({ levelId: 2, kind: 'main' }, 1).speaker).toBe('甲');
  });
});
