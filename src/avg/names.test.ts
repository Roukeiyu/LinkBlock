import { describe, expect, it } from 'vitest';
import { GIVEN_NAMES, NPC_NAMES, RESERVED_NAMES, SURNAMES, TRANSLITERATED_NAMES, rollPlayerName } from './names';

const TRANSLITERATED_DISPLAYS = TRANSLITERATED_NAMES.map(entry => entry.name);
const TRANSLITERATED_SOURCES = TRANSLITERATED_NAMES.map(entry => entry.source);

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

  it('keeps transliterated displays and sources distinct from the reserved set', () => {
    expect(TRANSLITERATED_NAMES.length).toBeGreaterThanOrEqual(50);
    expect(new Set(TRANSLITERATED_DISPLAYS).size).toBe(TRANSLITERATED_DISPLAYS.length);
    expect(new Set(TRANSLITERATED_SOURCES).size).toBe(TRANSLITERATED_SOURCES.length);
    for (const name of TRANSLITERATED_DISPLAYS) {
      expect(name, name).toMatch(/^[\u4e00-\u9fff]{2,5}$/);
      expect(RESERVED_NAMES.has(name), name).toBe(false);
      expect(NPC_NAMES, name).not.toContain(name);
      const surname = name.slice(0, 1);
      const given = name.slice(1);
      const overlapsChinesePool = (SURNAMES as readonly string[]).includes(surname) && (GIVEN_NAMES as readonly string[]).includes(given);
      expect(overlapsChinesePool, name).toBe(false);
    }
    for (const source of TRANSLITERATED_SOURCES) {
      expect(source, source).toMatch(/^[A-Za-z]+$/);
      expect(RESERVED_NAMES.has(source), source).toBe(true);
    }
    expect(RESERVED_NAMES.has('紫藤画舫')).toBe(true);
    expect(RESERVED_NAMES.has('沈照微')).toBe(true);
  });

  it('never rolls the default, an NPC, a source, or the previous roll', () => {
    const random = (() => {
      let seed = 0x12345678;
      return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
    })();
    const seen = new Set<string>();
    let previous = '';
    let transliterated = 0;
    let chinese = 0;
    for (let i = 0; i < 400; i += 1) {
      const name = rollPlayerName(random, previous);
      expect(RESERVED_NAMES.has(name), name).toBe(false);
      expect(name, name).not.toBe('沈照微');
      expect(name, name).not.toBe('紫藤画舫');
      expect(name, name).not.toBe(previous);
      expect(NPC_NAMES, name).not.toContain(name);
      expect(TRANSLITERATED_SOURCES, name).not.toContain(name);
      expect(name, name).toMatch(/^[\u4e00-\u9fff]+$/);
      if ((TRANSLITERATED_DISPLAYS as readonly string[]).includes(name)) transliterated += 1;
      else {
        expect(SURNAMES, name).toContain(name.slice(0, 1));
        expect(GIVEN_NAMES, name).toContain(name.slice(1));
        chinese += 1;
      }
      seen.add(name);
      previous = name;
    }
    expect(chinese).toBeGreaterThan(200);
    expect(transliterated).toBeGreaterThan(100);
    expect(transliterated).toBeLessThan(170);
    expect(seen.size).toBeGreaterThan(200);
    expect(rollPlayerName(() => 0)).not.toBe('沈照微');
    expect(rollPlayerName(() => 0, TRANSLITERATED_DISPLAYS[0])).not.toBe('沈照微');
  });
});
