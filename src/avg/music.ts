import type { SceneKind } from './script';

/** Cutscene loops. Combat stems in levels.ts and the title track stay separate. */
export const AVG_NIGHT_WATER = 'avg-night-water-suno-v1';
export const AVG_UNSEAL_SOFT = 'avg-unseal-soft-suno-v1';
export const AVG_AFTERGLOW_NEAR = 'avg-afterglow-near-suno-v1';
export const AVG_TRUEFORM_GAZE = 'avg-trueform-gaze-suno-v1';

/** Overlap when an AVG stem hands off to combat or the menu. Inside 1–2s. */
export const AVG_CROSSFADE_MS = 1500;

/** Openings that already have a night-water stem: level 1 卢坎 and level 14 紫绎. */
export const NIGHT_WATER_OPENING_LEVELS: readonly number[] = [1, 14];

const AVG_STEMS = new Set([AVG_NIGHT_WATER, AVG_UNSEAL_SOFT, AVG_AFTERGLOW_NEAR, AVG_TRUEFORM_GAZE]);

export function isAvgCutsceneStem(stem: string) {
  return AVG_STEMS.has(stem);
}

/**
 * Stem for a story scene. Openings other than night-water keep the level combat
 * loop. Main, extra, and reward use one stem for every chapter.
 */
export function sceneMusicStem(levelId: number, kind: SceneKind, combatStem: string) {
  if (kind === 'meet' || kind === 'gift' || kind === 'hidden') {
    return kind === 'meet' && NIGHT_WATER_OPENING_LEVELS.includes(levelId) ? AVG_NIGHT_WATER : combatStem;
  }
  if (kind === 'meetClear') return AVG_UNSEAL_SOFT;
  if (kind === 'giftClear') return AVG_AFTERGLOW_NEAR;
  return AVG_TRUEFORM_GAZE;
}

/** Milliseconds of overlap. Zero keeps the existing hard cut between other stems. */
export function musicFadeMs(from: string, to: string) {
  if (!from || from === to) return 0;
  if (isAvgCutsceneStem(from) && !isAvgCutsceneStem(to)) return AVG_CROSSFADE_MS;
  return 0;
}
