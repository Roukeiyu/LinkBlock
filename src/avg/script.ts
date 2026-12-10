import { dialogueSpansKeptWhole } from './appearance';
import { expandDialogueBeats } from './sentences';

/** Visual-novel lines. Speaker is omitted for narration. `cutout: null` hides the figure. */
export type CutoutId = 'human' | 'human-ninety' | 'human-perfect' | 'monster' | 'monster-ninety' | 'monster-perfect';

/**
 * Expression hook. soft / shy / warm / tense select a face on the normal cutout.
 * smile stays on the default portrait. hurt is unused and has no portrait.
 * A mood never changes ninety or perfect clothes.
 */
export type ExpressionId = 'soft' | 'shy' | 'warm' | 'smile' | 'tense' | 'hurt';

export const EXPRESSION_IDS: readonly ExpressionId[] = ['soft', 'shy', 'warm', 'smile', 'tense', 'hurt'];

export interface AvgOption {
  label: string;
  reply: string;
  speaker?: string;
  expression?: ExpressionId;
}

export interface AvgLine {
  speaker?: string;
  text: string;
  /** Undefined inherits the scene default. Null hides the standing figure. */
  cutout?: CutoutId | null;
  bg?: 'clear' | 'boss';
  expression?: ExpressionId;
  /**
   * Clickable replies. They do not branch the plot: every option returns to the next line.
   * The first option is the neutral default used when the scene is skipped.
   */
  choice?: AvgOption[];
  /** Last beat of an opening. Leaving this line enters the level. */
  enter?: boolean;
  /** The player may type the protagonist's name on this line. Blank keeps 沈照微. */
  askName?: boolean;
}

export type SceneKind = 'opening' | 'main' | 'extra' | 'reward';

export interface AvgChapter {
  levelId: number;
  name: string;
  /** Arrival through the enter-level beat. */
  opening: AvgLine[];
  /** Closing: unsealing aftermath. Journal kind remains `main`. */
  main: AvgLine[];
  extra: AvgLine[];
  reward: AvgLine[];
}

const CUTOUTS = new Set<string>(['human', 'human-ninety', 'human-perfect', 'monster', 'monster-ninety', 'monster-perfect', 'none']);
const EXPRESSIONS = new Set<string>(EXPRESSION_IDS);

/** Han characters in narration and spoken lines. Speaker labels are not counted. */
export function hanCount(text: string): number {
  return text.match(/\p{Script=Han}/gu)?.length ?? 0;
}

export function sceneHanCount(lines: readonly AvgLine[]): number {
  return lines.reduce((sum, line) => {
    const choice = line.choice?.reduce((inner, option) => inner + hanCount(option.label) + hanCount(option.reply), 0) ?? 0;
    return sum + hanCount(line.text) + choice;
  }, 0);
}

export function linesOf(chapter: AvgChapter, kind: SceneKind): AvgLine[] {
  if (kind === 'opening') return chapter.opening;
  if (kind === 'main') return chapter.main;
  if (kind === 'extra') return chapter.extra;
  return chapter.reward;
}

interface ParsedHead {
  body: string;
  cutout?: AvgLine['cutout'];
  expression?: ExpressionId;
  enter: boolean;
  askName: boolean;
}

function takeTags(source: string, label: string, index: number): ParsedHead {
  let body = source.trim();
  let cutout: AvgLine['cutout'] | undefined;
  let expression: ExpressionId | undefined;
  let enter = false;
  let askName = false;
  while (body.startsWith('@')) {
    const mood = /^@mood\s+(\S+)\n/.exec(body);
    if (mood) {
      if (!EXPRESSIONS.has(mood[1])) throw new Error(`${label} block ${index + 1} has unknown expression @mood ${mood[1]}`);
      expression = mood[1] as ExpressionId;
      body = body.slice(mood[0].length).trim();
      continue;
    }
    const tag = /^@(\S+)\n/.exec(body);
    if (!tag) break;
    if (tag[1] === 'enter') {
      enter = true;
      body = body.slice(tag[0].length).trim();
      continue;
    }
    if (tag[1] === 'askname') {
      askName = true;
      body = body.slice(tag[0].length).trim();
      continue;
    }
    if (!CUTOUTS.has(tag[1])) throw new Error(`${label} block ${index + 1} has unknown cutout @${tag[1]}`);
    cutout = tag[1] === 'none' ? null : tag[1] as CutoutId;
    body = body.slice(tag[0].length).trim();
  }
  return { body, cutout, expression, enter, askName };
}

function spoken(body: string, label: string, index: number): { speaker?: string; text: string } {
  const splitAt = body.indexOf('\n');
  if (splitAt < 0) throw new Error(`${label} block ${index + 1} needs a speaker line and text`);
  const head = body.slice(0, splitAt).trim();
  const text = body.slice(splitAt + 1).trim().replace(/\n+/g, '');
  if (!head || !text) throw new Error(`${label} block ${index + 1} is empty`);
  return { speaker: head === '旁白' ? undefined : head, text };
}

