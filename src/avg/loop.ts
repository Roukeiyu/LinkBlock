import type { RewardId } from '../rewards';
import { queueFromFresh, type SceneRef } from './engine';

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
  /** First clear walks into the next chapter. Anything else returns to the settlement card. */
  after: 'next-level' | 'settlement';
  nextLevelId?: number;
}

/**
 * Post-clear queue. A first clear of levels 1–19 continues into the next opening
 * when that opening has not already been read, then starts that level.
 * Level 20, and any later clear that only unlocks a new scene, ends on the settlement.
 */
export function planVictory(args: {
  levelId: number;
  levelCount: number;
  fresh: readonly RewardId[];
  seenOpening: (levelId: number) => boolean;
}): VictoryPlan {
  const queue = queueFromFresh(args.levelId, args.fresh);
  const firstClear = args.fresh.includes('clear');
  if (firstClear && args.levelId < args.levelCount) {
    const nextLevelId = args.levelId + 1;
    if (!args.seenOpening(nextLevelId)) queue.push({ levelId: nextLevelId, kind: 'opening' });
    return { queue, after: 'next-level', nextLevelId };
  }
  return { queue, after: 'settlement' };
}
