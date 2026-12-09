import { describe, expect, it } from 'vitest';
import { CHARACTER_FORM_KEY, hasChosenCharacterForm, readCharacterForm } from './form';

const memory = (value?: string) => {
  const saved = new Map<string, string>();
  if (value !== undefined) saved.set(CHARACTER_FORM_KEY, value);
  return { getItem: (key: string) => saved.get(key) ?? null };
};

describe('character form choice', () => {
  it('treats a missing key as unchosen and still reads the human default', () => {
    const storage = memory();
    expect(hasChosenCharacterForm(storage)).toBe(false);
    expect(readCharacterForm(storage)).toBe('human');
  });

  it('remembers an explicit human or monster choice', () => {
    expect(hasChosenCharacterForm(memory('human'))).toBe(true);
    expect(readCharacterForm(memory('human'))).toBe('human');
    expect(hasChosenCharacterForm(memory('monster'))).toBe(true);
    expect(readCharacterForm(memory('monster'))).toBe('monster');
    expect(hasChosenCharacterForm(memory(''))).toBe(false);
  });
});
