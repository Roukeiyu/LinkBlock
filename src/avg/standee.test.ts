import { describe, expect, it } from 'vitest';
import { artworkRevision } from '../levels';
import {
  plateUrl, portraitKey, PROTAGONIST_CUTOUT, resolveStandeeDiffs, resolveStandeeEars, STANDEE_DIFFS, STANDEE_EARS, standeeDiffFile, talkShapes,
} from './art';
import {
  BLINK_MS, EAR_TWITCH_GAP_MIN_MS, EAR_TWITCH_GAP_SPAN_MS, EAR_TWITCH_MAX_MS, EAR_TWITCH_MIN_MS,
  MOUTH_STEP_MS, approachChain, breathIdentity, breathTiming, blinkPeriodMs, earTwitchDurationMs, earTwitchEnvelope,
  earTwitchPeriodMs, earTwitchPick, earTwitchPose, isActivelySpeaking, isBlinking,
  mouthChain, mouthOpen, mouthPulses, portraitSeed, revealedCount, standeeFrame, syllablePeak,
  TYPE_CHAR_MS, typewriterParts, weightsFromChain,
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
    expect(standeeDiffFile('1-human', 'talk-half')).toBe('review/expressions/1-human-talk-half.webp');
    expect(artworkRevision(standeeDiffFile('1-human', 'talk'))).toBe('?v=avg-diff-1');
    expect(artworkRevision(standeeDiffFile('1-human', 'talk-half'))).toBe('?v=avg-diff-1');
    expect(artworkRevision(standeeDiffFile('1-human', 'blink'))).toBe('?v=avg-diff-1');
    expect(artworkRevision(standeeDiffFile('1-monster', 'talk'))).toBe('?v=avg-diff-1');
    expect(artworkRevision(standeeDiffFile('1-monster', 'talk-half'))).toBe('?v=avg-diff-1');
    expect(artworkRevision(standeeDiffFile('1-monster', 'blink'))).toBe('?v=avg-diff-1');
    expect(plateUrl(standeeDiffFile('1-human', 'talk'))).toBe('review/expressions/1-human-talk.webp?v=avg-diff-1');
    expect(plateUrl(standeeDiffFile('1-monster', 'talk-half'))).toBe('review/expressions/1-monster-talk-half.webp?v=avg-diff-1');
    expect(artworkRevision('review/expressions/1-human-mood-soft.webp')).toBe('?v=avg-expression-1');
  });

  it('requests nothing for a portrait that has no registered diff', () => {
    expect(resolveStandeeDiffs(LUKAN)).toEqual({
      talk: 'review/expressions/1-human-talk.webp',
      talks: [
        'review/expressions/1-human-talk-half.webp',
        'review/expressions/1-human-talk.webp',
      ],
      blink: 'review/expressions/1-human-blink.webp',
    });
    expect(resolveStandeeDiffs('review/cutouts/1-monster.webp')).toEqual({
      talk: 'review/expressions/1-monster-talk.webp',
      talks: [
        'review/expressions/1-monster-talk-half.webp',
        'review/expressions/1-monster-talk.webp',
      ],
      blink: 'review/expressions/1-monster-blink.webp',
    });
    expect(resolveStandeeDiffs(PROTAGONIST_CUTOUT)).toEqual({ talk: null, talks: [], blink: null });
    expect(resolveStandeeDiffs('review/expressions/1-human-mood-soft.webp')).toEqual({ talk: null, talks: [], blink: null });
    for (const [file, diff] of Object.entries(STANDEE_DIFFS)) {
      expect(file.endsWith('.webp')).toBe(true);
      const plates = talkShapes(diff);
      expect(plates.length).toBeGreaterThan(0);
      for (const plate of plates) expect(plate.startsWith(`review/expressions/${portraitKey(file)}-talk`)).toBe(true);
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
      talks: ['review/expressions/1-human-talk.webp'],
      blink: 'review/expressions/1-human-blink.webp',
    });
    expect(resolveStandeeDiffs('review/cutouts/1-monster.webp', registry)).toEqual({
      talk: 'review/expressions/1-monster-talk.webp',
      talks: ['review/expressions/1-monster-talk.webp'],
      blink: null,
    });
    expect(resolveStandeeDiffs('review/expressions/1-human-mood-soft.webp', registry)).toEqual({ talk: null, talks: [], blink: null });
  });

  it('keeps a single talk plate and orders milder variants ahead of it', () => {
    const open = standeeDiffFile('1-human', 'talk');
    const half = standeeDiffFile('1-human', 'talk-half');
    const round = standeeDiffFile('1-human', 'talk-round');
    expect(talkShapes({ talk: open })).toEqual([open]);
    expect(talkShapes({ talk: open, talkVariants: [half] })).toEqual([half, open]);
    expect(talkShapes({ talk: [half, open], talkVariants: [round] })).toEqual([half, open, round]);
    expect(talkShapes(undefined)).toEqual([]);
    expect(resolveStandeeDiffs(LUKAN, { [LUKAN]: { talk: open, talkVariants: [half] } })).toEqual({
      talk: open,
      talks: [half, open],
      blink: null,
    });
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

  it('keeps one body on one breath clock without a mirrored sway', () => {
    const luk = breathTiming(LUKAN, 'npc');
    const mood = breathTiming('review/expressions/1-human-mood-soft.webp', 'npc');
    const narration = breathTiming(LUKAN, 'narration');
    const hero = breathTiming(PROTAGONIST_CUTOUT, 'player');
    expect(mood).toEqual(luk);
    expect(narration).toEqual(luk);
    expect(luk).not.toHaveProperty('mirror');
    expect(hero).not.toHaveProperty('mirror');
    expect(luk.durationMs).toBeGreaterThanOrEqual(4500);
    expect(luk.durationMs).toBeLessThan(5600);
    expect(luk.delayMs).toBeLessThanOrEqual(0);
    expect(luk.delayMs).toBeGreaterThan(-luk.durationMs);
    expect(`${luk.durationMs}:${luk.delayMs}`).not.toBe(`${hero.durationMs}:${hero.delayMs}`);
    expect(`${breathTiming('review/cutouts/1-monster.webp', 'npc').durationMs}:${breathTiming('review/cutouts/1-monster.webp', 'npc').delayMs}`)
      .not.toBe(`${luk.durationMs}:${luk.delayMs}`);
  });
});

