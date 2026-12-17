import { describe, expect, it } from 'vitest';
import { artworkRevision } from '../levels';
import {
  plateUrl, portraitKey, PROTAGONIST_CUTOUT, resolveStandeeDiffs, STANDEE_DIFFS, standeeDiffFile,
} from './art';
import {
  BLINK_MS, breathTiming, blinkPeriodMs, isActivelySpeaking, isBlinking, mouthOpen, portraitSeed,
  revealedCount, standeeFrame, TYPE_CHAR_MS, typewriterParts,
} from './standee';

const LUKAN = 'review/cutouts/1-human.webp';

describe('standee diff files', () => {
  it('names Level 1 卢坎 diffs from the portrait key', () => {
    expect(portraitKey(LUKAN)).toBe('1-human');
    expect(standeeDiffFile('1-human', 'talk')).toBe('review/expressions/1-human-talk.webp');
    expect(standeeDiffFile('1-human', 'blink')).toBe('review/expressions/1-human-blink.webp');
    expect(portraitKey('review/cutouts/1-monster.webp')).toBe('1-monster');
    expect(standeeDiffFile('1-monster', 'talk')).toBe('review/expressions/1-monster-talk.webp');
    expect(portraitKey('review/expressions/1-human-mood-tense.webp')).toBe('1-human-mood-tense');
    expect(standeeDiffFile('1-human-mood-tense', 'blink')).toBe('review/expressions/1-human-mood-tense-blink.webp');
    expect(portraitKey('review/expressions/17-human-ninety-mood-soft.webp')).toBe('17-human-ninety-mood-soft');
    expect(portraitKey(PROTAGONIST_CUTOUT)).toBe('protagonist');
    expect(artworkRevision(standeeDiffFile('1-human', 'talk'))).toBe('?v=avg-diff-1');
    expect(artworkRevision(standeeDiffFile('1-human', 'blink'))).toBe('?v=avg-diff-1');
    expect(plateUrl(standeeDiffFile('1-human', 'talk'))).toBe('review/expressions/1-human-talk.webp?v=avg-diff-1');
    expect(artworkRevision('review/expressions/1-human-mood-soft.webp')).toBe('?v=avg-expression-1');
  });

  it('requests nothing for a portrait that has no registered diff', () => {
    expect(resolveStandeeDiffs(LUKAN)).toEqual({
      talk: 'review/expressions/1-human-talk.webp',
      blink: 'review/expressions/1-human-blink.webp',
    });
    expect(resolveStandeeDiffs('review/cutouts/1-monster.webp')).toEqual({ talk: null, blink: null });
    expect(resolveStandeeDiffs(PROTAGONIST_CUTOUT)).toEqual({ talk: null, blink: null });
    expect(resolveStandeeDiffs('review/expressions/1-human-mood-soft.webp')).toEqual({ talk: null, blink: null });
    for (const [file, diff] of Object.entries(STANDEE_DIFFS)) {
      expect(file.endsWith('.webp')).toBe(true);
      if (diff.talk) expect(diff.talk).toBe(standeeDiffFile(portraitKey(file), 'talk'));
      if (diff.blink) expect(diff.blink).toBe(standeeDiffFile(portraitKey(file), 'blink'));
    }
  });

  it('uses a registered talk or blink plate and leaves the other alone', () => {
    const registry = {
      [LUKAN]: { talk: standeeDiffFile('1-human', 'talk'), blink: standeeDiffFile('1-human', 'blink') },
      'review/cutouts/1-monster.webp': { talk: standeeDiffFile('1-monster', 'talk') },
    };
    expect(resolveStandeeDiffs(LUKAN, registry)).toEqual({
      talk: 'review/expressions/1-human-talk.webp',
      blink: 'review/expressions/1-human-blink.webp',
    });
    expect(resolveStandeeDiffs('review/cutouts/1-monster.webp', registry)).toEqual({
      talk: 'review/expressions/1-monster-talk.webp',
      blink: null,
    });
    expect(resolveStandeeDiffs('review/expressions/1-human-mood-soft.webp', registry)).toEqual({ talk: null, blink: null });
  });
});

