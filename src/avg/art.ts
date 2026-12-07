import { artworkRevision } from '../levels';
import type { CharacterForm } from './form';
import type { SceneKind, AvgLine, CutoutId, ExpressionId } from './script';

export type PlateBg = 'clear' | 'boss';

export function cutoutFile(levelId: number, cutout: CutoutId): string {
  return `review/cutouts/${levelId}-${cutout}.webp`;
}

export function backgroundFile(levelId: number, bg: PlateBg): string {
  return `review/backgrounds/${levelId}-bg-${bg}.webp`;
}

const MONSTER_PLATE: Record<CutoutId, CutoutId> = {
  human: 'monster',
  'human-ninety': 'monster-ninety',
  'human-perfect': 'monster-perfect',
  monster: 'monster',
  'monster-ninety': 'monster-ninety',
  'monster-perfect': 'monster-perfect',
};

/** Reward scenes always use the monster plates. Other scenes follow the character-form setting. */
export function defaultCutout(kind: SceneKind, form: CharacterForm = 'human'): CutoutId {
  if (kind === 'reward') return 'monster';
  if (form === 'monster') return kind === 'extra' ? 'monster-ninety' : 'monster';
  if (kind === 'extra') return 'human-ninety';
  return 'human';
}

/**
 * Pose standees that already read as a softer or more open mood.
 * tense and hurt have no face plate; callers keep the scene default.
 * Dedicated expression art that would help later: 羞红, 含泪, 怒意, 绷眉, 别过脸.
 */
const HUMAN_MOOD: Partial<Record<ExpressionId, CutoutId>> = {
  soft: 'human-ninety',
  shy: 'human-ninety',
  warm: 'human-perfect',
  smile: 'human-perfect',
};

const MONSTER_MOOD: Partial<Record<ExpressionId, CutoutId>> = {
  soft: 'monster-ninety',
  shy: 'monster-ninety',
  warm: 'monster-perfect',
  smile: 'monster-perfect',
};

function plateForForm(cutout: CutoutId, kind: SceneKind, form: CharacterForm): CutoutId {
  if (kind === 'reward' || form === 'human') return cutout;
  return MONSTER_PLATE[cutout];
}

/**
 * Explicit `@none` and `@monster` tags win.
 * A human plate on opening / main / extra follows the form, so monster form does not keep a human standee.
 * An expression with no plate returns undefined so the scene default is used.
 */
export function expressionCutout(kind: SceneKind, line: AvgLine, form: CharacterForm = 'human'): CutoutId | null | undefined {
  if (line.cutout !== undefined) return line.cutout === null ? null : plateForForm(line.cutout, kind, form);
  if (!line.expression) return undefined;
  const table = kind === 'reward' || form === 'monster' ? MONSTER_MOOD : HUMAN_MOOD;
  return table[line.expression];
}

export function defaultBackground(kind: SceneKind): PlateBg {
  return kind === 'reward' ? 'boss' : 'clear';
}

/** Cutout layered on the completed plate. A checkerboard is never used in play. */
export function scenePlate(levelId: number, kind: SceneKind, line: AvgLine, form: CharacterForm = 'human'): { background: string; cutout: string | null } {
  const bg = line.bg ?? defaultBackground(kind);
  const resolved = expressionCutout(kind, line, form);
  const figure = resolved === undefined ? defaultCutout(kind, form) : resolved;
  return {
    background: backgroundFile(levelId, bg),
    cutout: figure ? cutoutFile(levelId, figure) : null,
  };
}

export function plateUrl(file: string): string {
  return `${file}${artworkRevision(file)}`;
}
