import { describe, expect, it } from 'vitest';
import { approachDirection, capturePlan, movementGoal, readyForDrillStand, shoreStand, travelAlong } from './drill';
import { Game, PLAYER_SPEED } from './engine';
import { readLevelProgress, writeLevelProgress, type LevelProgress } from './levels';
import { POWER_UP_KINDS } from './powerups';
import { adjustAllocation, emptyAllocation, modifiersFor, STAT_IDS, writeAllocation } from './stats';
import {
  FIRST_STAT_LEVEL, ITEM_LESSONS, LESSONS, STAT_LESSONS, TUTORIAL_KEY,
  advanceLesson, campaignReach, coverStatNote, lessonPreview, mergeUnlocked, pendingLesson, powerUpSpawnFor,
  readTutorial, rememberLesson, statsPanelCopy, unlockedPowerUps, unlockedStats, visibleAllocation,
  writeTutorial,
} from './tutorial';

const memory = () => {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); },
    removeItem: (key: string) => { saved.delete(key); },
  };
};

const blank = { seen: [] as number[] };
const allItems = ['speed', 'slow', 'shield', 'stop', 'ward', 'bomb', 'shuffle'];
const allStats = ['speed', 'range', 'duration', 'cooldown', 'slay'];

describe('unlock schedule', () => {
  it('teaches a small first set, then spaces later lessons so everything is known by level 15', () => {
    expect(ITEM_LESSONS[0].ids).toEqual(['speed', 'slow', 'shield']);
    expect(ITEM_LESSONS[0].ids).toHaveLength(3);
    expect(STAT_LESSONS[0].ids).toEqual(['speed', 'range']);
    expect(STAT_LESSONS[0].ids).toHaveLength(2);
    expect(FIRST_STAT_LEVEL).toBe(8);
    expect(LESSONS.map(lesson => lesson.level)).toEqual([1, 3, 6, 8, 10, 12, 15]);
    const taught = LESSONS.map(lesson => lesson.level);
    for (let index = 1; index < taught.length; index++) {
      const practice = taught[index] - taught[index - 1] - 1;
      expect(practice).toBeGreaterThanOrEqual(1);
      expect(practice).toBeLessThanOrEqual(2);
    }
    expect(ITEM_LESSONS.map(step => step.level)).toEqual([6, 10, 15]);
    expect(STAT_LESSONS.map(step => step.level)).toEqual([8, 12, 15]);
  });

  it('opens nothing at level 1, the first sets at 6 and 8, and the full catalogs from 15 onward', () => {
    const table: [number, string[], string[], boolean][] = [
      [1, [], [], true],
      [2, [], [], false],
      [3, [], [], true],
      [4, [], [], false],
      [5, [], [], false],
      [6, ['speed', 'slow', 'shield'], [], true],
      [7, ['speed', 'slow', 'shield'], [], false],
      [8, ['speed', 'slow', 'shield'], ['speed', 'range'], true],
      [9, ['speed', 'slow', 'shield'], ['speed', 'range'], false],
      [10, ['speed', 'slow', 'shield', 'stop', 'ward'], ['speed', 'range'], true],
      [11, ['speed', 'slow', 'shield', 'stop', 'ward'], ['speed', 'range'], false],
      [12, ['speed', 'slow', 'shield', 'stop', 'ward'], ['speed', 'range', 'duration', 'cooldown'], true],
      [13, ['speed', 'slow', 'shield', 'stop', 'ward'], ['speed', 'range', 'duration', 'cooldown'], false],
      [14, ['speed', 'slow', 'shield', 'stop', 'ward'], ['speed', 'range', 'duration', 'cooldown'], false],
      [15, allItems, allStats, true],
      [16, allItems, allStats, false],
      [20, allItems, allStats, false],
    ];
    for (const [level, items, stats, lesson] of table) {
      expect(unlockedPowerUps(level), `items at ${level}`).toEqual(items);
      expect(unlockedStats(level), `stats at ${level}`).toEqual(stats);
      expect(Boolean(pendingLesson(level, level, blank)), `lesson at ${level}`).toBe(lesson);
    }
    expect(new Set(allItems).size).toBe(POWER_UP_KINDS.length);
    expect(new Set(allStats).size).toBe(STAT_IDS.length);
    for (const level of [16, 17, 18, 19, 20]) {
      expect(unlockedPowerUps(level)).toEqual(unlockedPowerUps(15));
      expect(unlockedStats(level)).toEqual(unlockedStats(15));
      expect(pendingLesson(level, level, blank)).toBeUndefined();
    }
  });

  it('keeps an unlock once the campaign has reached it, including a replay of an earlier level', () => {
    expect(campaignReach({ unlocked: 1, cleared: [] })).toBe(1);
    expect(campaignReach({ unlocked: 16, cleared: [1, 2, 4, 5, 7, 8, 10, 11, 13, 14] })).toBe(6);
    expect(campaignReach({ unlocked: 22, cleared: [43] })).toBe(15);
    expect(unlockedPowerUps(campaignReach({ unlocked: 28, cleared: [16] }))).toEqual(['speed', 'slow', 'shield', 'stop', 'ward']);
    expect(pendingLesson(1, 10, blank)).toBeUndefined();
    expect(pendingLesson(6, 10, blank)).toBeUndefined();
    expect(pendingLesson(10, 10, blank)?.firstDrops).toEqual(['stop', 'ward']);
  });

  it('teaches shore movement, touch, both wins, and each new system in short prompts', () => {
    const first = pendingLesson(1, 1, blank)!;
    expect(first.steps.map(step => step.until)).toEqual(['up', 'down', 'left', 'right', 'capture']);
    expect(first.steps.map(step => step.drill)).toEqual(['up', 'down', 'left', 'right', 'capture']);
    expect(first.steps[0].text).toContain('手机');
    expect(first.steps[0].text).toContain('岛岸');
    expect(first.steps[4].text).toContain('岛岸');
    expect(first.steps[4].text).toContain('手机');
    const rules = pendingLesson(3, 3, blank)!;
    expect(rules.steps[0].text).toContain('75%');
    expect(rules.steps[0].text).toContain('3 条命');
    expect(rules.steps[0].text).not.toContain('攻略');
    expect(rules.steps[0].drill).toBeUndefined();
    expect(pendingLesson(6, 6, blank)?.steps[0].text).toContain('护盾');
    expect(pendingLesson(8, 8, blank)?.steps[0].text).toContain('移速');
    expect(pendingLesson(8, 8, blank)?.steps[0].text).toContain('拾取范围');
    expect(pendingLesson(15, 15, blank)?.steps.map(step => step.text).join('')).toContain('镇杀');
    expect(advanceLesson(first, 0, 'up')).toBe(1);
    expect(advanceLesson(first, 0, 'down')).toBe(0);
    expect(advanceLesson(first, 0, 'draw')).toBe(0);
    expect(advanceLesson(first, 4, 'capture')).toBe(5);
    expect(advanceLesson(first, 3, 'defeat')).toBe(3);
    expect(advanceLesson(first, 0)).toBe(1);
  });
});

