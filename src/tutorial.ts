import type { DrillAction } from './drill';
import { chapterIdOf } from './levels';
import { POWER_UP_KINDS, type PowerUpKind } from './powerups';
import { emptyAllocation, normalizeAllocation, STAT_IDS, type StatAllocation, type StatId } from './stats';

/**
 * Campaign lessons. A teaching level is followed by 1–2 practice levels.
 * Items and stats stay unlocked once the player has reached the teaching level.
 * Levels 16–20 add nothing new.
 */
export const ITEM_LESSONS: readonly { level: number; ids: readonly PowerUpKind[] }[] = [
  { level: 6, ids: ['speed', 'slow', 'shield'] },
  { level: 10, ids: ['stop', 'ward'] },
  { level: 15, ids: ['bomb', 'shuffle'] },
];

export const STAT_LESSONS: readonly { level: number; ids: readonly StatId[] }[] = [
  { level: 8, ids: ['speed', 'range'] },
  { level: 12, ids: ['duration', 'cooldown'] },
  { level: 15, ids: ['slay'] },
];

export const FIRST_STAT_LEVEL = STAT_LESSONS[0].level;

export type LessonSignal = 'move' | 'draw' | 'capture' | 'defeat' | 'bossHit' | 'pickup' | 'up' | 'down' | 'left' | 'right';

export interface LessonStep {
  text: string;
  /** Advance on its own when the player does this. A step without one stays until they tap. */
  until?: LessonSignal;
  /** First-level steps that lock every input except this action. */
  drill?: DrillAction;
}

export interface Lesson {
  level: number;
  steps: readonly LessonStep[];
  /** First drops on a still-active lesson, so the new item can actually appear. */
  firstDrops?: readonly PowerUpKind[];
}

export const LESSONS: readonly Lesson[] = [
  {
    level: 1,
    steps: [
      { text: '按 ↑ 或 W，沿岛岸向上走。\n手机向上滑。', until: 'up', drill: 'up' },
      { text: '按 ↓ 或 S，沿岛岸向下走。\n手机向下滑。', until: 'down', drill: 'down' },
      { text: '按 ← 或 A，沿岛岸向左走。\n手机向左滑。', until: 'left', drill: 'left' },
      { text: '按 → 或 D，沿岛岸向右走。\n手机向右滑。', until: 'right', drill: 'right' },
      { text: '按住空格，沿金线离开岛岸，再走回来闭合。\n手机按住下方区域滑动。', until: 'capture', drill: 'capture' },
    ],
  },
  {
    level: 3,
    steps: [
      { text: '圈住首领扣 1 血，它会跳走。\n3 条命。净化到 75%，或打空首领 5 血就能过关。' },
    ],
  },
  {
    level: 6,
    steps: [
      { text: '碰到岸边的道具就捡起。\n加速更快，减速让敌人变慢，护盾挡一次伤害。' },
    ],
    firstDrops: ['speed', 'slow', 'shield'],
  },
  {
    level: 8,
    steps: [
      { text: '徽章能换成属性点。\n打开「属性」或回封面，先加移速和拾取范围。' },
    ],
  },
  {
    level: 10,
    steps: [
      { text: '新道具：止步停住敌人和子弹。\n避邪符让魔物绕开你。碰到就捡起。' },
    ],
    firstDrops: ['stop', 'ward'],
  },
  {
    level: 12,
    steps: [
      { text: '新属性：道具持续时间和冷却缩短。\n在「属性」里分配。' },
    ],
  },
  {
    level: 15,
    steps: [
      { text: '炸弹碰到后炸开附近。\n洗牌把已圈的地重铺成同样大小。' },
      { text: '镇杀在属性里，每级花 2 点。\n拉线开头的朱砂能斩小怪，圈好就消失。' },
    ],
    firstDrops: ['bomb', 'shuffle'],
  },
];

const IMPLIED: Record<LessonSignal, readonly LessonSignal[]> = {
  move: [],
  draw: ['move'],
  capture: ['move', 'draw'],
  defeat: ['move', 'draw', 'capture'],
  bossHit: [],
  pickup: [],
  up: [],
  down: [],
  left: [],
  right: [],
};

export interface CampaignProgress { unlocked: number; cleared: readonly number[] }

/** Highest chapter the save has reached or cleared. Unlocks follow this, not the stage currently open. */
export function campaignReach(progress: CampaignProgress): number {
  const cleared = progress.cleared.reduce((max, id) => Math.max(max, chapterIdOf(id)), 0);
  const unlocked = Number.isFinite(progress.unlocked) ? chapterIdOf(progress.unlocked) : 1;
  return Math.max(1, unlocked, cleared);
}

export function unlockedPowerUps(reach: number): PowerUpKind[] {
  return ITEM_LESSONS.filter(step => reach >= step.level).flatMap(step => [...step.ids]);
}

export function unlockedStats(reach: number): StatId[] {
  return STAT_LESSONS.filter(step => reach >= step.level).flatMap(step => [...step.ids]);
}

export interface TutorialMemory { seen: number[] }

export const TUTORIAL_KEY = 'linkblock.fenglin.tutorial';

