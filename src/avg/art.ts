import { artworkRevision, LEVELS, type StageSlot } from '../levels';
import { imageUv, type EarTwitchConfig } from './ears';
import type { CharacterForm } from './form';
import type { SceneKind, AvgLine, CutoutId, ExpressionId, CgVariant } from './script';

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
 * Gift and hidden scenes use the ninety and perfect costume differentials, not moods.
 */
export function defaultCutout(kind: SceneKind, form: CharacterForm = 'human'): CutoutId {
  const monster = form === 'monster';
  if (kind === 'gift' || kind === 'giftClear') return monster ? 'monster-ninety' : 'human-ninety';
  if (kind === 'hidden' || kind === 'hiddenClear') return monster ? 'monster-perfect' : 'human-perfect';
  return monster ? 'monster' : 'human';
}

function plateForForm(cutout: CutoutId, kind: SceneKind, form: CharacterForm): CutoutId {
  if (kind === 'hiddenClear') return form === 'monster' ? MONSTER_PLATE[cutout] : HUMAN_PLATE[cutout];
  if (form === 'human') return cutout;
  return MONSTER_PLATE[cutout];
}

/**
 * Explicit `@none` and `@human-ninety` tags win on opening / main / extra.
 * A human plate there follows the form, so monster form does not keep a human standee.
 * An explicit `@monster` tag on those scenes stays the monster plate.
 * Hidden intimate scenes may tag `@monster`, and that plate still follows 角色形态.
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
  return kind === 'hidden' || kind === 'hiddenClear' ? 'boss' : 'clear';
}

const FORMAL_CG_KINDS = new Set<SceneKind>(['meetClear', 'giftClear', 'hiddenClear']);

/**
 * Chapter ids whose formal CGs play in live AVG and the in-game gallery.
 * Empty keeps `public/cg/` on the art review page only. Add a chapter id to
 * enable that chapter's monster-form plates in the live game.
 */
export const FORMAL_CG_IN_GAME: readonly number[] = [];

/** Chapters whose monster-form formal CGs live under `public/cg/` for the art review page. */
const FORMAL_CG_CHAPTERS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);

/** Review-page file for a chapter formal CG. Live playback uses this only when the chapter is in `FORMAL_CG_IN_GAME`. */
export function formalCgFile(chapterId: number, slot: StageSlot, variant: CgVariant = 1): string | null {
  if (!FORMAL_CG_CHAPTERS.has(chapterId)) return null;
  const suffix = variant === 2 ? '-diff' : '';
  return `cg/${chapterId}/${slot}-monster${suffix}.webp`;
}

function formalCgLive(level: number, monster: boolean): boolean {
  return monster && FORMAL_CG_IN_GAME.includes(level) && formalCgFile(level, 'meet') !== null;
}

/** Monster-form post-clear scenes use the formal full-scene illustrations once the chapter is in `FORMAL_CG_IN_GAME`. Human form and opening stages keep standees. */
export function hasFormalCg(level: number, stage: SceneKind | StageSlot, form: CharacterForm = 'human'): boolean {
  if (!formalCgLive(level, form === 'monster')) return false;
  if (stage === 'meet') return false;
  if (stage === 'gift' || stage === 'hidden') return false;
  return FORMAL_CG_KINDS.has(stage);
}

/** Gallery rewards use the same formal plates as the matching post-clear scene. */
export function hasFormalCgReward(level: number, monster = false): boolean {
  return formalCgLive(level, monster);
}

/**
 * Live-game plates. Formal CGs stay off until the chapter is listed in `FORMAL_CG_IN_GAME`.
 * Human form and later chapters use the restored / ninety / perfect placeholder plates.
 */
