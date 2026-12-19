import { describe, expect, it } from 'vitest';
import { Game } from './engine';
import { createEnemy } from './enemies';
import { applyUnlocks, codexForProgress, EMPTY_CODEX, freshUnlocks, readCodex, rewardsFor, writeCodex } from './rewards';

const win = (lives: number, winReason: 'territory' | 'boss' = 'territory') => ({ lives, maxLives: 3, winReason });

describe('封林 rewards', () => {
  it('unlocks only the cleared stage CG, regardless of health or Boss kills', () => {
    expect(freshUnlocks(EMPTY_CODEX, win(3), 1)).toEqual(['clear']);
    expect(freshUnlocks(EMPTY_CODEX, win(1, 'boss'), 1)).toEqual(['clear']);
    expect(freshUnlocks(EMPTY_CODEX, win(3, 'boss'), 2)).toEqual(['ninety']);
    expect(freshUnlocks(EMPTY_CODEX, win(2), 3)).toEqual(['perfect']);
    expect(freshUnlocks({ clear: true, ninety: false, perfect: false }, win(3), 1)).toEqual([]);
    expect(freshUnlocks(EMPTY_CODEX, { lives: 0, maxLives: 3, winReason: 'territory' }, 1)).toEqual([]);
  });
  it('does not award a full-health unfinished or lost run', () => {
    const result = { lives: 3, maxLives: 3, winReason: undefined };
    expect(freshUnlocks(EMPTY_CODEX, result)).toEqual([]);
    expect(applyUnlocks(EMPTY_CODEX, result).codex).toEqual(EMPTY_CODEX);
  });
  it.each([1, 2])('uses a living clear when a capture hits a Boss with %s health and reaches the territory goal', health => {
    const game = new Game(100, 100, { enemies: [], boss: createEnemy('boss', { x: 70, y: 15 }, { x: 0, y: 0 }), victory: { territoryPercent: 10 } });
    game.start(); game.bossHealth = health; game.lives = 1; game.hitsTaken = 2;
    game.move('down', true, 30); game.move('right', true, 40); game.move('up', true, 30);
    expect(game.phase).toBe('won'); expect(game.lives).toBe(2);
    expect(applyUnlocks(EMPTY_CODEX, game, 1).fresh).toEqual(['clear']);
  });
  it('keeps earlier unlocks when a later clear earns nothing new', () => {
    const before = { clear: true, ninety: true, perfect: false };
    const next = applyUnlocks(before, win(1), 1);
    expect(next.fresh).toEqual([]);
    expect(next.codex).toEqual(before);
  });
  it('records later chapters beside chapter 1 and keeps an old save as 卢坎 only', () => {
    const memory = new Map<string, string>();
    const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); } };
    storage.setItem('linkblock.fenglin.codex', JSON.stringify({ clear: true, ninety: false, perfect: true }));
    const saved = readCodex(storage);
    expect(rewardsFor(saved, 1)).toEqual({ clear: true, ninety: false, perfect: true });
    expect(rewardsFor(saved, 2)).toEqual(EMPTY_CODEX);
    const meet = applyUnlocks(saved, win(3, 'boss'), 4);
    expect(meet.fresh).toEqual(['clear']);
    const gift = applyUnlocks(meet.codex, win(1), 5);
    expect(gift.fresh).toEqual(['ninety']);
    const hidden = applyUnlocks(gift.codex, win(2, 'boss'), 6);
    expect(hidden.fresh).toEqual(['perfect']);
    expect(rewardsFor(hidden.codex, 1)).toEqual({ clear: true, ninety: false, perfect: true });
    expect(rewardsFor(hidden.codex, 2)).toEqual({ clear: true, ninety: true, perfect: true });
    writeCodex(hidden.codex, storage);
    expect(rewardsFor(readCodex(storage), 2).clear).toBe(true);
    expect(rewardsFor(readCodex(storage), 3).clear).toBe(false);
  });
  it('restores each chapter picture from the matching stage clear', () => {
    const restored = codexForProgress(EMPTY_CODEX, [1, 2, 4, 5, 6]);
    expect(rewardsFor(restored, 1)).toEqual({ clear: true, ninety: true, perfect: false });
    expect(rewardsFor(restored, 2)).toEqual({ clear: true, ninety: true, perfect: true });
    expect(rewardsFor(codexForProgress({ clear: true, ninety: true, perfect: true }, []), 1)).toEqual(EMPTY_CODEX);
  });
  it('keeps every reward sealed until that stage earns it', () => {
    const memory = new Map<string, string>();
    const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); } };
    const fresh = readCodex(storage);
    for (const level of [1, 2, 3, 4, 5]) expect(rewardsFor(fresh, level)).toEqual({ clear: false, ninety: false, perfect: false });
    expect(rewardsFor(readCodex({ getItem: () => JSON.stringify({ clear: 'true', ninety: 1, perfect: false }) }), 1)).toEqual(EMPTY_CODEX);
    const cleared = applyUnlocks(fresh, win(2), 1);
    expect(cleared.fresh).toEqual(['clear']);
    expect(rewardsFor(cleared.codex, 1)).toEqual({ clear: true, ninety: false, perfect: false });
    expect(rewardsFor(cleared.codex, 2)).toEqual(EMPTY_CODEX);
  });
});
