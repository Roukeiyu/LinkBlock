import type { RewardId } from '../rewards';
import { type AvgChapter, type AvgLine, type SceneKind, linesOf } from './script';

export interface SceneRef { levelId: number; kind: SceneKind }

export const SCENE_KINDS: readonly SceneKind[] = ['main', 'extra', 'reward'];

const REWARD_ORDER: readonly RewardId[] = ['clear', 'ninety', 'perfect'];

const KIND_FOR_REWARD: Record<RewardId, SceneKind> = { clear: 'main', ninety: 'extra', perfect: 'reward' };

export function sceneKey(ref: SceneRef): string {
  return `${ref.levelId}:${ref.kind}`;
}

export function parseSceneKey(key: string): SceneRef | undefined {
  const match = /^([1-9]|1\d|20):(main|extra|reward)$/.exec(key);
  if (!match) return undefined;
  return { levelId: Number(match[1]), kind: match[2] as SceneKind };
}

/** Newly earned rewards, in reading order: main, then full-health extra, then monster reward. */
export function queueFromFresh(levelId: number, fresh: readonly RewardId[]): SceneRef[] {
  const earned = new Set(fresh);
  return REWARD_ORDER.filter(id => earned.has(id)).map(id => ({ levelId, kind: KIND_FOR_REWARD[id] }));
}

export function sceneUnlocked(rewards: { clear: boolean; ninety: boolean; perfect: boolean }, kind: SceneKind): boolean {
  if (kind === 'main') return rewards.clear;
  if (kind === 'extra') return rewards.ninety;
  return rewards.perfect;
}

export interface ScriptBook {
  lineCount(ref: SceneRef): number;
  line(ref: SceneRef, index: number): AvgLine;
}

export function bookFromChapters(chapters: readonly AvgChapter[]): ScriptBook {
  const byId = new Map(chapters.map(chapter => [chapter.levelId, chapter]));
  const lines = (ref: SceneRef) => {
    const chapter = byId.get(ref.levelId);
    if (!chapter) throw new Error(`missing chapter ${ref.levelId}`);
    return linesOf(chapter, ref.kind);
  };
  return {
    lineCount: ref => lines(ref).length,
    line: (ref, index) => lines(ref)[index],
  };
}

export interface PlayState {
  queue: SceneRef[];
  sceneIndex: number;
  lineIndex: number;
  auto: boolean;
  logOpen: boolean;
}

export function startPlayback(queue: readonly SceneRef[]): PlayState {
  return { queue: queue.map(ref => ({ ...ref })), sceneIndex: 0, lineIndex: 0, auto: false, logOpen: false };
}

export interface AdvanceResult {
  state: PlayState;
  /** Scenes finished by this action, including ones skipped. */
  seen: SceneRef[];
  finished: boolean;
}

function clone(state: PlayState, patch: Partial<PlayState> = {}): PlayState {
  return { ...state, queue: state.queue.map(ref => ({ ...ref })), ...patch };
}

export function advance(state: PlayState, book: ScriptBook): AdvanceResult {
  const ref = state.queue[state.sceneIndex];
  if (!ref) return { state, seen: [], finished: true };
  const lastLine = state.lineIndex >= book.lineCount(ref) - 1;
  if (!lastLine) return { state: clone(state, { lineIndex: state.lineIndex + 1, logOpen: false }), seen: [], finished: false };
  const next = state.sceneIndex + 1;
  if (next >= state.queue.length) return { state: clone(state, { logOpen: false }), seen: [ref], finished: true };
  return { state: clone(state, { sceneIndex: next, lineIndex: 0, logOpen: false }), seen: [ref], finished: false };
}

/** Step back one line. From the first line of a later scene, return to the previous scene's last line. */
export function back(state: PlayState, book: ScriptBook): PlayState {
  if (state.lineIndex > 0) return clone(state, { lineIndex: state.lineIndex - 1, logOpen: false });
  if (state.sceneIndex <= 0) return state;
  const sceneIndex = state.sceneIndex - 1;
  const ref = state.queue[sceneIndex];
  return clone(state, { sceneIndex, lineIndex: Math.max(0, book.lineCount(ref) - 1), logOpen: false });
}

export function skipScene(state: PlayState, book: ScriptBook): AdvanceResult {
  const ref = state.queue[state.sceneIndex];
  if (!ref) return { state, seen: [], finished: true };
  const next = state.sceneIndex + 1;
  if (next >= state.queue.length) return { state: clone(state, { lineIndex: Math.max(0, book.lineCount(ref) - 1), logOpen: false }), seen: [ref], finished: true };
  return { state: clone(state, { sceneIndex: next, lineIndex: 0, logOpen: false }), seen: [ref], finished: false };
}

export function skipAll(state: PlayState): AdvanceResult {
  const seen = state.queue.slice(state.sceneIndex);
  const last = state.queue.length - 1;
  return { state: clone(state, { sceneIndex: Math.max(0, last), logOpen: false }), seen, finished: true };
}

export function toggleAuto(state: PlayState): PlayState {
  return clone(state, { auto: !state.auto });
}

export function toggleLog(state: PlayState): PlayState {
  return clone(state, { logOpen: !state.logOpen });
}

export interface PlayView {
  ref: SceneRef;
  line: AvgLine;
  lineIndex: number;
  lineCount: number;
  sceneIndex: number;
  sceneCount: number;
  canBack: boolean;
  /** Lines already revealed in this scene, including the current one. */
  log: AvgLine[];
}

export function viewOf(state: PlayState, book: ScriptBook): PlayView | undefined {
  const ref = state.queue[state.sceneIndex];
  if (!ref) return undefined;
  const lineCount = book.lineCount(ref);
  const lineIndex = Math.min(state.lineIndex, lineCount - 1);
  const all = Array.from({ length: lineIndex + 1 }, (_, index) => book.line(ref, index));
  return {
    ref, line: all[lineIndex], lineIndex, lineCount,
    sceneIndex: state.sceneIndex, sceneCount: state.queue.length,
    canBack: lineIndex > 0 || state.sceneIndex > 0,
    log: all,
  };
}

/** Milliseconds before auto-advance, long enough to read the line. */
export function autoDelayMs(text: string): number {
  const chars = text.match(/\p{Script=Han}/gu)?.length ?? text.length;
  return Math.min(8000, 1600 + chars * 48);
}