export function stageCgPath(chapterId: number, slot: StageSlot, monster = false, variant: CgVariant = 1): string {
  if (formalCgLive(chapterId, monster)) {
    const file = formalCgFile(chapterId, slot, variant);
    if (file) return file;
  }
  const chapter = LEVELS.find(level => level.id === chapterId) ?? LEVELS[0];
  const art = slot === 'meet' ? 'restored' : slot === 'gift' ? 'ninety' : 'perfect';
  if (monster) return `monster/${chapter.id}/${art}.webp`;
  if (slot === 'meet') return chapter.restored;
  if (slot === 'gift') return chapter.rewardNinety;
  return chapter.rewardPerfect;
}

/** Both plates for a formal scene, used to preload the differential before it is shown. */
export function formalCgPair(chapterId: number, slot: StageSlot, monster = false): readonly [string, string] | null {
  if (!hasFormalCgReward(chapterId, monster)) return null;
  return [stageCgPath(chapterId, slot, monster, 1), stageCgPath(chapterId, slot, monster, 2)];
}

export function stageSlotForScene(kind: SceneKind): StageSlot {
  if (kind === 'gift' || kind === 'giftClear') return 'gift';
  if (kind === 'hidden' || kind === 'hiddenClear') return 'hidden';
  return 'meet';
}

/**
 * Cutout layered on the scene background. A checkerboard is never used in play.
 * Opening and post-clear dialogue share the clean 背景图, so a standee is never
 * drawn on a restored / ninety / perfect plate that already contains the character.
 * Formal full-scene CGs replace that background only when the chapter is listed
 * in `FORMAL_CG_IN_GAME`; the view then hides standees.
 * soft / shy / warm / tense swap the face on the normal cutout.
 * Level 17's ninety costume also has soft and tense faces. Every other ninety or perfect line keeps that costume plate.
 * smile, hurt, and an untagged line keep the costume plate, which for the normal cutout is the default portrait.
 */
export function scenePlate(levelId: number, kind: SceneKind, line: AvgLine, form: CharacterForm = 'human', variant?: CgVariant): { background: string; cutout: string | null } {
  const bg = line.bg ?? defaultBackground(kind);
  const plate = variant ?? line.cgVariant ?? 1;
  const background = hasFormalCg(levelId, kind, form)
    ? stageCgPath(levelId, stageSlotForScene(kind), form === 'monster', plate)
    : backgroundFile(levelId, bg);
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
 * Player speech uses the protagonist plate. Narration and NPC speech keep the scene plate.
 * The stage can show both plates at once; this only chooses the plate for one side.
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
  /**
   * Mouth plates. A string is the widest open plate (older single-plate entries).
   * An array is ordered mild → wide, so the last plate is the fullest open mouth.
   */
  talk?: string | readonly string[];
  /** Extra plates. With a string `talk`, these are milder shapes and are ordered first. */
  talkVariants?: readonly string[];
  blink?: string;
}

/**
 * Mouth and blink plates, keyed by the portrait file already on the standee
 * (`scenePlate` / `spokenCutout`). Filename convention, masters under `art/review/expressions/`:
 *   `<portrait-key>-talk.webp`
 *   `<portrait-key>-talk-<shape>.webp`
 *   `<portrait-key>-blink.webp`
 * where `portraitKey` is the file stem (`1-human`, `1-human-mood-soft`, `protagonist`, …).
 * Level 1 卢坎's human plate is `review/cutouts/1-human.webp` (key `1-human`).
 * His monster plate is `review/cutouts/1-monster.webp` (key `1-monster`).
 * The closed mouth is the base plate. `talk-half` is the half-open step and `talk` is fully open.
 * Anything absent here is breathing only — the view must not request a URL.
 */
export const STANDEE_DIFFS: Readonly<Record<string, StandeeDiff>> = {
  'review/cutouts/1-human.webp': {
    talk: [
      standeeDiffFile('1-human', 'talk-half'),
      standeeDiffFile('1-human', 'talk'),
    ],
    blink: standeeDiffFile('1-human', 'blink'),
  },
  'review/cutouts/1-monster.webp': {
    talk: [
      standeeDiffFile('1-monster', 'talk-half'),
      standeeDiffFile('1-monster', 'talk'),
    ],
    blink: standeeDiffFile('1-monster', 'blink'),
  },
};