describe('first-level drill route', () => {
  const opened = () => {
    const game = new Game(72, 48, { opening: true, enemies: [], boss: null, random: () => 0.42 });
    game.start();
    game.confirmOpening();
    return game;
  };

  it('walks the shore to each drill stand instead of jumping there', () => {
    const game = opened();
    const start = { ...game.player };
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      const spot = shoreStand(game.boundarySegments, direction);
      expect(spot, direction).toBeTruthy();
      game.player = { ...start };
      game.anchor = { ...start };
      const target = spot!.point;
      const startedReady = readyForDrillStand(game.player, target, direction, game.boundarySegments);
      let farthest = 0;
      for (let frame = 0; frame < 500 && !readyForDrillStand(game.player, target, direction, game.boundarySegments); frame++) {
        const step = approachDirection(game.player, target, game.boundarySegments);
        expect(step, `${direction} frame ${frame}`).toBeTruthy();
        const before = { ...game.player };
        game.update(1 / 60, step, false);
        const moved = Math.hypot(game.player.x - before.x, game.player.y - before.y);
        expect(moved, direction).toBeGreaterThan(0.02);
        expect(moved, direction).toBeLessThan(1);
        farthest = Math.max(farthest, Math.hypot(game.player.x - start.x, game.player.y - start.y));
      }
      expect(readyForDrillStand(game.player, target, direction, game.boundarySegments), direction).toBe(true);
      if (!startedReady) expect(farthest, direction).toBeGreaterThan(0.5);
    }
  });

  it('stands the player where each direction can walk the real shore', () => {
    const game = opened();
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      const spot = shoreStand(game.boundarySegments, direction);
      expect(spot?.reach, direction).toBeGreaterThan(0.4);
      game.player = { ...spot!.point };
      game.anchor = { ...game.player };
      game.trail = [];
      const before = { ...game.player };
      game.update(0.16, direction, false);
      expect(game.trail, direction).toHaveLength(0);
      expect(travelAlong(before, game.player, direction), direction).toBeGreaterThan(0.4);
    }
    expect(movementGoal(2)).toBeCloseTo(1.1);
    expect(movementGoal(20)).toBe(6);
  });

  it('closes a short outward loop on the opening shore', () => {
    const game = opened();
    const before = game.claimed;
    const plan = capturePlan(game.boundarySegments, game.territories, game.width, game.height);
    expect(plan?.legs).toHaveLength(3);
    expect(plan!.points).toHaveLength(4);
    expect(plan!.legs[0].distance).toBeGreaterThan(3.5);
    expect(plan!.legs[1].distance).toBeGreaterThan(3.5);
    game.player = { ...plan!.stand };
    game.anchor = { ...game.player };
    for (const leg of plan!.legs) {
      const frames = Math.ceil(leg.distance / (PLAYER_SPEED * 0.05)) + 4;
      for (let i = 0; i < frames; i++) {
        const hadTrail = game.trail.length > 1;
        game.update(0.05, leg.direction, true);
        if (hadTrail && game.trail.length === 0) break;
      }
    }
    expect(game.trail).toHaveLength(0);
    expect(game.claimed).toBeGreaterThan(before);
    expect(game.lives).toBe(3);
    expect(game.phase).toBe('playing');
  });

  it('freezes enemies, the clock and damage while the player can still walk', () => {
    const game = new Game(72, 48, { random: () => 0.2 });
    game.start();
    game.holdThreats = true;
    const bodies = game.enemies.map(enemy => ({ x: enemy.x, y: enemy.y }));
    const boss = game.boss ? { x: game.boss.x, y: game.boss.y } : undefined;
    game.update(2, 'right', false);
    expect(game.elapsed).toBe(0);
    expect(game.lives).toBe(3);
    expect(game.hazards).toHaveLength(0);
    expect(game.enemies.map(enemy => ({ x: enemy.x, y: enemy.y }))).toEqual(bodies);
    expect(game.boss && { x: game.boss.x, y: game.boss.y }).toEqual(boss);
    expect(game.player.x).toBeGreaterThan(36);
  });
});

