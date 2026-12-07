// The game tsconfig does not include Node types; vitest still runs this file in Node.
// @ts-expect-error node builtin is available to the test runner
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { presentLine } from './present';

describe('avg stage presentation', () => {
  it('fills the view with a cover plate and overlays the dialogue', () => {
    const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.avg-stage\{[^}]*position:absolute[^}]*inset:0/);
    expect(css).toMatch(/#avg-bg\{[^}]*object-fit:cover/);
    expect(css).toMatch(/#avg-figure\{[^}]*bottom:0/);
    expect(css).toMatch(/\.avg-dock\{[^}]*position:absolute/);
    expect(css).toMatch(/\.avg\.is-text-hidden \.avg-dock[^{]*\{[^}]*visibility:hidden/);
    expect(css).toMatch(/@media\(orientation:portrait\)\{[^}]*#avg-figure\{[^}]*left:50%/);
  });

  it('uses the typed name on the nameplate and in the line', () => {
    const line = presentLine({ speaker: '沈照微', text: '沈照微。巡印者。', askName: true }, '阿宁');
    expect(line).toMatchObject({ speaker: '阿宁', text: '阿宁。巡印者。', askName: true });
    expect(presentLine({ text: '沈照微站住。' }, '沈照微').text).toBe('沈照微站住。');
  });
});