describe('mouth shapes', () => {
  const text = '谁在路上走过来，你看见了吗？';

  it('varies syllable peaks and rests on punctuation', () => {
    const peaks = new Set<number>();
    for (let i = 0; i < 24; i++) peaks.add(syllablePeak(7, i, String.fromCodePoint(0x4e00 + i), 2));
    expect(peaks.has(1)).toBe(true);
    expect(peaks.has(2)).toBe(true);
    expect(syllablePeak(7, 0, '你', 1)).toBeGreaterThan(0);
    expect(syllablePeak(7, 0, '你', 1)).toBeLessThanOrEqual(1);
    const pulses = mouthPulses(text, 7, 2);
    expect(pulses.some(pulse => pulse.peak === 0)).toBe(true);
    expect(pulses.some(pulse => pulse.peak === 1)).toBe(true);
    expect(pulses.some(pulse => pulse.peak === 2)).toBe(true);
  });

  it('passes a strong syllable through half-open on the way to open and back', () => {
    const seed = 7;
    const pulses = mouthPulses(text, seed, 2);
    const strong = pulses.find(pulse => pulse.peak === 2);
    expect(strong).toBeTruthy();
    const samples: number[] = [];
    for (let t = strong!.start; t < strong!.end; t += 16) {
      samples.push(mouthChain({ speaking: true, elapsedMs: t, text, shapeCount: 2, seed }));
    }
    expect(Math.max(...samples)).toBeGreaterThan(1.7);
    const opened = samples.findIndex(value => value > 1.5);
    expect(opened).toBeGreaterThan(0);
    expect(samples.slice(0, opened).some(value => value > 0.75 && value < 1.25)).toBe(true);
    const after = samples.slice(opened + 1);
    const closedBack = after.findIndex(value => value < 0.4);
    expect(closedBack).toBeGreaterThan(0);
    expect(after.slice(0, closedBack).some(value => value > 0.75 && value < 1.25)).toBe(true);
    const light = pulses.find(pulse => pulse.peak === 1);
    expect(light).toBeTruthy();
    let lightPeak = 0;
    for (let t = light!.start; t < light!.end; t += 16) {
      lightPeak = Math.max(lightPeak, mouthChain({ speaking: true, elapsedMs: t, text, shapeCount: 2, seed }));
    }
    expect(lightPeak).toBeGreaterThan(0.8);
    expect(lightPeak).toBeLessThanOrEqual(1);
    const rest = pulses.find(pulse => pulse.peak === 0)!;
    expect(mouthChain({ speaking: true, elapsedMs: rest.start + 10, text, shapeCount: 2, seed })).toBe(0);
    expect(mouthChain({ speaking: false, elapsedMs: strong!.start + 40, text, shapeCount: 2, seed })).toBe(0);
  });

  it('blends closed, half-open, and open, and will not skip a plate in one step', () => {
    expect(weightsFromChain(0, 2)).toEqual({ closed: 1, talks: [0, 0] });
    expect(weightsFromChain(0.5, 2)).toEqual({ closed: 0.5, talks: [0.5, 0] });
    expect(weightsFromChain(1, 2)).toEqual({ closed: 0, talks: [1, 0] });
    expect(weightsFromChain(1.5, 2)).toEqual({ closed: 0, talks: [0.5, 0.5] });
    expect(weightsFromChain(2, 2)).toEqual({ closed: 0, talks: [0, 1] });
    const partial = weightsFromChain(0.62, 1);
    expect(partial.closed + partial.talks[0]!).toBeCloseTo(1);
    expect(partial.talks[0]).toBeCloseTo(0.62);
    expect(approachChain(0, 2, MOUTH_STEP_MS)).toBeCloseTo(1);
    expect(approachChain(2, 0, MOUTH_STEP_MS)).toBeCloseTo(1);
    expect(approachChain(0.2, 0.4, MOUTH_STEP_MS)).toBeCloseTo(0.4);
    const wide = weightsFromChain(1.5, 3);
    expect(wide.closed + wide.talks.reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1);
  });
});