describe('tutorial persistence for returning saves', () => {
  it('remembers a skipped lesson and restores a veteran catalog from campaign progress', () => {
    const storage = memory();
    expect(readTutorial(storage)).toEqual({ seen: [] });
    expect(readTutorial({ getItem: () => '{' })).toEqual({ seen: [] });
    writeTutorial(rememberLesson(blank, 1), storage);
    writeTutorial(rememberLesson(readTutorial(storage), 6), storage);
    expect(readTutorial(storage).seen).toEqual([1, 6]);
    expect(storage.getItem(TUTORIAL_KEY)).toContain('"seen"');
    expect(pendingLesson(1, 1, readTutorial(storage))).toBeUndefined();
    expect(pendingLesson(6, 6, readTutorial(storage))).toBeUndefined();
    expect(pendingLesson(3, 3, readTutorial(storage))?.level).toBe(3);

    writeLevelProgress({ unlocked: 1, cleared: [] }, storage);
    expect(campaignReach(readLevelProgress(storage))).toBe(1);
    expect(powerUpSpawnFor(1, 1, blank)).toEqual({ powerUps: false, powerUpKinds: [] });

    const cleared = Array.from({ length: 15 }, (_, index) => [(index) * 3 + 1, index * 3 + 2]).flat();
    writeLevelProgress({ unlocked: 46, cleared }, storage);
    const veteran = readLevelProgress(storage);
    const reach = campaignReach(veteran);
    expect(reach).toBe(16);
    expect(unlockedPowerUps(reach)).toEqual(allItems);
    expect(unlockedStats(reach)).toEqual(allStats);
    expect(powerUpSpawnFor(reach, 1, blank).powerUps).toBe(true);
    expect(powerUpSpawnFor(reach, 1, blank).powerUpKinds).toBeUndefined();
    expect(pendingLesson(6, reach, blank)).toBeUndefined();
    expect(pendingLesson(15, reach, blank)).toBeUndefined();

    writeLevelProgress({ unlocked: 22, cleared: [1, 2, 4, 5, 7, 8, 10, 11, 13, 14, 16, 17, 19, 20] }, storage);
    const mid = campaignReach(readLevelProgress(storage));
    expect(mid).toBe(8);
    expect(unlockedStats(mid)).toEqual(['speed', 'range']);
    expect(unlockedPowerUps(mid)).toEqual(['speed', 'slow', 'shield']);
    expect(pendingLesson(8, mid, blank)?.level).toBe(8);
  });

  it('previews a first visit without consulting the saved reach or seen lessons', () => {
    expect(lessonPreview(2)).toBeUndefined();
    expect(lessonPreview(16)).toBeUndefined();
    const veteran = { seen: LESSONS.map(lesson => lesson.level) };
    for (const level of [1, 3, 6, 8, 10, 12, 15]) {
      const preview = lessonPreview(level);
      expect(preview?.lesson.level, `lesson ${level}`).toBe(level);
      expect(preview?.spawn, `spawn ${level}`).toEqual(powerUpSpawnFor(level, level, blank));
      expect(preview?.stats, `stats ${level}`).toEqual(unlockedStats(level));
      expect(pendingLesson(level, 20, veteran), `seen ${level}`).toBeUndefined();
    }
    expect(lessonPreview(1)?.lesson.steps.map(step => step.drill)).toEqual(['up', 'down', 'left', 'right', 'capture']);
    expect(lessonPreview(6)?.spawn.powerUpQueue).toEqual(['speed', 'slow', 'shield']);
    expect(lessonPreview(8)?.taughtStats).toEqual(['speed', 'range']);
    expect(lessonPreview(8)?.spawn.powerUpQueue).toBeUndefined();
    expect(lessonPreview(10)?.spawn.powerUpQueue).toEqual(['stop', 'ward']);
    expect(lessonPreview(12)?.taughtStats).toEqual(['duration', 'cooldown']);
    expect(lessonPreview(15)?.lesson.steps).toHaveLength(2);
    expect(lessonPreview(15)?.spawn.powerUpQueue).toEqual(['bomb', 'shuffle']);
    expect(lessonPreview(15)?.taughtStats).toEqual(['slay']);
    expect(lessonPreview(15)?.stats).toEqual(allStats);
  });

  it('does not treat a seen frontier lesson as a reason to hide systems already unlocked', () => {
    const spawn = powerUpSpawnFor(6, 6, { seen: [6] });
    expect(spawn.powerUps).toBe(true);
    expect(spawn.powerUpKinds).toEqual(['speed', 'slow', 'shield']);
    expect(spawn.powerUpQueue).toBeUndefined();
    expect(powerUpSpawnFor(15, 15, blank).powerUpQueue).toEqual(['bomb', 'shuffle']);
    expect(powerUpSpawnFor(15, 15, blank).powerUpKinds).toBeUndefined();
  });
});