/**
 * Wolf ears on Level 1 卢坎's monster plate.
 * Measured on `art/review/cutouts/1-monster.webp`: the image-left ear is the short spike
 * (tip near x=314.5, y=55.7) and the image-right ear is the tall spike (tip near x=420.8, y=24.9).
 * Pivots sit at the base of each spike, above the eyes (y≈130) and the muzzle (y≈166).
 * Mood plates share this silhouette (identical alpha). Ninety and perfect costumes sit the ears
 * lower, so they do not opt in.
 */
const LUKAN_MONSTER_EARS: EarTwitchConfig = {
  left: {
    pivot: imageUv(322, 72),
    tip: imageUv(314.5, 55.7),
    radius: 18 / 864,
    amplitude: 0.38,
  },
  right: {
    pivot: imageUv(423, 68),
    tip: imageUv(420.8, 24.9),
    radius: 22 / 864,
    amplitude: 0.16,
  },
};

const LUKAN_MONSTER_EAR_FILES = [
  'review/cutouts/1-monster.webp',
  'review/expressions/1-monster-mood-soft.webp',
  'review/expressions/1-monster-mood-shy.webp',
  'review/expressions/1-monster-mood-warm.webp',
  'review/expressions/1-monster-mood-tense.webp',
] as const;

/** Portraits that opt into ear twitch. Every other plate deforms by zero. */
export const STANDEE_EARS: Readonly<Record<string, EarTwitchConfig>> = Object.fromEntries(
  LUKAN_MONSTER_EAR_FILES.map(file => [file, LUKAN_MONSTER_EARS]),
);

/** Ear rig for the portrait on screen. Missing means the mesh must not move the ears. */
export function resolveStandeeEars(
  file: string,
  registry: Readonly<Record<string, EarTwitchConfig>> = STANDEE_EARS,
): EarTwitchConfig | null {
  return registry[file] ?? null;
}

/** `review/cutouts/1-human.webp` → `1-human`. Query strings are ignored. */
export function portraitKey(file: string): string {
  const name = file.split('/').pop() ?? file;
  return name.replace(/\.webp(?:\?.*)?$/, '');
}

export function standeeDiffFile(key: string, kind: string): string {
  return `review/expressions/${key}-${kind}.webp`;
}

/**
 * Talk plates mild → wide. A lone string stays a one-step open mouth.
 * `talkVariants` on that string are the intermediate shapes and come first.
 * An array is already mild → wide; variants append after it.
 */
export function talkShapes(entry: StandeeDiff | undefined): readonly string[] {
  if (!entry) return [];
  const extra = entry.talkVariants ? entry.talkVariants.filter(Boolean) : [];
  if (typeof entry.talk === 'string') return [...extra, entry.talk].filter(Boolean);
  if (entry.talk) return [...entry.talk, ...extra].filter(Boolean);
  return extra;
}

/** Diffs for the portrait on screen. Missing talk or blink stays empty so nothing is fetched. */
export function resolveStandeeDiffs(
  file: string,
  registry: Readonly<Record<string, StandeeDiff>> = STANDEE_DIFFS,
): { talk: string | null; talks: readonly string[]; blink: string | null } {
  const talks = talkShapes(registry[file]);
  return {
    talk: talks.length ? talks[talks.length - 1]! : null,
    talks,
    blink: registry[file]?.blink ?? null,
  };
}

/**
 * Default monster outfit, including mood faces of that outfit.
 * Ninety and perfect costumes stay on the single-image mesh until they have their own rig.
 * A missing `review/rigs/<id>/rig-meta.json` falls back at draw time.
 */
export function resolveStandeeRig(file: string): string | null {
  const key = portraitKey(file);
  const match = /^(\d+)-monster(?:-mood-(?:soft|shy|warm|tense))?$/.exec(key);
  return match ? `${match[1]}-monster` : null;
}

export function standeeRigMetaFile(id: string): string {
  return `review/rigs/${id}/rig-meta.json`;
}