describe('animal ear twitch', () => {
  const monster = 'review/cutouts/1-monster.webp';
  const seed = portraitSeed(breathIdentity(monster, 'npc'));

  it('opts in only the monster plate and the mood plates that share its ears', () => {
    const ears = resolveStandeeEars(monster);
    expect(ears).not.toBeNull();
    expect(STANDEE_EARS[monster]).toBe(ears);
    for (const mood of ['soft', 'shy', 'warm', 'tense']) {
      expect(resolveStandeeEars(`review/expressions/1-monster-mood-${mood}.webp`)).toBe(ears);
    }
    expect(portraitSeed(breathIdentity('review/expressions/1-monster-mood-soft.webp', 'narration'))).toBe(seed);
    expect(resolveStandeeEars(LUKAN)).toBeNull();
    expect(resolveStandeeEars(PROTAGONIST_CUTOUT)).toBeNull();
    expect(resolveStandeeEars('review/cutouts/1-monster-ninety.webp')).toBeNull();
    expect(resolveStandeeEars('review/cutouts/1-monster-perfect.webp')).toBeNull();
    expect(resolveStandeeEars('review/expressions/1-human-mood-soft.webp')).toBeNull();
  });

  it('flicks one ear or both on an irregular gap, then springs back, and stays still when motion is reduced', () => {
    const periods = new Set<number>();
    const durations = new Set<number>();
    const picks = new Set<string>();
    for (let cycle = 0; cycle < 64; cycle++) {
      const period = earTwitchPeriodMs(seed, cycle);
      const duration = earTwitchDurationMs(seed, cycle);
      expect(period).toBeGreaterThanOrEqual(EAR_TWITCH_GAP_MIN_MS);
      expect(period).toBeLessThanOrEqual(EAR_TWITCH_GAP_MIN_MS + EAR_TWITCH_GAP_SPAN_MS);
      expect(duration).toBeGreaterThanOrEqual(EAR_TWITCH_MIN_MS);
      expect(duration).toBeLessThanOrEqual(EAR_TWITCH_MAX_MS);
      expect(period).toBeGreaterThan(duration);
      periods.add(period);
      durations.add(duration);
      picks.add(earTwitchPick(seed, cycle));
    }
    expect(periods.size).toBeGreaterThan(8);
    expect(durations.size).toBeGreaterThan(4);
    expect(picks).toEqual(new Set(['left', 'right', 'both']));

    const duration = earTwitchDurationMs(seed, 0);
    expect(earTwitchEnvelope(0, duration)).toBe(0);
    expect(earTwitchEnvelope(duration, duration)).toBe(0);
    expect(earTwitchEnvelope(duration * 0.14, duration)).toBeGreaterThan(0.4);
    expect(earTwitchEnvelope(duration * 0.14, duration)).toBeLessThanOrEqual(1);
    let dip = 0;
    for (let t = duration * 0.4; t < duration; t += 8) dip = Math.min(dip, earTwitchEnvelope(t, duration));
    expect(dip).toBeLessThan(-0.04);
    expect(dip).toBeGreaterThan(-0.2);

    const speaking = earTwitchPose(1800, seed, false);
    expect(earTwitchPose(1800, seed, false)).toEqual(speaking);
    expect(earTwitchPose(1800, seed, true)).toEqual({ left: 0, right: 0 });
    for (let t = 0; t < 30000; t += 40) {
      expect(earTwitchPose(t, seed, true)).toEqual({ left: 0, right: 0 });
    }
    const other = portraitSeed(breathIdentity(LUKAN, 'npc'));
    let differ = false;
    for (let t = 0; t < 20000; t += 30) {
      const a = earTwitchPose(t, seed, false);
      const b = earTwitchPose(t, other, false);
      if (a.left !== b.left || a.right !== b.right) { differ = true; break; }
    }
    expect(differ).toBe(true);

    let sawLeft = false;
    let sawRight = false;
    let sawBoth = false;
    let wasOn = false;
    const gaps: number[] = [];
    let lastOn = -1;
    for (let t = 0; t < 48000; t += 10) {
      const pose = earTwitchPose(t, seed, false);
      const on = pose.left !== 0 || pose.right !== 0;
      if (on && !wasOn) {
        if (lastOn >= 0) gaps.push(t - lastOn);
        lastOn = t;
        const peakAt = t + 40;
        const peak = earTwitchPose(peakAt, seed, false);
        if (peak.left !== 0 && peak.right === 0) sawLeft = true;
        if (peak.right !== 0 && peak.left === 0) sawRight = true;
        if (peak.left !== 0 && peak.right !== 0) sawBoth = true;
      }
      wasOn = on;
    }
    expect(sawLeft && sawRight && sawBoth).toBe(true);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(400);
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