export function readTutorial(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): TutorialMemory {
  try {
    const raw = storage?.getItem(TUTORIAL_KEY);
    if (!raw) return { seen: [] };
    const parsed = JSON.parse(raw) as { seen?: unknown };
    const seen = Array.isArray(parsed?.seen)
      ? [...new Set(parsed.seen.map(Number).filter(id => Number.isInteger(id) && id >= 1 && id <= 20))].sort((a, b) => a - b)
      : [];
    return { seen };
  } catch {
    return { seen: [] };
  }
}

export function writeTutorial(memory: TutorialMemory, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage) {
  try { storage?.setItem(TUTORIAL_KEY, JSON.stringify({ seen: memory.seen })); } catch { /* Private mode can reject storage. */ }
}

export function rememberLesson(memory: TutorialMemory, level: number): TutorialMemory {
  if (memory.seen.includes(level)) return memory;
  return { seen: [...memory.seen, level].sort((a, b) => a - b) };
}

/** The lesson for this visit. Only the frontier teaching level, and only until it is skipped or finished. */
export function pendingLesson(levelId: number, reach: number, memory: TutorialMemory): Lesson | undefined {
  if (reach !== levelId || memory.seen.includes(levelId)) return undefined;
  return LESSONS.find(lesson => lesson.level === levelId);
}

export function signalSatisfies(until: LessonSignal | undefined, happened: LessonSignal): boolean {
  if (!until) return false;
  return until === happened || IMPLIED[happened].includes(until);
}

/** One tap moves a single step. A matching action also skips earlier steps it already proved. */
export function advanceLesson(lesson: Lesson, step: number, signal?: LessonSignal): number {
  if (step >= lesson.steps.length) return lesson.steps.length;
  if (!signal) return step + 1;
  let next = step;
  while (next < lesson.steps.length && signalSatisfies(lesson.steps[next].until, signal)) next += 1;
  return next;
}

export interface PowerUpSpawn {
  powerUps: boolean;
  powerUpKinds?: PowerUpKind[];
  powerUpQueue?: PowerUpKind[];
}

/** Page options. An empty catalog spawns nothing. A full catalog keeps the original weighted draw. */
export function powerUpSpawnFor(reach: number, levelId: number, memory: TutorialMemory): PowerUpSpawn {
  const kinds = unlockedPowerUps(reach);
  if (!kinds.length) return { powerUps: false, powerUpKinds: [] };
  const queue = pendingLesson(levelId, reach, memory)?.firstDrops;
  const full = kinds.length === POWER_UP_KINDS.length;
  return {
    powerUps: true,
    ...(full ? {} : { powerUpKinds: [...kinds] }),
    ...(queue?.length ? { powerUpQueue: [...queue] } : {}),
  };
}

export interface LessonPreview {
  lesson: Lesson;
  spawn: PowerUpSpawn;
  stats: readonly StatId[];
  /** Stats this lesson introduces. Empty when the lesson teaches something else. */
  taughtStats: readonly StatId[];
}

/** A first visit to a teaching level: frontier reach, an unseen lesson, its drops and stats. */
export function lessonPreview(levelId: number): LessonPreview | undefined {
  const lesson = LESSONS.find(item => item.level === levelId);
  if (!lesson) return undefined;
  const taughtStats = STAT_LESSONS.find(step => step.level === levelId)?.ids ?? [];
  return {
    lesson,
    spawn: powerUpSpawnFor(levelId, levelId, { seen: [] }),
    stats: unlockedStats(levelId),
    taughtStats,
  };
}

/** Ranks the player can use right now. Locked ranks stay in the save and come back when that stat unlocks. */
export function visibleAllocation(saved: StatAllocation, points: number, allowed: readonly StatId[]): StatAllocation {
  const projected = emptyAllocation();
  for (const id of allowed) projected[id] = saved[id];
  return normalizeAllocation(projected, points);
}

export function mergeUnlocked(saved: StatAllocation, visible: StatAllocation, allowed: readonly StatId[]): StatAllocation {
  const next = { ...saved };
  for (const id of STAT_IDS) if (allowed.includes(id)) next[id] = visible[id];
  return next;
}

export function coverStatNote(points: number, unspent: number, allowed: readonly StatId[]): string {
  if (!allowed.length) return `第${FIRST_STAT_LEVEL}关开放`;
  if (points <= 0) return '暂无点数';
  return `还可分配 ${unspent} 点`;
}

export function statsPanelCopy(points: number, unspent: number, allowed: readonly StatId[]): { points: string; note: string } {
  if (!allowed.length) {
    return {
      points: points > 0 ? `已获得 ${points} 点，第 ${FIRST_STAT_LEVEL} 关起可以分配。` : `第 ${FIRST_STAT_LEVEL} 关起可以分配属性。`,
      note: '通关徽章会变成点数，先存在这里。',
    };
  }
  return {
    points: `已获得 ${points} 点 · 还可分配 ${unspent} 点`,
    note: allowed.includes('slay')
      ? '点数来自徽章，可以随时加减。镇杀每级消耗 2 点。拉线开头的朱砂能斩小怪，圈好后消失。'
      : '点数来自徽章，可以随时加减。',
  };
}
