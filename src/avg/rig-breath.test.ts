import { describe, expect, it } from 'vitest';
import {
  BASE_BREATH_SPEED, BREATH_EMOTIONS, DEFAULT_BREATH_RATE, IDLE_BREATH_AMP, MONSTER_BREATH_PROFILES,
  MONSTER_RIG_IDS, advanceBreathPhase, breathEmotionFromExpression, breathInhaleFromPhase, breathResponse,
  createBreathRuntime, stepBreathRuntime,
} from './rig-breath';

describe('monster rig breathing', () => {
  it('halves the calm idle amplitude for every published monster', () => {
    expect(IDLE_BREATH_AMP).toBe(0.5);
    expect(DEFAULT_BREATH_RATE).toBe(1);
    expect(MONSTER_RIG_IDS).toHaveLength(20);
    for (const id of MONSTER_RIG_IDS) {
      const calm = breathResponse(id, 'calm');
      expect(calm.amp, id).toBe(0.5);
      expect(calm.rate, id).toBe(1);
      expect(calm.note.length, id).toBeGreaterThan(8);
    }
  });

  it('advances phase continuously when the live rate changes', () => {
    let phase = 0.8;
    const dt = 1 / 60;
    phase = advanceBreathPhase(phase, dt, 1);
    const before = phase;
    const inhaleBefore = breathInhaleFromPhase(before);
    phase = advanceBreathPhase(phase, dt, 1.8);
    const jump = Math.abs(phase - before);
    expect(jump).toBeCloseTo(dt * BASE_BREATH_SPEED * 1.8, 8);
    expect(jump).toBeLessThan(0.25);
    expect(Math.abs(breathInhaleFromPhase(phase) - inhaleBefore)).toBeLessThan(0.08);
  });

  it('damps rate and amplitude instead of snapping when the mood changes', () => {
    const runtime = createBreathRuntime('10-monster', 'calm');
    const first = stepBreathRuntime(runtime, '10-monster', 1 / 60, 1 / 60, 'angry');
    expect(first.rate).toBeGreaterThan(1);
    expect(first.rate).toBeLessThan(breathResponse('10-monster', 'angry').rate);
    expect(first.amp).toBeGreaterThan(0.5);
    expect(first.amp).toBeLessThan(breathResponse('10-monster', 'angry').amp);
    const phaseAfterFirst = runtime.phase;
    const second = stepBreathRuntime(runtime, '10-monster', 1 / 60, 1 / 60, 'angry');
    expect(runtime.phase).toBeGreaterThan(phaseAfterFirst);
    expect(second.rate).toBeGreaterThan(first.rate);
  });

  it('gives all 20 monsters distinct personality reactions, including unfazed moods', () => {
    const angryRates = new Set<number>();
    const shyRates = new Set<number>();
    const signatures = new Set<string>();
    let unfazedShy = 0;
    let fieryAngry = 0;
    let flutteryShy = 0;
    for (const id of MONSTER_RIG_IDS) {
      const profile = MONSTER_BREATH_PROFILES[id];
      expect(profile.id).toBe(id);
      const parts: string[] = [];
      for (const emotion of BREATH_EMOTIONS) {
        const item = profile.emotions[emotion];
        expect(item.rate).toBeGreaterThanOrEqual(0.4);
        expect(item.rate).toBeLessThanOrEqual(2.5);
        expect(item.amp).toBeGreaterThanOrEqual(0);
        expect(item.amp).toBeLessThanOrEqual(2);
        expect(item.note).toContain(profile.name);
        parts.push(`${item.rate}:${item.amp}`);
      }
      signatures.add(parts.join('|'));
      angryRates.add(profile.emotions.angry.rate);
      shyRates.add(profile.emotions.shy.rate);
      if (profile.emotions.shy.rate <= 1.08 && profile.emotions.shy.amp <= 0.51) unfazedShy += 1;
      if (profile.emotions.angry.rate >= 1.5 && profile.emotions.angry.amp >= 0.7) fieryAngry += 1;
      if (profile.emotions.shy.rate >= 1.4) flutteryShy += 1;
    }
    expect(signatures.size).toBe(20);
    expect(angryRates.size).toBeGreaterThan(8);
    expect(shyRates.size).toBeGreaterThan(8);
    expect(unfazedShy).toBeGreaterThanOrEqual(4);
    expect(fieryAngry).toBeGreaterThanOrEqual(3);
    expect(flutteryShy).toBeGreaterThanOrEqual(4);
    expect(breathResponse('18-monster', 'angry').rate).toBeGreaterThan(breathResponse('20-monster', 'angry').rate);
    expect(breathResponse('13-monster', 'excited').rate).toBeGreaterThan(breathResponse('19-monster', 'excited').rate);
    expect(breathResponse('2-monster', 'shy').amp).toBe(0.5);
    expect(breathResponse('1-monster', 'shy').rate).toBeGreaterThan(1.4);
  });

  it('maps AVG expressions onto breathing moods', () => {
    expect(breathEmotionFromExpression(undefined)).toBe('calm');
    expect(breathEmotionFromExpression('soft')).toBe('calm');
    expect(breathEmotionFromExpression('shy')).toBe('shy');
    expect(breathEmotionFromExpression('tense')).toBe('tense');
    expect(breathEmotionFromExpression('hurt')).toBe('tense');
    expect(breathEmotionFromExpression('warm')).toBe('excited');
    expect(breathEmotionFromExpression('smile')).toBe('excited');
    expect(breathEmotionFromExpression('angry')).toBe('angry');
  });
});
