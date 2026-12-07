import { describe, expect, it } from 'vitest';
import { GIVEN_NAMES, NPC_NAMES, RESERVED_NAMES, SURNAMES, rollPlayerName } from './names';

describe('player name dice', () => {
  it('combines a surname with a mostly two-character given name', () => {
    expect(new Set(SURNAMES).size).toBe(SURNAMES.length);
    expect(new Set(GIVEN_NAMES).size).toBe(GIVEN_NAMES.length);
    expect(SURNAMES.length).toBeGreaterThanOrEqual(60);
    expect(GIVEN_NAMES.length).toBeGreaterThanOrEqual(100);
    const one = GIVEN_NAMES.filter(name => name.length === 1);
    const two = GIVEN_NAMES.filter(name => name.length === 2);
    expect(two.length).toBeGreaterThan(one.length * 4);
    expect(one.length).toBeGreaterThan(0);
    expect(SURNAMES.length * GIVEN_NAMES.length).toBeGreaterThan(4000);
    for (const name of [...SURNAMES, ...GIVEN_NAMES]) expect(name).toMatch(/^[\u4e00-\u9fff]+$/);
    for (const banned of ['破天', '灭世', '冠绝', '无双', '霸天', '弑神']) {
      expect(GIVEN_NAMES.join(''), banned).not.toContain(banned);
    }
  });

  it('never rolls the default, an NPC, or the previous roll', () => {
    const random = (() => {
      let seed = 0x12345678;
      return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
    })();
    const seen = new Set<string>();
    let previous = '';
    for (let i = 0; i < 400; i += 1) {
      const name = rollPlayerName(random, previous);
      expect(RESERVED_NAMES.has(name), name).toBe(false);
      expect(name).not.toBe('沈照微');
      expect(name).not.toBe(previous);
      expect(NPC_NAMES).not.toContain(name);
      expect(SURNAMES).toContain(name.slice(0, 1));
      expect(GIVEN_NAMES).toContain(name.slice(1));
      seen.add(name);
      previous = name;
    }
    expect(seen.size).toBeGreaterThan(300);
    expect(rollPlayerName(() => 0)).not.toBe('沈照微');
  });
});