/** Costume tags may sit above `@choice`. They belong to the prompt and, through the engine, its replies. */
function leadingCutout(raw: string): { body: string; cutout?: AvgLine['cutout'] } {
  let body = raw.trim();
  let cutout: AvgLine['cutout'] | undefined;
  while (!body.startsWith('@choice')) {
    const tag = /^@(\S+)\n/.exec(body);
    if (!tag || !CUTOUTS.has(tag[1])) break;
    cutout = tag[1] === 'none' ? null : tag[1] as CutoutId;
    body = body.slice(tag[0].length).trim();
  }
  return { body, cutout };
}

function parseChoice(source: string, label: string, index: number): AvgLine {
  const trimmed = source.trim();
  if (!trimmed.endsWith('@endchoice')) throw new Error(`${label} block ${index + 1} choice is missing @endchoice`);
  const inner = trimmed.slice('@choice'.length, trimmed.length - '@endchoice'.length).trim();
  const chunks = inner.split(/\n@option /);
  const prompt = spoken(chunks[0], label, index);
  const options: AvgOption[] = chunks.slice(1).map(chunk => {
    let body = chunk.trim();
    const lineBreak = body.indexOf('\n');
    if (lineBreak < 0) throw new Error(`${label} block ${index + 1} option needs a reply`);
    const optionLabel = body.slice(0, lineBreak).trim();
    body = body.slice(lineBreak + 1).trim();
    let expression: ExpressionId | undefined;
    const mood = /^@mood\s+(\S+)\n/.exec(body);
    if (mood) {
      if (!EXPRESSIONS.has(mood[1])) throw new Error(`${label} block ${index + 1} has unknown expression @mood ${mood[1]}`);
      expression = mood[1] as ExpressionId;
      body = body.slice(mood[0].length).trim();
    }
    const reply = spoken(body, label, index);
    if (!optionLabel) throw new Error(`${label} block ${index + 1} option label is empty`);
    return { label: optionLabel, reply: reply.text, speaker: reply.speaker, ...(expression ? { expression } : {}) };
  });
  if (options.length < 2) throw new Error(`${label} block ${index + 1} choice needs at least two options`);
  return { ...prompt, choice: options };
}

/**
 * Blocks are separated by a blank line.
 * First line is `旁白` or a speaker name.
 * Optional tags may precede the speaker: `@cutout`, `@none`, `@enter`, `@askname`, `@mood soft`.
 * A `@choice` … `@endchoice` block is one prompt plus short replies that merge afterward.
 * A costume tag may precede `@choice`; it stays on the prompt.
 */
export function parseScript(source: string, label = 'script', preserved: readonly string[] = []): AvgLine[] {
  const blocks = source.replace(/\r\n/g, '\n').trim().split(/\n{2,}/);
  const lines: AvgLine[] = [];
  blocks.forEach((block, index) => {
    const raw = block.trim();
    if (!raw) return;
    const headed = leadingCutout(raw);
    if (/^@choice(\n|$)/.test(headed.body)) {
      const choice = parseChoice(headed.body, label, index);
      if (headed.cutout !== undefined) choice.cutout = headed.cutout;
      lines.push(choice);
      return;
    }
    const tagged = takeTags(raw, label, index);
    const line = spoken(tagged.body, label, index);
    lines.push(...expandDialogueBeats({
      ...line,
      ...(tagged.cutout !== undefined ? { cutout: tagged.cutout } : {}),
      ...(tagged.expression ? { expression: tagged.expression } : {}),
      ...(tagged.enter ? { enter: true } : {}),
      ...(tagged.askName ? { askName: true } : {}),
    }, preserved));
  });
  if (!lines.length) throw new Error(`${label} has no lines`);
  return lines;
}

export function defineChapter(levelId: number, name: string, main: string, extra: string, reward: string): AvgChapter {
  const preserved = dialogueSpansKeptWhole(levelId);
  const lines = parseScript(main, `${levelId} main`, preserved);
  const enterAt = lines.findIndex(line => line.enter);
  if (enterAt < 0) throw new Error(`${levelId} main has no @enter beat`);
  if (lines.slice(enterAt + 1).some(line => line.enter)) throw new Error(`${levelId} main has more than one @enter beat`);
  const opening = lines.slice(0, enterAt + 1);
  const closing = lines.slice(enterAt + 1);
  if (!closing.length) throw new Error(`${levelId} main closing is empty`);
  return {
    levelId,
    name,
    opening,
    main: closing,
    extra: parseScript(extra, `${levelId} extra`, preserved),
    reward: parseScript(reward, `${levelId} reward`, preserved),
  };
}
