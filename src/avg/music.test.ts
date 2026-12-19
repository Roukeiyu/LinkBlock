// The game tsconfig does not include Node types; vitest still runs this file in Node.
// @ts-expect-error node builtin is available to the test runner
import { createHash } from 'node:crypto';
// @ts-expect-error node builtin is available to the test runner
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MENU_MUSIC } from '../audio';
import { LEVELS } from '../levels';
import { chapterById } from './story';
import {
  AVG_AFTERGLOW_NEAR, AVG_CROSSFADE_MS, AVG_NIGHT_WATER, AVG_TRUEFORM_GAZE, AVG_UNSEAL_SOFT,
  musicFadeMs, sceneMusicStem,
} from './music';

const COMBAT: readonly (readonly [number, string])[] = [
  [1, 'moonlit-grove'],
  [2, 'desert-temple'],
  [3, 'storm-lab'],
  [4, 'rose-waltz'],
  [5, 'autumn-ride-suno-v1'],
  [6, 'sunken-court-suno-v1'],
  [7, 'fox-shrine-suno-v1'],
  [8, 'aurora-throne-suno-v1'],
  [9, 'dusk-belfry-suno-v1'],
  [10, 'ember-crown-suno-v1'],
  [11, 'silk-tower'],
  [12, 'jade-forest'],
  [13, 'golden-arena'],
  [14, 'wisteria-boat'],
  [15, 'clockwork-archive'],
  [16, 'amber-cave'],
  [17, 'eclipse-opera'],
  [18, 'thunder-citadel'],
  [19, 'fallen-star'],
  [20, 'myriad-gate'],
];

describe('AVG scene music', () => {
  it('keeps the title track and every combat loop unchanged', () => {
    expect(MENU_MUSIC).toBe('curious-pages-suno-v1');
    expect(LEVELS.map(level => [level.id, level.music])).toEqual(COMBAT);
    expect(new Set(LEVELS.map(level => level.music)).size).toBe(LEVELS.length);
    for (const stem of LEVELS.map(level => level.music)) expect(stem.startsWith('avg-')).toBe(false);
  });

  it('selects a stem from the scene kind', () => {
    expect(chapterById(1).name).toBe('卢坎');
    expect(chapterById(14).name).toBe('紫绎');
    for (const level of LEVELS) {
      const opening = sceneMusicStem(level.id, 'meet', level.music);
      expect(opening).toBe(level.id === 1 || level.id === 14 ? AVG_NIGHT_WATER : level.music);
      expect(sceneMusicStem(level.id, 'meetClear', level.music)).toBe(AVG_UNSEAL_SOFT);
      expect(sceneMusicStem(level.id, 'giftClear', level.music)).toBe(AVG_AFTERGLOW_NEAR);
      expect(sceneMusicStem(level.id, 'hiddenClear', level.music)).toBe(AVG_TRUEFORM_GAZE);
    }
    expect(sceneMusicStem(10, 'meetClear', 'ember-crown-suno-v1')).toBe(AVG_UNSEAL_SOFT);
    expect(sceneMusicStem(20, 'meetClear', 'myriad-gate')).toBe(AVG_UNSEAL_SOFT);
  });

  it('crossfades only when leaving an AVG stem for combat or the menu', () => {
    expect(AVG_CROSSFADE_MS).toBeGreaterThanOrEqual(1000);
    expect(AVG_CROSSFADE_MS).toBeLessThanOrEqual(2000);
    expect(musicFadeMs(AVG_NIGHT_WATER, 'moonlit-grove')).toBe(AVG_CROSSFADE_MS);
    expect(musicFadeMs(AVG_UNSEAL_SOFT, 'ember-crown-suno-v1')).toBe(AVG_CROSSFADE_MS);
    expect(musicFadeMs(AVG_AFTERGLOW_NEAR, 'myriad-gate')).toBe(AVG_CROSSFADE_MS);
    expect(musicFadeMs(AVG_TRUEFORM_GAZE, MENU_MUSIC)).toBe(AVG_CROSSFADE_MS);
    expect(musicFadeMs(MENU_MUSIC, 'moonlit-grove')).toBe(0);
    expect(musicFadeMs('moonlit-grove', MENU_MUSIC)).toBe(0);
    expect(musicFadeMs('desert-temple', 'storm-lab')).toBe(0);
    expect(musicFadeMs(AVG_NIGHT_WATER, AVG_UNSEAL_SOFT)).toBe(0);
    expect(musicFadeMs(AVG_UNSEAL_SOFT, AVG_UNSEAL_SOFT)).toBe(0);
    expect(musicFadeMs('moonlit-grove', 'moonlit-grove')).toBe(0);
  });

  it('commits the provided stems and leaves the combat manifest alone', () => {
    const manifest = JSON.parse(readFileSync(new URL('../../public/audio/avg-suno-v1-sources.json', import.meta.url), 'utf8')) as {
      stem: string;
      outputs: { file: string; sha256: string }[];
    }[];
    expect(manifest.map(row => row.stem)).toEqual(['night-water', 'unseal-soft', 'afterglow-near', 'trueform-gaze']);
    for (const row of manifest) {
      expect(row.outputs).toHaveLength(2);
      for (const output of row.outputs) {
        const name = output.file.split('/').pop()!;
        const bytes = readFileSync(new URL(`../../public/audio/${name}`, import.meta.url));
        expect(createHash('sha256').update(bytes).digest('hex')).toBe(output.sha256);
      }
    }
    const combat = JSON.parse(readFileSync(new URL('../../public/audio/suno-v1-sources.json', import.meta.url), 'utf8')) as {
      outputs: { file: string }[];
    }[];
    expect(combat.some(row => row.outputs.some(output => output.file.includes('autumn-ride-suno-v1')))).toBe(true);
    expect(combat.some(row => row.outputs.some(output => output.file.includes('avg-')))).toBe(false);
    const review = readFileSync(new URL('../../scripts/export-art-review.mjs', import.meta.url), 'utf8');
    expect(review).toContain('sceneMusicStem');
    expect(review).toContain('avg-suno-v1-sources.json');
    expect(review).toContain('music.html');
    expect(review).toContain('过场曲 / AVG');
    expect(review).toContain('解封');
    expect(review).toContain('赠物');
    expect(review).toContain('亲密');
    const view = readFileSync(new URL('./view.ts', import.meta.url), 'utf8');
    const hidden = view.slice(view.indexOf('function setTextHidden'), view.indexOf('function escapeHtml'));
    expect(hidden).not.toContain('useTrack');
    expect(hidden).not.toContain('setImage');
  });
});
