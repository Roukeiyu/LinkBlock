import { artworkRevision } from '../levels';
import type { CharacterForm } from './form';
import type { SceneKind, AvgLine, CutoutId, ExpressionId } from './script';

export type PlateBg = 'clear' | 'boss';

export function cutoutFile(levelId: number, cutout: CutoutId): string {
  return `review/cutouts/${levelId}-${cutout}.webp`;
}

/** Hooded player standee. One plate for every name the player types. */
export const PROTAGONIST_CUTOUT = 'review/cutouts/protagonist.webp';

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

/** 魔物相认 is authored with `@monster`, so 人形 has to map those plates back. */
const HUMAN_PLATE: Record<CutoutId, CutoutId> = {
  human: 'human',
  'human-ninety': 'human-ninety',
  'human-perfect': 'human-perfect',
  monster: 'human',
  'monster-ninety': 'human-ninety',
  'monster-perfect': 'human-perfect',
};

/**
 * Every scene follows the character-form setting, including 魔物相认.
 * 满血 (ninety) and 击破 (perfect) are clothing differentials, not moods. Extra scenes stay on the
 * normal standee until a line tags `@human-ninety`.
 */
export function defaultCutout(_kind: SceneKind, form: CharacterForm = 'human'): CutoutId {
  return form === 'monster' ? 'monster' : 'human';
}

function plateForForm(cutout: CutoutId, kind: SceneKind, form: CharacterForm): CutoutId {
  if (kind === 'reward') return form === 'monster' ? MONSTER_PLATE[cutout] : HUMAN_PLATE[cutout];
  if (form === 'human') return cutout;
  return MONSTER_PLATE[cutout];
}

/**
 * Explicit `@none` and `@human-ninety` tags win on opening / main / extra.
 * A human plate there follows the form, so monster form does not keep a human standee.
 * An explicit `@monster` tag on those scenes stays the monster plate.
 * 魔物相认 is tagged `@monster` in the script, and that plate still follows 角色形态.
 * `@mood` never selects a costume. Ninety and perfect stay clothing, not expressions.
 */
export function expressionCutout(kind: SceneKind, line: AvgLine, form: CharacterForm = 'human'): CutoutId | null | undefined {
  if (line.cutout !== undefined) return line.cutout === null ? null : plateForForm(line.cutout, kind, form);
  return undefined;
}

/** Face portraits for the normal cutout. smile and hurt stay on that cutout. */
function portraitMood(mood: ExpressionId | undefined): mood is 'soft' | 'shy' | 'warm' | 'tense' {
  return mood === 'soft' || mood === 'shy' || mood === 'warm' || mood === 'tense';
}

function portraitForm(cutout: CutoutId): 'human' | 'monster' | null {
  return cutout === 'human' || cutout === 'monster' ? cutout : null;
}

export function expressionPortrait(levelId: number, form: 'human' | 'monster', mood: 'soft' | 'shy' | 'warm' | 'tense'): string {
  return `review/expressions/${levelId}-${form}-mood-${mood}.webp`;
}

/**
 * Level 17's white shirt has soft and tense faces. Other moods and other costumes
 * stay on the plain plate, so a mood never changes ninety into the default outfit or into perfect.
 */
function ninetyMoodPortrait(levelId: number, figure: CutoutId, mood: ExpressionId | undefined): string | null {
  if (levelId !== 17 || (mood !== 'soft' && mood !== 'tense')) return null;
  if (figure !== 'human-ninety' && figure !== 'monster-ninety') return null;
  const form = figure === 'monster-ninety' ? 'monster' : 'human';
  return `review/expressions/${levelId}-${form}-ninety-mood-${mood}.webp`;
}

export function defaultBackground(kind: SceneKind): PlateBg {
  return kind === 'reward' ? 'boss' : 'clear';
}

/**
 * Cutout layered on the completed plate. A checkerboard is never used in play.
 * soft / shy / warm / tense swap the face on the normal cutout.
 * Level 17's ninety costume also has soft and tense faces. Every other ninety or perfect line keeps that costume plate.
 * smile, hurt, and an untagged line keep the costume plate, which for the normal cutout is the default portrait.
 */
export function scenePlate(levelId: number, kind: SceneKind, line: AvgLine, form: CharacterForm = 'human'): { background: string; cutout: string | null } {
  const bg = line.bg ?? defaultBackground(kind);
  const background = backgroundFile(levelId, bg);
  const resolved = expressionCutout(kind, line, form);
  const figure = resolved === undefined ? defaultCutout(kind, form) : resolved;
  if (!figure) return { background, cutout: null };
  const ninetyFace = ninetyMoodPortrait(levelId, figure, line.expression);
  if (ninetyFace) return { background, cutout: ninetyFace };
  const formOfPortrait = portraitForm(figure);
  if (formOfPortrait && portraitMood(line.expression)) {
    return { background, cutout: expressionPortrait(levelId, formOfPortrait, line.expression) };
  }
  return { background, cutout: cutoutFile(levelId, figure) };
}

/**
 * One figure. Player speech replaces the level plate with the protagonist.
 * Narration and NPC speech keep the scene plate, including an empty shot.
 */
export function spokenCutout(sceneCutout: string | null, side: 'narration' | 'player' | 'npc'): string | null {
  if (side === 'player') return PROTAGONIST_CUTOUT;
  return sceneCutout;
}

export function plateUrl(file: string): string {
  return `${file}${artworkRevision(file)}`;
}

export type StandeeDiffKind = 'talk' | 'blink';

export interface StandeeDiff {
  talk?: string;
  blink?: string;
}

/**
 * Mouth-open (`talk`) and blink plates, keyed by the portrait file already on the standee
 * (`scenePlate` / `spokenCutout`). Filename convention, masters under `art/review/expressions/`:
 *   `<portrait-key>-talk.webp`
 *   `<portrait-key>-blink.webp`
 * where `portraitKey` is the file stem (`1-human`, `1-human-mood-soft`, `protagonist`, …).
 * Level 1 卢坎's human plate is `review/cutouts/1-human.webp` (key `1-human`).
 * His talk and blink masters are registered below. Anything absent here is breathing and
 * speaking cadence only — the view must not request a URL.
 */
export const STANDEE_DIFFS: Readonly<Record<string, StandeeDiff>> = {
  'review/cutouts/1-human.webp': {
    talk: standeeDiffFile('1-human', 'talk'),
    blink: standeeDiffFile('1-human', 'blink'),
  },
};

/** `review/cutouts/1-human.webp` → `1-human`. Query strings are ignored. */
export function portraitKey(file: string): string {
  const name = file.split('/').pop() ?? file;
  return name.replace(/\.webp(?:\?.*)?$/, '');
}

export function standeeDiffFile(key: string, kind: StandeeDiffKind): string {
  return `review/expressions/${key}-${kind}.webp`;
}

/** Diffs for the portrait on screen. Missing talk or blink stays null so nothing is fetched. */
export function resolveStandeeDiffs(
  file: string,
  registry: Readonly<Record<string, StandeeDiff>> = STANDEE_DIFFS,
): { talk: string | null; blink: string | null } {
  const entry = registry[file];
  return { talk: entry?.talk ?? null, blink: entry?.blink ?? null };
}
