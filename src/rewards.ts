import { LEVELS, stageById, type StageSlot } from './levels';
import type { Game } from './engine';

const validLevels = new Set(LEVELS.map(level => level.id));

export type RewardId = 'clear' | 'ninety' | 'perfect';
// Saved IDs stay stable. clear / ninety / perfect now mean the chapter's
// first-meet, farewell-gift, and hidden intimate CGs, unlocked by clearing
// those stages. Full health and Boss kills no longer gate any picture.
type RewardResult = Pick<Game, 'lives' | 'winReason'> & { maxLives: number };
export interface LevelRewards { clear: boolean; ninety: boolean; perfect: boolean }
/** Level 1 stays on the original fields so an existing save still opens 卢坎. Later levels live under `levels`. */
export interface Codex extends LevelRewards { levels?: Record<number, LevelRewards> }

export const EMPTY_CODEX: Codex = { clear: false, ninety: false, perfect: false };

const blank = (): LevelRewards => ({ clear: false, ninety: false, perfect: false });
const flag = (value: unknown) => value === true;

export const REWARD_FOR_SLOT: Record<StageSlot, RewardId> = { meet: 'clear', gift: 'ninety', hidden: 'perfect' };

export function rewardsFor(codex: Codex, levelId = 1): LevelRewards {
  if (levelId <= 1) return { clear: flag(codex.clear), ninety: flag(codex.ninety), perfect: flag(codex.perfect) };
  const found = codex.levels?.[levelId];
  return found ? { clear: flag(found.clear), ninety: flag(found.ninety), perfect: flag(found.perfect) } : blank();
}

/** Do not display orphan legacy gallery flags as earned rewards. */
export function codexForProgress(codex: Codex, cleared: readonly number[]): Codex {
  const chapters = new Set(cleared.map(id => stageById(id).chapterId));
  const levels: Record<number, LevelRewards> = {};
  for (const id of chapters) if (id >= 2 && validLevels.has(id)) levels[id] = { ...rewardsFor(codex, id) };
  const first = chapters.has(1) ? { ...rewardsFor(codex, 1) } : blank();
  // A stage clear is the only proof a CG was earned. Keep already stored flags
  // when that chapter has any recorded stage clear, and restore the matching
  // picture when that stage is already in the clear list.
  const restore = (state: LevelRewards, chapterId: number) => {
    for (const stageId of cleared) {
      const stage = stageById(stageId);
      if (stage.chapterId === chapterId) state[REWARD_FOR_SLOT[stage.slot]] = true;
    }
  };
  if (chapters.has(1)) restore(first, 1);
  for (const id of chapters) {
    if (id < 2) continue;
    restore(levels[id], id);
  }
  return { ...first, levels };
}

/** Any living clear of that stage unlocks its CG. HP and Boss kills do not add extra tiers. */
export function freshUnlocks(before: Codex, result: RewardResult, stageId = 1): RewardId[] {
  if (!result.winReason || result.lives <= 0) return [];
  const stage = stageById(stageId);
  const reward = REWARD_FOR_SLOT[stage.slot];
  const state = rewardsFor(before, stage.chapterId);
  return state[reward] ? [] : [reward];
}

export function applyUnlocks(before: Codex, result: RewardResult, stageId = 1): { codex: Codex; fresh: RewardId[] } {
  const fresh = freshUnlocks(before, result, stageId);
  const chapterId = stageById(stageId).chapterId;
  const next = rewardsFor(before, chapterId);
  for (const id of fresh) next[id] = true;
  if (chapterId <= 1) return { codex: { ...before, ...next }, fresh };
  return { codex: { ...before, levels: { ...before.levels, [chapterId]: next } }, fresh };
}

const KEY = 'linkblock.fenglin.codex';

export function readCodex(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Codex {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return { ...EMPTY_CODEX };
    const parsed = JSON.parse(raw) as Partial<Codex> & { levels?: Record<string, Partial<LevelRewards>> };
    const levels: Record<number, LevelRewards> = {};
    if (parsed.levels && typeof parsed.levels === 'object') {
      for (const [id, value] of Object.entries(parsed.levels)) {
        const levelId = Number(id);
        if (!Number.isInteger(levelId) || levelId < 2 || !validLevels.has(levelId) || !value || typeof value !== 'object') continue;
        levels[levelId] = { clear: flag(value.clear), ninety: flag(value.ninety), perfect: flag(value.perfect) };
      }
    }
    return { clear: flag(parsed.clear), ninety: flag(parsed.ninety), perfect: flag(parsed.perfect), levels };
  } catch {
    return { ...EMPTY_CODEX };
  }
}

export function writeCodex(codex: Codex, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage) {
  try { storage?.setItem(KEY, JSON.stringify(codex)); } catch { /* Private mode can reject storage; the run still finishes. */ }
}
