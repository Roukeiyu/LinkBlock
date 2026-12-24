import type { RewardId } from '../rewards';
import { type AvgChapter, type AvgLine, type SceneKind, linesOf } from './script';

export interface SceneRef { levelId: number; kind: SceneKind }

export const SCENE_KINDS: readonly SceneKind[] = ['meet', 'meetClear', 'gift', 'giftClear', 'hidden', 'hiddenClear'];

const REWARD_ORDER: readonly RewardId[] = ['clear', 'ninety', 'perfect'];

const KIND_FOR_REWARD: Record<RewardId, SceneKind> = { clear: 'meetClear', ninety: 'giftClear', perfect: 'hiddenClear' };

export function sceneKey(ref: SceneRef): string {
  return `${ref.levelId}:${ref.kind}`;
}

export function parseSceneKey(key: string): SceneRef | undefined {
  const match = /^([1-9]|1\d|20):(meet|meetClear|gift|giftClear|hidden|hiddenClear|opening|main|extra|reward)$/.exec(key);
  if (!match) return undefined;
  const legacy: Record<string, SceneKind> = { opening: 'meet', main: 'giftClear', extra: 'hiddenClear', reward: 'hiddenClear' };
  const kind = (legacy[match[2]] ?? match[2]) as SceneKind;
  return { levelId: Number(match[1]), kind };
}

/** Newly earned CGs play their matching post-clear scene. */
export function queueFromFresh(levelId: number, fresh: readonly RewardId[]): SceneRef[] {
  const earned = new Set(fresh);
  return REWARD_ORDER.filter(id => earned.has(id)).map(id => ({ levelId, kind: KIND_FOR_REWARD[id] }));
}

export function sceneUnlocked(rewards: { clear: boolean; ninety: boolean; perfect: boolean }, kind: SceneKind): boolean {
  if (kind === 'meet') return false;
  if (kind === 'meetClear' || kind === 'gift') return rewards.clear;
  if (kind === 'giftClear' || kind === 'hidden') return rewards.ninety;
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
  /** Option index whose reply is on screen. Null means the prompt, with buttons if this line chooses. */
  reply: number | null;
  /** Picks in the current scene, by line index. Missing entries are unanswered. */
  picks: number[];
  auto: boolean;
  logOpen: boolean;
  /**
   * Earliest scene 「上一句」 may return to. Raised to the new scene as soon as
   * playback crosses into another level, including while the black card is up.
   */
  chapterFloor: number;
}

export function startPlayback(queue: readonly SceneRef[]): PlayState {
  return { queue: queue.map(ref => ({ ...ref })), sceneIndex: 0, lineIndex: 0, reply: null, picks: [], auto: false, logOpen: false, chapterFloor: 0 };
}

export interface ChoiceDefault { levelId: number; kind: SceneKind; lineIndex: number; optionIndex: number }

export interface AdvanceResult {
  state: PlayState;
  /** Scenes finished by this action, including ones skipped. */
  seen: SceneRef[];
  finished: boolean;
  /** The current line is a choice and is still waiting for a click. */
  needsChoice: boolean;
  /** Choices a skip resolved with the neutral first option, or a pick already made. */
  defaults: ChoiceDefault[];
  /** The action entered a scene whose level differs from the one just left. */
  crossedChapter: boolean;
}

function clone(state: PlayState, patch: Partial<PlayState> = {}): PlayState {
  return { ...state, queue: state.queue.map(ref => ({ ...ref })), picks: state.picks.slice(), ...patch };
}

function currentLine(state: PlayState, book: ScriptBook): AvgLine | undefined {
  const ref = state.queue[state.sceneIndex];
  if (!ref) return undefined;
  return book.line(ref, state.lineIndex);
}

export function waitingForChoice(state: PlayState, book: ScriptBook): boolean {
  if (state.reply !== null) return false;
  return Boolean(currentLine(state, book)?.choice?.length);
}

/** First option. Skipping a scene uses this so the script can continue without a click. */
export function defaultChoiceIndex(): number {
  return 0;
}

function defaultsIn(ref: SceneRef, book: ScriptBook, picks: readonly number[]): ChoiceDefault[] {
  const found: ChoiceDefault[] = [];
  for (let lineIndex = 0; lineIndex < book.lineCount(ref); lineIndex++) {
    const choice = book.line(ref, lineIndex).choice;
    if (!choice?.length) continue;
    const picked = picks[lineIndex];
    const optionIndex = picked >= 0 && picked < choice.length ? picked : defaultChoiceIndex();
    found.push({ levelId: ref.levelId, kind: ref.kind, lineIndex, optionIndex });
  }
  return found;
}

/** Move to another queued scene. A different level seals 「上一句」 at that scene. */
function enterScene(state: PlayState, sceneIndex: number): { state: PlayState; crossedChapter: boolean } {
  const previous = state.queue[state.sceneIndex];
  const next = state.queue[sceneIndex];
  const crossedChapter = previous.levelId !== next.levelId;
  return {
    crossedChapter,
    state: clone(state, {
      sceneIndex,
      lineIndex: 0,
      reply: null,
      picks: [],
      logOpen: false,
      chapterFloor: crossedChapter ? sceneIndex : state.chapterFloor,
    }),
  };
}

function finishScene(state: PlayState): AdvanceResult {
  const ref = state.queue[state.sceneIndex];
  const next = state.sceneIndex + 1;
  if (next >= state.queue.length) return { state: clone(state, { reply: null, logOpen: false }), seen: [ref], finished: true, needsChoice: false, defaults: [], crossedChapter: false };
  const entered = enterScene(state, next);
  return { state: entered.state, seen: [ref], finished: false, needsChoice: false, defaults: [], crossedChapter: entered.crossedChapter };
}

