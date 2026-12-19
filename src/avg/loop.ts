import type { RewardId } from '../rewards';
import { nextMainStage, stageById, stageIdOf, type StageSlot } from '../levels';
import { queueFromFresh, type SceneRef } from './engine';
import { clearKindForSlot, openingKindForSlot } from './script';

export interface OpeningGate {
  levelId: number;
  /** Already recorded in level progress. Cleared levels are not forced through the opening again. */
  cleared: boolean;
  seenOpening: boolean;
  /** Fail, restart, and the story hand-off into gameplay. */
  resume: boolean;
}

/** True when starting this level should play the chapter opening before the puzzle. */
export function shouldPlayOpening(gate: OpeningGate): boolean {
  if (gate.resume || gate.cleared || gate.seenOpening) return false;
  return true;
}

export interface VictoryPlan {
  queue: SceneRef[];
  /** First clear walks into the next main stage. Hidden stages and later clears return to settlement. */
  after: 'next-level' | 'settlement';
  nextLevelId?: number;
}

export function openingScene(stageId: number): SceneRef {
  const stage = stageById(stageId);
  return { levelId: stage.chapterId, kind: openingKindForSlot(stage.slot) };
}

export function clearScene(stageId: number): SceneRef {
  const stage = stageById(stageId);
  return { levelId: stage.chapterId, kind: clearKindForSlot(stage.slot) };
}

/**
 * Post-clear queue. A first clear of a main stage continues into the next main
 * opening when that opening has not already been read. Hidden stages, chapter
 * finales, and later clears end on the settlement.
 */
export function planVictory(args: {
  levelId: number;
  levelCount: number;
  fresh: readonly RewardId[];
  seenOpening: (levelId: number, slot?: StageSlot) => boolean;
}): VictoryPlan {
  const stage = stageById(args.levelId);
  const queue = args.fresh.length
    ? [{ levelId: stage.chapterId, kind: clearKindForSlot(stage.slot) }]
    : queueFromFresh(stage.chapterId, args.fresh);
  const firstClear = args.fresh.length > 0;
  const nextLevelId = nextMainStage(stage.id);
  if (firstClear && nextLevelId) {
    const next = stageById(nextLevelId);
    if (!args.seenOpening(next.id, next.slot)) queue.push({ levelId: next.chapterId, kind: openingKindForSlot(next.slot) });
    return { queue, after: 'next-level', nextLevelId };
  }
  return { queue, after: 'settlement' };
}

export function hiddenStageId(chapterId: number): number {
  return stageIdOf(chapterId, 'hidden');
}
