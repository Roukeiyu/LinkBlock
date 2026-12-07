// The game tsconfig does not include Node types; vitest still runs this file in Node.
// @ts-expect-error node builtin is available to the test runner
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { presentLine } from './present';
import { lineVoice } from './view';

describe('avg stage presentation', () => {
  it('fills the view with a cover plate and overlays the dialogue', () => {
    const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.avg-stage\{[^}]*position:absolute[^}]*inset:0/);
    expect(css).toMatch(/#avg-bg\{[^}]*object-fit:cover/);
    expect(css).toMatch(/#avg-figure\{[^}]*bottom:0/);
    expect(css).toMatch(/\.avg-dock\{[^}]*position:absolute/);
    expect(css).toMatch(/\.avg\.is-text-hidden \.avg-dock[^{]*\{[^}]*visibility:hidden/);
    expect(css).toMatch(/@media\(max-width:620px\) and \(orientation:portrait\)\{#avg-figure\{[^}]*left:50%[^}]*\}#avg-bg\{[^}]*object-fit:cover/);
    expect(css).toMatch(/@media\(min-width:621px\) and \(min-height:561px\)\{[\s\S]*?#app\{[^}]*aspect-ratio:16\/9/);
    expect(css).toMatch(/@media\(min-width:621px\) and \(min-height:561px\)\{[\s\S]*?#app\{[^}]*transform:translateZ\(0\)/);
    expect(css).toMatch(/\.name-roll[^{]*\{[^}]*width:44px[^}]*height:44px/);
    const html = readFileSync(new URL('../main.ts', import.meta.url), 'utf8');
    expect(html).toMatch(/id="avg-name"[\s\S]*id="avg-name-roll"[\s\S]*<\/label>/);
    expect(html).toMatch(/id="menu-name-roll"/);
    const nameLabel = html.slice(html.indexOf('id="avg-name"'), html.indexOf('id="avg-advance"'));
    expect(nameLabel).toContain('id="avg-name-roll"');
  });

  it('paints spoken lines on a wood plaque and narration on torn parchment', () => {
    const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.avg-panel\.is-narration \.avg-box\{[^}]*torn-parchment\.webp/);
    expect(css).toMatch(/\.avg-panel\.is-speech \.avg-box\{[^}]*border-image:none/);
    expect(css).toMatch(/\.avg-panel\.is-speech \.avg-box\{[^}]*#3a2414/);
    expect(css).toMatch(/\.avg-panel\.is-speech \.avg-box\{[^}]*#e7d3a4/);
    expect(css).toMatch(/\.avg-panel\.is-speech \.avg-box\{[^}]*#f4e6cc/);
    expect(css).toMatch(/\.avg-panel\.is-speech \.avg-nameplate\{[^}]*border-bottom:2px solid #e7d3a4/);
    expect(css).toMatch(/\.avg-panel\.is-speech \.avg-nameplate\[hidden\]\{[^}]*display:none/);
    expect(css).toMatch(/\.avg\.is-text-hidden \.avg-dock[^{]*\{[^}]*visibility:hidden/);
    expect(lineVoice(undefined)).toBe('narration');
    expect(lineVoice('旁白')).toBe('narration');
    expect(lineVoice('  ')).toBe('narration');
    expect(lineVoice('卢坎')).toBe('speech');
    expect(lineVoice('沈照微')).toBe('speech');
    const view = readFileSync(new URL('./view.ts', import.meta.url), 'utf8');
    expect(view).toContain('aria-roledescription');
    expect(view).toContain('is-speech');
    expect(view).toContain('is-narration');
    expect(view).toContain('dataset.voice');
  });

  it('uses the typed name on the nameplate and in the line', () => {
    const line = presentLine({ speaker: '沈照微', text: '沈照微。巡印者。', askName: true }, '阿宁');
    expect(line).toMatchObject({ speaker: '阿宁', text: '阿宁。巡印者。', askName: true });
    expect(presentLine({ text: '沈照微站住。' }, '沈照微').text).toBe('沈照微站住。');
  });
});
