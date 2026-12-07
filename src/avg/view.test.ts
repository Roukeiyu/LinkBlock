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

  it('uses icon buttons on phones and keeps the auto icon when the label changes', () => {
    const html = readFileSync(new URL('../main.ts', import.meta.url), 'utf8');
    const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
    const view = readFileSync(new URL('./view.ts', import.meta.url), 'utf8');
    const toolbar = html.slice(html.indexOf('class="avg-toolbar"'), html.indexOf('id="avg-advance"'));
    for (const label of ['上一句', '记录', '自动', '隐藏', '跳过本段', '全部跳过', '返回']) {
      expect(toolbar).toContain(`aria-label="${label}"`);
      expect(toolbar).toContain(`>${label}</span>`);
    }
    expect(html).toContain('id="avg-reveal"');
    expect(html).toContain('aria-label="显示"');
    expect(toolbar).toContain("icon('prev')");
    expect(toolbar).toContain("icon('leave')");
    expect(toolbar).toContain('avg-ico-off');
    expect(toolbar).toContain('avg-ico-on');
    expect(view).not.toMatch(/autoButton\.textContent/);
    expect(view).toContain("autoButton.setAttribute('aria-label', autoLabel)");
    expect(view).toContain("querySelector('.avg-label')");
    const phone = css.slice(css.indexOf('@media(max-width:620px){\n .avg-box{font-size:17px}'));
    expect(phone.startsWith('@media(max-width:620px){')).toBe(true);
    expect(phone).toContain('.avg-controls{flex-wrap:nowrap');
    expect(phone).toContain('width:44px;height:44px');
    expect(phone).toContain('.avg-label{position:absolute');
    expect(phone).toContain(".avg-ico-on{display:none}");
    expect(phone).toContain('[aria-pressed="true"] .avg-ico-on{display:grid}');
    expect(css).toContain('@media(max-width:360px)');
  });

  it('uses the typed name on the nameplate and in the line', () => {
    const line = presentLine({ speaker: '沈照微', text: '沈照微。巡印者。', askName: true }, '阿宁');
    expect(line).toMatchObject({ speaker: '阿宁', text: '阿宁。巡印者。', askName: true });
    expect(presentLine({ text: '沈照微站住。' }, '沈照微').text).toBe('沈照微站住。');
  });
});
