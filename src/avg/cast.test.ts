import { describe, expect, it } from 'vitest';
import { PROTAGONIST_CUTOUT } from './art';
import { resolveFade, settleFade, stageCast, STANDEE_FADE_MS } from './cast';
import type { AvgLine } from './script';
import { chapterById } from './story';

function castAt(lines: readonly AvgLine[], lineIndex: number, extras: Partial<Parameters<typeof stageCast>[0]> = {}) {
  return stageCast({
    levelId: 1,
    kind: 'opening',
    playerName: '沈照微',
    lines,
    lineIndex,
    ...extras,
  });
}

describe('standee fade phases', () => {
  it('fades in and out, and snaps when motion is reduced', () => {
    expect(STANDEE_FADE_MS).toBeGreaterThanOrEqual(260);
    expect(STANDEE_FADE_MS).toBeLessThanOrEqual(350);
    expect(resolveFade('off', true, false)).toBe('entering');
    expect(resolveFade('entering', true, false)).toBe('entering');
    expect(settleFade('entering')).toBe('on');
    expect(resolveFade('on', true, false)).toBe('on');
    expect(resolveFade('on', false, false)).toBe('leaving');
    expect(resolveFade('leaving', false, false)).toBe('leaving');
    expect(settleFade('leaving')).toBe('off');
    expect(resolveFade('leaving', true, false)).toBe('entering');
    expect(resolveFade('entering', false, false)).toBe('leaving');
    expect(resolveFade('off', false, false)).toBe('off');
    expect(resolveFade('off', true, true)).toBe('on');
    expect(resolveFade('on', false, true)).toBe('off');
    expect(settleFade('on')).toBe('on');
    expect(settleFade('off')).toBe('off');
  });
});

describe('two-character stage cast', () => {
  const opening = chapterById(1).opening;
  const alone = opening.findIndex(line => line.speaker === '卢坎' && line.text.includes('谁在路上'));
  const mine = opening.findIndex(line => line.speaker === '我');
  const ask = opening.findIndex(line => line.askName);
  const remembered = opening.findIndex(line => line.text.includes('卢坎把这个名字'));
  const laterNpc = opening.findIndex(line => line.speaker === '卢坎' && line.text.includes('嘴里不利落'));
  const choice = opening.findIndex(line => line.choice?.some(option => option.speaker === '我'));

  it('centers the NPC until 「我」 enters, then parks both and dims the listener', () => {
    expect(alone).toBeGreaterThan(0);
    const hidden = castAt(opening, 0);
    expect(hidden.npc.present).toBe(false);
    expect(hidden.player.present).toBe(false);

    const solo = castAt(opening, alone);
    expect(solo.side).toBe('npc');
    expect(solo.npc).toMatchObject({
      present: true, anchor: 'center', lit: true, file: 'review/cutouts/1-human.webp',
    });
    expect(solo.player.present).toBe(false);
    expect(solo.player.file).toBeNull();

    const still = castAt(opening, mine - 1);
    expect(still.side).toBe('npc');
    expect(still.npc.anchor).toBe('center');
    expect(still.player.present).toBe(false);

    const arrived = castAt(opening, mine);
    expect(arrived.side).toBe('player');
    expect(arrived.npc).toMatchObject({ present: true, anchor: 'left', lit: false });
    expect(arrived.player).toMatchObject({ present: true, anchor: 'right', lit: true, file: PROTAGONIST_CUTOUT });

    const named = castAt(opening, ask);
    expect(named.side).toBe('player');
    expect(named.npc).toMatchObject({ present: true, anchor: 'left', lit: false });
    expect(named.player).toMatchObject({
      present: true, anchor: 'right', lit: true, file: PROTAGONIST_CUTOUT,
    });

    const narration = castAt(opening, remembered);
    expect(narration.side).toBe('narration');
    expect(narration.npc).toMatchObject({ present: true, anchor: 'left', lit: false });
    expect(narration.player).toMatchObject({ present: true, anchor: 'right', lit: false });

    const npcAgain = castAt(opening, laterNpc);
    expect(npcAgain.npc.lit).toBe(true);
    expect(npcAgain.player).toMatchObject({ present: true, lit: false, anchor: 'right' });
  });

  it('drops 「我」 when the line index steps back to before they entered', () => {
    const back = castAt(opening, mine - 1);
    expect(back.player.present).toBe(false);
    expect(back.npc).toMatchObject({ present: true, anchor: 'center', lit: true });
    expect(castAt(opening, mine).player.present).toBe(true);
  });

  it('counts a choice reply, and ignores it again on the prompt', () => {
    const lines: AvgLine[] = [
      { speaker: '卢坎', text: '谁在路上。' },
      {
        text: '下一句让给你。',
        choice: [
          { label: '我听着', reply: '你接着说。', speaker: '我' },
          { label: '你说', reply: '那我直说了。', speaker: '卢坎' },
        ],
      },
      { speaker: '卢坎', text: '那你看着我。' },
    ];
    const prompt = castAt(lines, 1);
    expect(prompt.player.present).toBe(false);
    expect(prompt.npc).toMatchObject({ present: true, anchor: 'center', lit: false });

    const mine = castAt(lines, 1, { reply: 0 });
    expect(mine.player).toMatchObject({ present: true, anchor: 'right', lit: true });
    expect(mine.npc).toMatchObject({ present: true, anchor: 'left', lit: false });

    const theirs = castAt(lines, 1, { reply: 1 });
    expect(theirs.npc).toMatchObject({ present: true, anchor: 'center', lit: true });
    expect(theirs.player.present).toBe(false);

    const undone = castAt(lines, 1, { reply: null, picks: [0, 0] });
    expect(undone.player.present).toBe(false);
    expect(undone.npc.anchor).toBe('center');

    const kept = castAt(lines, 2, { picks: [0, 0] });
    expect(kept.player.present).toBe(true);
    expect(kept.npc).toMatchObject({ present: true, anchor: 'left', lit: true });
    expect(kept.player.lit).toBe(false);
  });

  it('fades both out on an empty shot and brings back anyone already introduced', () => {
    const lines: AvgLine[] = [
      { speaker: '卢坎', text: '在。' },
      { speaker: '我', text: '我也在。' },
      { text: '人走了。', cutout: null },
      { speaker: '卢坎', text: '又来了。' },
    ];
    const pair = castAt(lines, 1);
    expect(pair.npc.anchor).toBe('left');
    expect(pair.player.anchor).toBe('right');

    const empty = castAt(lines, 2);
    expect(empty.npc.present).toBe(false);
    expect(empty.player.present).toBe(false);
    expect(empty.npc).toMatchObject({ anchor: 'left', file: 'review/cutouts/1-human.webp' });
    expect(empty.player).toMatchObject({ anchor: 'right', file: PROTAGONIST_CUTOUT });

    const back = castAt(lines, 3);
    expect(back.npc).toMatchObject({ present: true, anchor: 'left', lit: true });
    expect(back.player).toMatchObject({ present: true, anchor: 'right', lit: false });
  });

  it('uses the monster plate when that form is selected', () => {
    const solo = castAt(opening, alone, { form: 'monster' });
    expect(solo.npc.file).toBe('review/cutouts/1-monster.webp');
    expect(solo.npc.anchor).toBe('center');
  });
});
