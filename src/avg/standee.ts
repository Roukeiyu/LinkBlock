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
 * The clock only changes the phase. The chest itself does not sway or mirror.
 */
export function breathIdentity(file: string, side: SpeakerSide): string {
  if (side === 'player') return 'protagonist';
  return portraitKey(file).replace(/-mood-(?:soft|shy|warm|tense)$/, '');
}

export interface BreathTiming {
  durationMs: number;
  delayMs: number;
}

export function breathTiming(file: string, side: SpeakerSide): BreathTiming {
  const seed = portraitSeed(breathIdentity(file, side));
  const durationMs = 4500 + (seed % 1100);
  return {
    durationMs,
    delayMs: -(seed % durationMs),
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

/** One plate of mouth opening. Attack and release each take about this long per step. */
export const MOUTH_STEP_MS = 60;

const MOUTH_PAUSE = /[，。！？…—、\s]/u;

export interface MouthPulse {
  start: number;
  end: number;
  /** 0 rests closed. 1 is the mildest talk plate. Higher values walk further toward the widest plate. */
  peak: number;
}

function mouthSmooth(t: number): number {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}

/**
 * How far this syllable opens. Plates are ordered mild to wide.
 * One plate varies the blend against the closed mouth. Two or more plates
 * keep light syllables on the mildest plate and send stronger ones to the widest,
 * so the path still passes through every plate in between.
 */
export function syllablePeak(seed: number, index: number, ch: string, shapeCount: number): number {
  if (shapeCount <= 0) return 0;
  const code = ch.codePointAt(0) ?? 0;
  let hash = (seed ^ Math.imul(index + 1, 0x9e3779b1) ^ code) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d) >>> 0;
  hash = (hash ^ (hash >>> 15)) >>> 0;
  if (shapeCount === 1) return hash % 3 === 0 ? 0.62 : 1;
  if (hash % 5 <= 1) return 1;
  if (hash % 5 === 2 && shapeCount > 2) return shapeCount - 1;
  return shapeCount;
}

/** Speech pulses for a whole line. Punctuation and spaces are closed rests. */
export function mouthPulses(text: string, seed: number, shapeCount: number): MouthPulse[] {
  const chars = Array.from(text);
  const pulses: MouthPulse[] = [];
  let index = 0;
  let beat = 0;
  let syllable = 0;
  while (index < chars.length) {
    const ch = chars[index]!;
    const start = index * TYPE_CHAR_MS;
    if (MOUTH_PAUSE.test(ch)) {
      let next = index + 1;
      while (next < chars.length && MOUTH_PAUSE.test(chars[next]!)) next++;
      const endAt = next < chars.length ? next * TYPE_CHAR_MS : start + 120;
      pulses.push({ start, end: Math.max(endAt, start + 48), peak: 0 });
      index = next;
      continue;
    }
    const timing = TALK_BEATS[beat % TALK_BEATS.length]!;
    beat += 1;
    const peak = syllablePeak(seed, syllable, ch, shapeCount);
    syllable += 1;
    const duration = timing.open + timing.close;
    let next = index + 1;
    while (next < chars.length && !MOUTH_PAUSE.test(chars[next]!) && next * TYPE_CHAR_MS < start + duration) next++;
    let end = start + duration;
    if (next < chars.length && MOUTH_PAUSE.test(chars[next]!)) end = Math.min(end, next * TYPE_CHAR_MS);
    if (end <= start) end = start + MOUTH_STEP_MS;
    pulses.push({ start, end, peak });
    index = next;
  }
  return pulses;
}

function pulseAt(pulse: MouthPulse, now: number): number {
  if (pulse.peak <= 0) return 0;
  const dur = pulse.end - pulse.start;
  const local = now - pulse.start;
  if (local <= 0 || local >= dur) return 0;
  const travel = MOUTH_STEP_MS * pulse.peak;
  let attack = Math.min(travel, dur * 0.46);
  let release = Math.min(travel, dur * 0.46);
  if (attack + release > dur && attack + release > 0) {
    const scale = dur / (attack + release);
    attack *= scale;
    release *= scale;
  }
  if (local < attack) return pulse.peak * mouthSmooth(local / Math.max(1, attack));
  if (local > dur - release) return pulse.peak * mouthSmooth((dur - local) / Math.max(1, release));
  const hold = (local - attack) / Math.max(1, dur - attack - release);
  const dip = (1 - Math.sin(hold * Math.PI * 2)) * 0.035;
  return pulse.peak - dip;
}

/**
 * Mouth chain at this moment. 0 is closed. 1 is the mildest plate.
 * 2 is the next plate, and so on. Values between integers are blends,
 * so a wide syllable passes through every milder plate on the way up and back down.
 */
export function mouthChain(args: {
  speaking: boolean;
  elapsedMs: number;
  text: string;
  shapeCount: number;
  seed: number;
}): number {
  if (!args.speaking || args.shapeCount <= 0 || args.elapsedMs < 0) return 0;
  for (const pulse of mouthPulses(args.text, args.seed, args.shapeCount)) {
    if (args.elapsedMs < pulse.start || args.elapsedMs >= pulse.end) continue;
    return pulseAt(pulse, args.elapsedMs);
  }
  return 0;
}

/** Move at most one chain step per `msPerUnit`, so a jump cannot skip a mouth shape. */
export function approachChain(current: number, target: number, dtMs: number, msPerUnit = MOUTH_STEP_MS): number {
  if (dtMs <= 0 || msPerUnit <= 0) return current;
  const maxStep = dtMs / msPerUnit;
  const delta = target - current;
  if (Math.abs(delta) <= maxStep) return target;
  return current + Math.sign(delta) * maxStep;
}

/** One flick, from the first outward motion through the spring back to rest. */
export const EAR_TWITCH_MIN_MS = 220;
export const EAR_TWITCH_MAX_MS = 320;

/** Gap from one flick's start to the next. A few seconds, and always longer than the flick. */
export const EAR_TWITCH_GAP_MIN_MS = 2400;
export const EAR_TWITCH_GAP_SPAN_MS = 2800;

function earMix(seed: number, salt: number): number {
  let hash = (seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d) >>> 0;
  return (hash ^ (hash >>> 15)) >>> 0;
}

/** Rest plus flick, irregular per cycle so two portraits do not tick together. */
export function earTwitchPeriodMs(seed: number, cycle: number): number {
  return EAR_TWITCH_GAP_MIN_MS + (earMix(seed, cycle) % (EAR_TWITCH_GAP_SPAN_MS + 1));
}

/** 220–320ms. The length changes with the cycle. */
export function earTwitchDurationMs(seed: number, cycle: number): number {
  const span = EAR_TWITCH_MAX_MS - EAR_TWITCH_MIN_MS;
  return EAR_TWITCH_MIN_MS + (earMix(seed, cycle + 4096) % (span + 1));
}

export type EarTwitchPick = 'left' | 'right' | 'both';

/** One ear most cycles. Both ears share a flick less often. */
export function earTwitchPick(seed: number, cycle: number): EarTwitchPick {
  const n = earMix(seed, cycle + 8192) % 7;
  if (n === 6) return 'both';
  return n < 3 ? 'left' : 'right';
}

/**
 * 0 at the start and end. Rises quickly, then springs back through a small inward dip.
 * `localMs` is the time since this flick started.
 */
export function earTwitchEnvelope(localMs: number, durationMs: number): number {
  if (durationMs <= 0 || localMs <= 0 || localMs >= durationMs) return 0;
  const t = localMs / durationMs;
  const attack = 0.28;
  if (t < attack) return mouthSmooth(t / attack);
  const u = (t - attack) / (1 - attack);
  const settle = 1 - u;
  const wave = Math.cos(u * Math.PI);
  return wave < 0 ? wave * settle * 0.55 : wave * settle;
}

export interface EarTwitchPose {
  left: number;
  right: number;
}

/**
 * Animal-ear flick at `nowMs`. The schedule is fixed by `seed` (the portrait), so it does not
 * drift into a metronome and does not match the other speaker.
 * Speaking is not an input: the ears move on this clock while a line is read and while the portrait waits.
 * Reduced motion holds both ears at rest.
 */
export function earTwitchPose(nowMs: number, seed: number, reducedMotion = false): EarTwitchPose {
  if (reducedMotion) return { left: 0, right: 0 };
  const shifted = Math.max(0, nowMs) + (seed % 4700);
  let origin = 0;
  for (let cycle = 0; cycle < 200000; cycle++) {
    const period = earTwitchPeriodMs(seed, cycle);
    if (shifted < origin + period) {
      const env = earTwitchEnvelope(shifted - origin, earTwitchDurationMs(seed, cycle));
      const pick = earTwitchPick(seed, cycle);
      return {
        left: pick === 'right' ? 0 : env,
        right: pick === 'left' ? 0 : env,
      };
    }
    origin += period;
  }
  return { left: 0, right: 0 };
}

/** Split a chain position into closed-base and talk-plate weights. The weights sum to 1. */
export function weightsFromChain(position: number, shapeCount: number): { closed: number; talks: number[] } {
  const talks = Array.from({ length: Math.max(0, shapeCount) }, () => 0);
  if (shapeCount <= 0 || position <= 0) return { closed: 1, talks };
  const place = Math.min(shapeCount, position);
  const lower = Math.floor(place);
  const frac = place - lower;
  let closed = 0;
  const give = (slot: number, weight: number) => {
    if (weight <= 0) return;
    if (slot <= 0) closed += weight;
    else talks[slot - 1] += weight;
  };
  if (frac === 0) give(lower, 1);
  else {
    give(lower, 1 - frac);
    give(lower + 1, frac);
  }
  return { closed, talks };
}