export function advance(state: PlayState, book: ScriptBook): AdvanceResult {
  const ref = state.queue[state.sceneIndex];
  if (!ref) return { state, seen: [], finished: true, needsChoice: false, defaults: [], crossedChapter: false };
  if (waitingForChoice(state, book)) return { state, seen: [], finished: false, needsChoice: true, defaults: [], crossedChapter: false };
  const lastLine = state.lineIndex >= book.lineCount(ref) - 1;
  if (state.reply !== null) {
    if (lastLine) return finishScene(state);
    return { state: clone(state, { lineIndex: state.lineIndex + 1, reply: null, logOpen: false }), seen: [], finished: false, needsChoice: false, defaults: [], crossedChapter: false };
  }
  if (!lastLine) return { state: clone(state, { lineIndex: state.lineIndex + 1, reply: null, logOpen: false }), seen: [], finished: false, needsChoice: false, defaults: [], crossedChapter: false };
  return finishScene(state);
}

export function choose(state: PlayState, book: ScriptBook, optionIndex: number): PlayState {
  const line = currentLine(state, book);
  if (!line?.choice || state.reply !== null) return state;
  if (optionIndex < 0 || optionIndex >= line.choice.length) return state;
  const picks = state.picks.slice();
  picks[state.lineIndex] = optionIndex;
  return clone(state, { reply: optionIndex, picks, logOpen: false });
}

/**
 * Step back one line. From a reply, return to its choice. From the next line, return to the reply that was picked.
 * 「上一句」 and the arrow keys both come through here. chapterFloor stops either from re-entering a finished chapter.
 */
export function back(state: PlayState, book: ScriptBook): PlayState {
  if (state.reply !== null) return clone(state, { reply: null, logOpen: false });
  if (state.lineIndex > 0) {
    const lineIndex = state.lineIndex - 1;
    const ref = state.queue[state.sceneIndex];
    const previous = book.line(ref, lineIndex);
    const picked = state.picks[lineIndex];
    const reply = previous.choice && picked >= 0 && picked < previous.choice.length ? picked : null;
    return clone(state, { lineIndex, reply, logOpen: false });
  }
  if (state.sceneIndex <= state.chapterFloor) return state;
  const sceneIndex = state.sceneIndex - 1;
  const ref = state.queue[sceneIndex];
  return clone(state, { sceneIndex, lineIndex: Math.max(0, book.lineCount(ref) - 1), reply: null, picks: [], logOpen: false });
}

export function skipScene(state: PlayState, book: ScriptBook): AdvanceResult {
  const ref = state.queue[state.sceneIndex];
  if (!ref) return { state, seen: [], finished: true, needsChoice: false, defaults: [], crossedChapter: false };
  const defaults = defaultsIn(ref, book, state.picks);
  const next = state.sceneIndex + 1;
  if (next >= state.queue.length) {
    return {
      state: clone(state, { lineIndex: Math.max(0, book.lineCount(ref) - 1), reply: null, logOpen: false }),
      seen: [ref], finished: true, needsChoice: false, defaults, crossedChapter: false,
    };
  }
  const entered = enterScene(state, next);
  return { state: entered.state, seen: [ref], finished: false, needsChoice: false, defaults, crossedChapter: entered.crossedChapter };
}

export function skipAll(state: PlayState, book: ScriptBook): AdvanceResult {
  const defaults: ChoiceDefault[] = [];
  for (let index = state.sceneIndex; index < state.queue.length; index++) {
    const ref = state.queue[index];
    defaults.push(...defaultsIn(ref, book, index === state.sceneIndex ? state.picks : []));
  }
  const seen = state.queue.slice(state.sceneIndex);
  const last = state.queue.length - 1;
  return { state: clone(state, { sceneIndex: Math.max(0, last), reply: null, logOpen: false }), seen, finished: true, needsChoice: false, defaults, crossedChapter: false };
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
  waitingChoice: boolean;
  choices: { label: string }[];
}

export function viewOf(state: PlayState, book: ScriptBook): PlayView | undefined {
  const ref = state.queue[state.sceneIndex];
  if (!ref) return undefined;
  const lineCount = book.lineCount(ref);
  const lineIndex = Math.min(state.lineIndex, lineCount - 1);
  const scriptLine = book.line(ref, lineIndex);
  const waitingChoice = waitingForChoice(state, book);
  const option = scriptLine.choice && state.reply !== null ? scriptLine.choice[state.reply] : undefined;
  const line: AvgLine = option
    ? {
        speaker: option.speaker,
        text: option.reply,
        ...(scriptLine.cutout !== undefined ? { cutout: scriptLine.cutout } : {}),
        ...(scriptLine.cgVariant ? { cgVariant: scriptLine.cgVariant } : {}),
        ...(option.expression ? { expression: option.expression } : {}),
      }
    : scriptLine;
  const log = Array.from({ length: lineIndex + 1 }, (_, index) => index === lineIndex ? line : book.line(ref, index));
  return {
    ref, line, lineIndex, lineCount,
    sceneIndex: state.sceneIndex, sceneCount: state.queue.length,
    canBack: state.reply !== null || lineIndex > 0 || state.sceneIndex > state.chapterFloor,
    log,
    waitingChoice,
    choices: waitingChoice ? scriptLine.choice!.map(item => ({ label: item.label })) : [],
  };
}

/** Milliseconds before auto-advance, long enough to read the line. */
export function autoDelayMs(text: string): number {
  const chars = text.match(/\p{Script=Han}/gu)?.length ?? text.length;
  return Math.min(8000, 1600 + chars * 48);
}
