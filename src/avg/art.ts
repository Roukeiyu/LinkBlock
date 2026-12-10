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

/**
 * Reward scenes always use the monster plates. Other scenes follow the character-form setting.
 * 满血 (ninety) and 击破 (perfect) are clothing differentials, not moods. Extra scenes stay on the
 * normal standee until a line tags `@human-ninety`.
 */
export function defaultCutout(kind: SceneKind, form: CharacterForm = 'human'): CutoutId {
  if (kind === 'reward') return 'monster';
  return form === 'monster' ? 'monster' : 'human';
}

function plateForForm(cutout: CutoutId, kind: SceneKind, form: CharacterForm): CutoutId {
  if (kind === 'reward' || form === 'human') return cutout;
  return MONSTER_PLATE[cutout];
}

/**
 * Explicit `@none` and `@human-ninety` tags win.
 * A human plate on opening / main / extra follows the form, so monster form does not keep a human standee.
 * `@mood` never selects a costume. Ninety and perfect stay clothing, not expressions.
 */
export function expressionCutout(kind: SceneKind, line: AvgLine, form: CharacterForm = 'human'): CutoutId | null | undefined {
  if (line.cutout !== undefined) return line.cutout === null ? null : plateForForm(line.cutout, kind, form);
  return undefined;
}

/** Face portraits exist only for the normal cutout. smile and hurt stay on that cutout. */
function portraitMood(mood: ExpressionId | undefined): mood is 'soft' | 'shy' | 'warm' | 'tense' {
  return mood === 'soft' || mood === 'shy' || mood === 'warm' || mood === 'tense';
}

function portraitForm(cutout: CutoutId): 'human' | 'monster' | null {
  return cutout === 'human' || cutout === 'monster' ? cutout : null;
}

export function expressionPortrait(levelId: number, form: 'human' | 'monster', mood: 'soft' | 'shy' | 'warm' | 'tense'): string {
  return `review/expressions/${levelId}-${form}-mood-${mood}.webp`;
}

export function defaultBackground(kind: SceneKind): PlateBg {
  return kind === 'reward' ? 'boss' : 'clear';
}

/**
 * Cutout layered on the completed plate. A checkerboard is never used in play.
 * soft / shy / warm / tense swap the face on the normal cutout only.
 * A ninety or perfect costume stays on that costume: there is no expression plate for those clothes.
 * smile, hurt, and an untagged line keep the costume plate, which for the normal cutout is the default portrait.
 */
export function scenePlate(levelId: number, kind: SceneKind, line: AvgLine, form: CharacterForm = 'human'): { background: string; cutout: string | null } {
  const bg = line.bg ?? defaultBackground(kind);
  const background = backgroundFile(levelId, bg);
  const resolved = expressionCutout(kind, line, form);
  const figure = resolved === undefined ? defaultCutout(kind, form) : resolved;
  if (!figure) return { background, cutout: null };
  const formOfPortrait = portraitForm(figure);
  if (formOfPortrait && portraitMood(line.expression)) {
    return { background, cutout: expressionPortrait(levelId, formOfPortrait, line.expression) };
  }
  return { background, cutout: cutoutFile(levelId, figure) };
}

export function plateUrl(file: string): string {
  return `${file}${artworkRevision(file)}`;
}
