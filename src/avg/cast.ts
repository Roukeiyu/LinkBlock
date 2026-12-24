import { PROTAGONIST_CUTOUT, scenePlate } from './art';
import type { CharacterForm } from './form';
import { presentLine } from './present';
import type { AvgLine, SceneKind } from './script';
import { speechSide } from './speaker';
import type { SpeakerSide } from './standee';

/** Opacity fade for a standee entering or leaving. Inside the 260–350ms range. */
export const STANDEE_FADE_MS = 320;

export type FadePhase = 'off' | 'entering' | 'on' | 'leaving';

export type StandeeAnchor = 'center' | 'left' | 'right';

/**
 * Next fade phase. Reduced motion snaps. A standee that is already entering or
 * leaving keeps that phase so a repaint does not restart the fade.
 * Coming back while a fade-out is running starts a fade-in again.
 */
export function resolveFade(phase: FadePhase, present: boolean, reducedMotion: boolean): FadePhase {
  if (reducedMotion) return present ? 'on' : 'off';
  if (present) return phase === 'on' || phase === 'entering' ? phase : 'entering';
  return phase === 'off' || phase === 'leaving' ? phase : 'leaving';
}

/** The resting phase after the fade duration. */
export function settleFade(phase: FadePhase): FadePhase {
  if (phase === 'entering') return 'on';
  if (phase === 'leaving') return 'off';
  return phase;
}

export interface StandeeCast {
  present: boolean;
  /** Last plate. Kept while the standee fades out, so the exit stays visible. */
  file: string | null;
  anchor: StandeeAnchor;
  /** Full brightness. Narration lights nobody. */
  lit: boolean;
}

export interface StageCast {
  side: SpeakerSide;
  npc: StandeeCast;
  player: StandeeCast;
}

function shownBeat(line: AvgLine, optionIndex: number | null): AvgLine {
  if (optionIndex === null || !line.choice) return line;
  if (optionIndex < 0 || optionIndex >= line.choice.length) return line;
  const option = line.choice[optionIndex]!;
  return {
    speaker: option.speaker,
    text: option.reply,
    ...(line.cutout !== undefined ? { cutout: line.cutout } : {}),
    ...(line.bg ? { bg: line.bg } : {}),
    ...(line.cgVariant ? { cgVariant: line.cgVariant } : {}),
    ...(option.expression ? { expression: option.expression } : {}),
    ...(line.askName ? { askName: true } : {}),
    ...(line.enter ? { enter: true } : {}),
  };
}

function chosenIndex(line: AvgLine, pick: number | undefined): number | null {
  if (!line.choice || pick === undefined || pick < 0 || pick >= line.choice.length) return null;
  return pick;
}

/**
 * Who is on stage at this line, derived only from the scene prefix.
 * 「我」 counts from a player line or an ask-name prompt. Stepping the index
 * backward drops anyone who had not entered yet.
 * `@none` is an empty shot: both standees leave for that line, then anyone
 * already introduced returns on the next plate. They fade out in the slots
 * they occupied, and do not slide away during the exit.
 */
export function stageCast(args: {
  levelId: number;
  kind: SceneKind;
  form?: CharacterForm;
  playerName: string;
  lines: readonly AvgLine[];
  lineIndex?: number;
  reply?: number | null;
  picks?: readonly number[];
}): StageCast {
  const form = args.form ?? 'human';
  const lineIndex = Math.min(Math.max(0, args.lineIndex ?? args.lines.length - 1), Math.max(0, args.lines.length - 1));
  let npcOn = false;
  let playerOn = false;
  let npcIntroduced = false;
  let playerIntroduced = false;
  let npcFile: string | null = null;
  let npcAnchor: StandeeAnchor = 'center';
  let playerAnchor: StandeeAnchor = 'right';
  let side: SpeakerSide = 'narration';

  for (let i = 0; i <= lineIndex && i < args.lines.length; i++) {
    const scriptLine = args.lines[i]!;
    const optionIndex = i === lineIndex ? (args.reply ?? null) : chosenIndex(scriptLine, args.picks?.[i]);
    const beat = presentLine(shownBeat(scriptLine, optionIndex), args.playerName);
    const beatSide = speechSide(beat.speaker, args.playerName);
    if (i === lineIndex) side = beatSide;
    if (beat.cutout === null) {
      npcOn = false;
      playerOn = false;
      continue;
    }
    const plate = scenePlate(args.levelId, args.kind, beat, form).cutout;
    if (beatSide === 'player' || beat.askName) playerIntroduced = true;
    if (beatSide === 'npc') {
      npcIntroduced = true;
      if (plate) npcFile = plate;
    } else if (beatSide === 'narration' && plate) {
      npcIntroduced = true;
      if (plate) npcFile = plate;
    } else if (beat.cutout && plate) {
      npcFile = plate;
    }
    npcOn = npcIntroduced;
    playerOn = playerIntroduced;
    if (npcOn && playerOn) npcAnchor = 'left';
    else if (npcOn) npcAnchor = 'center';
    if (playerOn) playerAnchor = 'right';
  }

  return {
    side,
    npc: { present: npcOn, file: npcFile, anchor: npcAnchor, lit: npcOn && side === 'npc' },
    player: {
      present: playerOn,
      file: playerIntroduced ? PROTAGONIST_CUTOUT : null,
      anchor: playerAnchor,
      lit: playerOn && side === 'player',
    },
  };
}