describe('locked systems cannot spawn or be spent', () => {
  it('spawns none before items unlock, only the open set afterwards, and queues the lesson drops', () => {
    const early = new Game(72, 48, { enemies: [], boss: null, ...powerUpSpawnFor(1, 1, blank), random: () => 0.9 });
    early.start();
    early.update(12);
    expect(early.powerUp).toBeUndefined();

    const blocked = new Game(72, 48, { enemies: [], boss: null, powerUps: true, powerUpKinds: [], random: () => 0.2 });
    blocked.start();
    blocked.update(8);
    expect(blocked.powerUp).toBeUndefined();

    const seen = new Set<string>();
    for (const random of [0, 0.5, 0.9, 0.2, 0.6, 0.99]) {
      const field = new Game(72, 48, {
        enemies: [], boss: null, powerUps: true,
        powerUpKinds: ['speed', 'slow', 'shield'],
        random: () => random,
      });
      field.start();
      expect(['speed', 'slow', 'shield']).toContain(field.powerUp?.kind);
      seen.add(field.powerUp!.kind);
    }
    expect([...seen].sort()).toEqual(['shield', 'slow', 'speed']);

    const guided = new Game(72, 48, {
      enemies: [], boss: null, random: () => 0.99, ...powerUpSpawnFor(6, 6, blank),
    });
    guided.start();
    expect(guided.powerUp?.kind).toBe('speed');
    guided.powerUp = { ...guided.player, kind: 'speed' };
    guided.move('right', false, 0);
    expect(guided.powerUp).toBeUndefined();
    guided.update(5.05);
    expect(guided.powerUp?.kind).toBe('slow');

    const skipped = new Game(72, 48, {
      enemies: [], boss: null, powerUps: true,
      powerUpKinds: ['speed', 'slow', 'shield'],
      powerUpQueue: ['shield', 'bomb', 'slow'],
      random: () => 0,
    });
    skipped.start();
    expect(skipped.powerUp?.kind).toBe('shield');
    skipped.powerUp = { ...skipped.player, kind: 'shield' };
    skipped.move('right', false, 0);
    skipped.update(5.05);
    expect(skipped.powerUp?.kind).toBe('slow');
  });

  it('refuses to spend locked stats and keeps their saved ranks out of the current run', () => {
    const allowed = ['speed', 'range'] as const;
    const empty = emptyAllocation();
    expect(adjustAllocation(empty, 'duration', 1, 8, allowed)).toBe(empty);
    expect(adjustAllocation(empty, 'cooldown', 1, 8, allowed)).toBe(empty);
    expect(adjustAllocation(empty, 'slay', 1, 8, allowed)).toBe(empty);
    const banked = { ...empty, speed: 1, slay: 2, duration: 3 };
    expect(adjustAllocation(banked, 'slay', 1, 20, allowed)).toBe(banked);
    expect(adjustAllocation(banked, 'slay', -1, 20, allowed)).toBe(banked);
    expect(adjustAllocation(banked, 'speed', 1, 20, allowed).speed).toBe(2);

    const visible = visibleAllocation(banked, 4, allowed);
    expect(visible).toEqual({ duration: 0, cooldown: 0, speed: 1, range: 0, slay: 0 });
    expect(modifiersFor(visible).slay).toBe(0);
    expect(modifiersFor(visible).duration).toBe(1);
    expect(modifiersFor(visible).speed).toBeCloseTo(1.04);
    expect(banked.slay).toBe(2);
    const merged = mergeUnlocked(banked, adjustAllocation(visible, 'range', 1, 4, allowed), allowed);
    expect(merged.range).toBe(1);
    expect(merged.slay).toBe(2);
    expect(merged.duration).toBe(3);

    const storage = memory();
    const progress: LevelProgress = { unlocked: 22, cleared: [1, 2, 4, 5, 7, 8, 10, 11, 13, 14, 16, 17, 19, 20] };
    writeLevelProgress(progress, storage);
    writeAllocation(banked, storage);
    expect(campaignReach(readLevelProgress(storage))).toBe(8);
    expect(unlockedStats(8)).toEqual(['speed', 'range']);
    expect(coverStatNote(0, 0, [])).toBe('第8关开放');
    expect(coverStatNote(3, 2, unlockedStats(8))).toBe('还可分配 2 点');
    expect(statsPanelCopy(2, 2, []).points).toContain('第 8 关');
    expect(statsPanelCopy(2, 1, unlockedStats(8)).note).not.toContain('镇杀');
    expect(statsPanelCopy(2, 1, unlockedStats(15)).note).toContain('镇杀');
  });
});
