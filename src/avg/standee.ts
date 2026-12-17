import { portraitKey } from './art';

export type SpeakerSide = 'narration' | 'player' | 'npc';
export type StandeeFrame = 'base' | 'talk' | 'blink';

/** Milliseconds between revealed characters. The first character is shown at once. */
export const TYPE_CHAR_MS = 36;

/** One blink. Kept inside the 120–160ms range. */
export const BLINK_MS = 140;

/** A short close between the two halves of a double-blink. */
const BLINK_GAP_MS = 100;

/**
 * Mouth closes while the latest revealed character is one of these.
 * The next non-pause character opens it again, on the speech beat.
 */
const TALK_PAUSE = /[，。！？…—、]/;

/** Open/close pairs, in milliseconds. Uneven on purpose so speech is not a metronome. */
const TALK_BEATS = [
  { open: 150, close: 90 },
  { open: 180, close: 70 },
  { open: 130, close: 110 },
  { open: 170, close: 100 },
  { open: 140, close: 80 },
] as const;

export function revealedCount(text: string, elapsedMs: number, reducedMotion: boolean): number {
  const total = Array.from(text).length;
  if (reducedMotion || total === 0) return total;
  if (elapsedMs < 0) return 0;
  return Math.min(total, 1 + Math.floor(elapsedMs / TYPE_CHAR_MS));
}

export function typewriterParts(text: string, shown: number): { typed: string; rest: string } {
  const chars = Array.from(text);
  const count = Math.max(0, Math.min(chars.length, shown));
  return { typed: chars.slice(0, count).join(''), rest: chars.slice(count).join('') };
}

/** True only while this speaker's line is still being revealed. Narration never speaks. */
export function isActivelySpeaking(args: {
  side: SpeakerSide;
  shown: number;
  textLength: number;
  reducedMotion: boolean;
}): boolean {
  if (args.reducedMotion || args.side === 'narration') return false;
  return args.shown < args.textLength;
}

/** Mouth-open beat. Closed on a pause mark, and closed whenever the line is not being spoken. */
export function mouthOpen(args: { speaking: boolean; elapsedMs: number; revealedText: string }): boolean {
  if (!args.speaking) return false;
  const last = Array.from(args.revealedText).at(-1) ?? '';
  if (TALK_PAUSE.test(last)) return false;
  let cursor = 0;
  const at = Math.max(0, args.elapsedMs);
  for (let i = 0; i < 64; i++) {
    const beat = TALK_BEATS[i % TALK_BEATS.length];
    if (at < cursor + beat.open) return true;
    cursor += beat.open;
    if (at < cursor + beat.close) return false;
    cursor += beat.close;
  }
  return false;
}

export function portraitSeed(file: string): number {
  let hash = 2166136261;
  for (const char of file) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

/** 3.5–6.5s between blinks. Every fifth cycle blinks twice. */
export function blinkPeriodMs(seed: number): number {
  return 3500 + (seed % 3001);
}

export function isBlinking(nowMs: number, seed: number): boolean {
  const period = blinkPeriodMs(seed);
  const shifted = Math.max(0, nowMs) + (seed % period);
  const into = shifted % period;
  const cycle = Math.floor(shifted / period);
  const start = Math.floor(period * 0.55);
  if (into >= start && into < start + BLINK_MS) return true;
  if (cycle % 5 === 4) {
    const second = start + BLINK_MS + BLINK_GAP_MS;
    if (into >= second && into < second + BLINK_MS) return true;
  }
  return false;
}

/**
 * Costume identity for the breath clock. Mood faces share the body they sit on,
 * and narration keeps the plate already showing, so the inhale does not restart.
 * The protagonist is one hooded plate for every typed name.
 */
export function breathIdentity(file: string, side: SpeakerSide): string {
  if (side === 'player') return 'protagonist';
  return portraitKey(file).replace(/-mood-(?:soft|shy|warm|tense)$/, '');
}

export interface BreathTiming {
  durationMs: number;
  delayMs: number;
  /** Player sway leans the other way, so a speaker change is not the same loop. */
  mirror: boolean;
}

export function breathTiming(file: string, side: SpeakerSide): BreathTiming {
  const seed = portraitSeed(breathIdentity(file, side));
  const durationMs = 4500 + (seed % 1100);
  return {
    durationMs,
    delayMs: -(seed % durationMs),
    mirror: side === 'player',
  };
}

/**
 * Talk wins while the line is being spoken. Blink only while idle.
 * A missing diff stays on the base plate.
 */
export function standeeFrame(args: {
  reducedMotion: boolean;
  speaking: boolean;
  mouthOpen: boolean;
  blink: boolean;
  hasTalk: boolean;
  hasBlink: boolean;
}): StandeeFrame {
  if (args.reducedMotion) return 'base';
  if (args.speaking) return args.mouthOpen && args.hasTalk ? 'talk' : 'base';
  if (args.blink && args.hasBlink) return 'blink';
  return 'base';
}
