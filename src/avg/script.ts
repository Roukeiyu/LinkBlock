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

/** Formal CG plate. 1 is the base illustration; 2 is the mid-scene differential. */
export type CgVariant = 1 | 2;

export interface AvgLine {
  speaker?: string;
  text: string;
  /** Undefined inherits the scene default. Null hides the standing figure. */
  cutout?: CutoutId | null;
  bg?: 'clear' | 'boss';
  expression?: ExpressionId;
  /**
   * Formal CG differential. Sticky: a tagged line holds until a later `@cg` tag.
   * Untagged scenes stay on the base plate.
   */
  cgVariant?: CgVariant;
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

export type SceneKind = 'meet' | 'meetClear' | 'gift' | 'giftClear' | 'hidden' | 'hiddenClear';

export interface AvgChapter {
  levelId: number;
  name: string;
  /** First meeting, ending on the stage-1 enter beat. */
  meet: AvgLine[];
  /** After the first stage: the seal loosens, and the visit is not over yet. */
  meetClear: AvgLine[];
  /** Preparing to leave. The NPC's gift is the reason to stay one more fight. */
  gift: AvgLine[];
  /** After the second stage: the gift is handed over, then the road continues. */
  giftClear: AvgLine[];
  /** Optional return after both main stages. */
  hidden: AvgLine[];
  /** Intimate post-clear beat for the hidden stage. */
  hiddenClear: AvgLine[];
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
  return chapter[kind];
}

export function isOpeningKind(kind: SceneKind): boolean {
  return kind === 'meet' || kind === 'gift' || kind === 'hidden';
}

export function openingKindForSlot(slot: 'meet' | 'gift' | 'hidden'): SceneKind {
  return slot;
}

export function clearKindForSlot(slot: 'meet' | 'gift' | 'hidden'): SceneKind {
  if (slot === 'meet') return 'meetClear';
  if (slot === 'gift') return 'giftClear';
  return 'hiddenClear';
}

interface ParsedHead {
  body: string;
  cutout?: AvgLine['cutout'];
  expression?: ExpressionId;
  cgVariant?: CgVariant;
  enter: boolean;
  askName: boolean;
}

function parseCgVariant(raw: string, label: string, index: number): CgVariant {
  if (raw === '1' || raw === '2') return Number(raw) as CgVariant;
  throw new Error(`${label} block ${index + 1} has unknown CG variant @cg ${raw}`);
}

function takeTags(source: string, label: string, index: number): ParsedHead {
  let body = source.trim();
  let cutout: AvgLine['cutout'] | undefined;
  let expression: ExpressionId | undefined;
  let cgVariant: CgVariant | undefined;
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
    const cg = /^@cg\s+(\S+)\n/.exec(body);
    if (cg) {
      cgVariant = parseCgVariant(cg[1], label, index);
      body = body.slice(cg[0].length).trim();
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
  return { body, cutout, expression, cgVariant, enter, askName };
}

function spoken(body: string, label: string, index: number): { speaker?: string; text: string } {
  const splitAt = body.indexOf('\n');
  if (splitAt < 0) throw new Error(`${label} block ${index + 1} needs a speaker line and text`);
  const head = body.slice(0, splitAt).trim();
  const text = body.slice(splitAt + 1).trim().replace(/\n+/g, '');
  if (!head || !text) throw new Error(`${label} block ${index + 1} is empty`);
  return { speaker: head === '旁白' ? undefined : head, text };
}

/** Costume and CG tags may sit above `@choice`. They belong to the prompt and, through the engine, its replies. */
function leadingCutout(raw: string, label: string, index: number): { body: string; cutout?: AvgLine['cutout']; cgVariant?: CgVariant } {
  let body = raw.trim();
  let cutout: AvgLine['cutout'] | undefined;
  let cgVariant: CgVariant | undefined;
  while (!body.startsWith('@choice')) {
    const cg = /^@cg\s+(\S+)\n/.exec(body);
    if (cg) {
      cgVariant = parseCgVariant(cg[1], label, index);
      body = body.slice(cg[0].length).trim();
      continue;
    }
    const tag = /^@(\S+)\n/.exec(body);
    if (!tag || !CUTOUTS.has(tag[1])) break;
    cutout = tag[1] === 'none' ? null : tag[1] as CutoutId;
    body = body.slice(tag[0].length).trim();
  }
  return { body, cutout, cgVariant };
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
 * Optional tags may precede the speaker: `@cutout`, `@none`, `@enter`, `@askname`, `@mood soft`, `@cg 1`, `@cg 2`.
 * A `@choice` … `@endchoice` block is one prompt plus short replies that merge afterward.
 * A costume tag may precede `@choice`; it stays on the prompt.
 */
export function parseScript(source: string, label = 'script', preserved: readonly string[] = []): AvgLine[] {
  const blocks = source.replace(/\r\n/g, '\n').trim().split(/\n{2,}/);
  const lines: AvgLine[] = [];
  blocks.forEach((block, index) => {
    const raw = block.trim();
    if (!raw) return;
    const headed = leadingCutout(raw, label, index);
    if (/^@choice(\n|$)/.test(headed.body)) {
      const choice = parseChoice(headed.body, label, index);
      if (headed.cutout !== undefined) choice.cutout = headed.cutout;
      if (headed.cgVariant) choice.cgVariant = headed.cgVariant;
      lines.push(choice);
      return;
    }
    const tagged = takeTags(raw, label, index);
    const line = spoken(tagged.body, label, index);
    lines.push(...expandDialogueBeats({
      ...line,
      ...(tagged.cutout !== undefined ? { cutout: tagged.cutout } : {}),
      ...(tagged.expression ? { expression: tagged.expression } : {}),
      ...(tagged.cgVariant ? { cgVariant: tagged.cgVariant } : {}),
      ...(tagged.enter ? { enter: true } : {}),
      ...(tagged.askName ? { askName: true } : {}),
    }, preserved));
  });
  if (!lines.length) throw new Error(`${label} has no lines`);
  return lines;
}

/** Sticky CG plate at this line. Untagged prefixes stay on the base illustration. */
export function cgVariantAt(lines: readonly AvgLine[], lineIndex: number): CgVariant {
  let variant: CgVariant = 1;
  const end = Math.min(Math.max(0, lineIndex), Math.max(0, lines.length - 1));
  for (let i = 0; i <= end && i < lines.length; i++) {
    const tagged = lines[i]?.cgVariant;
    if (tagged === 1 || tagged === 2) variant = tagged;
  }
  return variant;
}

function requireEnter(lines: AvgLine[], label: string): AvgLine[] {
  const enterAt = lines.findIndex(line => line.enter);
  if (enterAt < 0) throw new Error(`${label} has no @enter beat`);
  if (lines.filter(line => line.enter).length > 1) throw new Error(`${label} has more than one @enter beat`);
  return lines.map((line, index) => ({ ...line, enter: index === lines.length - 1 }));
}

export function defineChapter(
  levelId: number,
  name: string,
  meet: string,
  meetClear: string,
  gift: string,
  giftClear: string,
  hidden: string,
  hiddenClear: string,
): AvgChapter {
  const preserved = dialogueSpansKeptWhole(levelId);
  const meetLines = requireEnter(parseScript(meet, `${levelId} meet`, preserved), `${levelId} meet`);
  const giftLines = requireEnter(parseScript(gift, `${levelId} gift`, preserved), `${levelId} gift`);
  const hiddenLines = requireEnter(parseScript(hidden, `${levelId} hidden`, preserved), `${levelId} hidden`);
  const chapter: AvgChapter = {
    levelId,
    name,
    meet: meetLines,
    meetClear: parseScript(meetClear, `${levelId} meetClear`, preserved),
    gift: giftLines,
    giftClear: parseScript(giftClear, `${levelId} giftClear`, preserved),
    hidden: hiddenLines,
    hiddenClear: parseScript(hiddenClear, `${levelId} hiddenClear`, preserved),
  };
  for (const kind of ['meetClear', 'giftClear', 'hiddenClear'] as const) {
    if (chapter[kind].some(line => line.enter)) throw new Error(`${levelId} ${kind} must not enter a stage`);
  }
  return chapter;
}