describe('dialogue reveal and speaking', () => {
  it('reveals one character at a time and shows the whole line when motion is reduced', () => {
    expect(revealedCount('', 0, false)).toBe(0);
    expect(revealedCount('谁在路上', 0, false)).toBe(1);
    expect(revealedCount('谁在路上', TYPE_CHAR_MS, false)).toBe(2);
    expect(revealedCount('谁在路上', TYPE_CHAR_MS * 10, false)).toBe(4);
    expect(revealedCount('谁在路上', 0, true)).toBe(4);
    const parts = typewriterParts('谁在路上？', 2);
    expect(parts.typed + parts.rest).toBe('谁在路上？');
    expect(parts).toEqual({ typed: '谁在', rest: '路上？' });
  });

  it('speaks only while that side is still revealing', () => {
    expect(isActivelySpeaking({ side: 'npc', shown: 1, textLength: 4, reducedMotion: false })).toBe(true);
    expect(isActivelySpeaking({ side: 'player', shown: 2, textLength: 4, reducedMotion: false })).toBe(true);
    expect(isActivelySpeaking({ side: 'npc', shown: 4, textLength: 4, reducedMotion: false })).toBe(false);
    expect(isActivelySpeaking({ side: 'narration', shown: 1, textLength: 4, reducedMotion: false })).toBe(false);
    expect(isActivelySpeaking({ side: 'player', shown: 1, textLength: 4, reducedMotion: true })).toBe(false);
    expect(isActivelySpeaking({ side: 'npc', shown: 0, textLength: 0, reducedMotion: false })).toBe(false);
  });

  it('opens the mouth on an uneven beat and closes it on a pause', () => {
    expect(mouthOpen({ speaking: false, elapsedMs: 10, revealedText: '你' })).toBe(false);
    expect(mouthOpen({ speaking: true, elapsedMs: 0, revealedText: '你' })).toBe(true);
    expect(mouthOpen({ speaking: true, elapsedMs: 149, revealedText: '你' })).toBe(true);
    expect(mouthOpen({ speaking: true, elapsedMs: 150, revealedText: '你' })).toBe(false);
    expect(mouthOpen({ speaking: true, elapsedMs: 239, revealedText: '你' })).toBe(false);
    expect(mouthOpen({ speaking: true, elapsedMs: 240, revealedText: '你' })).toBe(true);
    for (const mark of ['，', '。', '！', '？', '…', '—', '、']) {
      expect(mouthOpen({ speaking: true, elapsedMs: 10, revealedText: `啊${mark}` }), mark).toBe(false);
    }
    expect(mouthOpen({ speaking: true, elapsedMs: 10, revealedText: '啊，你' })).toBe(true);
  });
});

describe('blink and breath', () => {
  it('blinks briefly every few seconds, sometimes twice, and not in step with the other speaker', () => {
    const seed = portraitSeed(LUKAN);
    const period = blinkPeriodMs(seed);
    expect(period).toBeGreaterThanOrEqual(3500);
    expect(period).toBeLessThanOrEqual(6500);
    const runs: number[] = [];
    let run = 0;
    for (let t = 0; t < period * 6; t += 10) {
      if (isBlinking(t, seed)) run += 10;
      else if (run) { runs.push(run); run = 0; }
    }
    if (run) runs.push(run);
    expect(runs.length).toBeGreaterThan(6);
    expect(Math.max(...runs)).toBeLessThanOrEqual(BLINK_MS);
    expect(Math.min(...runs)).toBeGreaterThanOrEqual(120);
    let differ = false;
    const other = portraitSeed(PROTAGONIST_CUTOUT);
    for (let t = 0; t < 20000; t += 40) {
      if (isBlinking(t, seed) !== isBlinking(t, other)) { differ = true; break; }
    }
    expect(differ).toBe(true);
  });

  it('keeps one body on one breath and gives the protagonist the other sway', () => {
    const luk = breathTiming(LUKAN, 'npc');
    const mood = breathTiming('review/expressions/1-human-mood-soft.webp', 'npc');
    const narration = breathTiming(LUKAN, 'narration');
    const hero = breathTiming(PROTAGONIST_CUTOUT, 'player');
    expect(mood).toEqual(luk);
    expect(narration).toEqual(luk);
    expect(luk.mirror).toBe(false);
    expect(hero.mirror).toBe(true);
    expect(luk.durationMs).toBeGreaterThanOrEqual(4500);
    expect(luk.durationMs).toBeLessThan(5600);
    expect(luk.delayMs).toBeLessThanOrEqual(0);
    expect(luk.delayMs).toBeGreaterThan(-luk.durationMs);
    expect(`${luk.durationMs}:${luk.delayMs}`).not.toBe(`${hero.durationMs}:${hero.delayMs}`);
    expect(breathTiming('review/cutouts/1-monster.webp', 'npc').mirror).toBe(false);
    expect(`${breathTiming('review/cutouts/1-monster.webp', 'npc').durationMs}:${breathTiming('review/cutouts/1-monster.webp', 'npc').delayMs}`)
      .not.toBe(`${luk.durationMs}:${luk.delayMs}`);
  });
});

describe('standee frame', () => {
  const ready = { reducedMotion: false, speaking: false, mouthOpen: false, blink: false, hasTalk: true, hasBlink: true };

  it('returns to the closed mouth as soon as speaking stops', () => {
    expect(standeeFrame({ ...ready, speaking: true, mouthOpen: true })).toBe('talk');
    expect(standeeFrame({ ...ready, speaking: true, mouthOpen: false })).toBe('base');
    expect(standeeFrame({ ...ready, speaking: false, blink: true })).toBe('blink');
    expect(standeeFrame({ ...ready, speaking: true, mouthOpen: true, blink: true })).toBe('talk');
    expect(standeeFrame({ ...ready, speaking: false, blink: true, hasBlink: false })).toBe('base');
    expect(standeeFrame({ ...ready, speaking: true, mouthOpen: true, hasTalk: false })).toBe('base');
    expect(standeeFrame({ ...ready, reducedMotion: true, speaking: true, mouthOpen: true, blink: true })).toBe('base');
  });
});
