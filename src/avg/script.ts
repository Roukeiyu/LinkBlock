/** Visual-novel lines. Speaker is omitted for narration. `cutout: null` hides the figure. */
export type CutoutId = 'human' | 'human-ninety' | 'human-perfect' | 'monster' | 'monster-ninety' | 'monster-perfect';

export interface AvgLine {
  speaker?: string;
  text: string;
  /** Undefined inherits the scene default. Null hides the standing figure. */
  cutout?: CutoutId | null;
  bg?: 'clear' | 'boss';
}

export type SceneKind = 'main' | 'extra' | 'reward';

export interface AvgChapter {
  levelId: number;
  name: string;
  main: AvgLine[];
  extra: AvgLine[];
  reward: AvgLine[];
}

const CUTOUTS = new Set<string>(['human', 'human-ninety', 'human-perfect', 'monster', 'monster-ninety', 'monster-perfect', 'none']);

/** Han characters in narration and spoken lines. Speaker labels are not counted. */
export function hanCount(text: string): number {
  return text.match(/\p{Script=Han}/gu)?.length ?? 0;
}

export function sceneHanCount(lines: readonly AvgLine[]): number {
  return lines.reduce((sum, line) => sum + hanCount(line.text), 0);
}

export function linesOf(chapter: AvgChapter, kind: SceneKind): AvgLine[] {
  if (kind === 'main') return chapter.main;
  if (kind === 'extra') return chapter.extra;
  return chapter.reward;
}

/**
 * Blocks are separated by a blank line.
 * First line is `旁白` or a speaker name.
 * An optional `@cutout` tag (or `@none`) may precede the speaker.
 */
export function parseScript(source: string, label = 'script'): AvgLine[] {
  const blocks = source.replace(/\r\n/g, '\n').trim().split(/\n{2,}/);
  const lines: AvgLine[] = [];
  blocks.forEach((block, index) => {
    let body = block.trim();
    if (!body) return;
    let cutout: AvgLine['cutout'] | undefined;
    const tag = /^@(\S+)\n/.exec(body);
    if (tag) {
      if (!CUTOUTS.has(tag[1])) throw new Error(`${label} block ${index + 1} has unknown cutout @${tag[1]}`);
      cutout = tag[1] === 'none' ? null : tag[1] as CutoutId;
      body = body.slice(tag[0].length).trim();
    }
    const splitAt = body.indexOf('\n');
    if (splitAt < 0) throw new Error(`${label} block ${index + 1} needs a speaker line and text`);
    const head = body.slice(0, splitAt).trim();
    const text = body.slice(splitAt + 1).trim().replace(/\n+/g, '');
    if (!head || !text) throw new Error(`${label} block ${index + 1} is empty`);
    lines.push({ speaker: head === '旁白' ? undefined : head, text, ...(cutout !== undefined ? { cutout } : {}) });
  });
  if (!lines.length) throw new Error(`${label} has no lines`);
  return lines;
}

export function defineChapter(levelId: number, name: string, main: string, extra: string, reward: string): AvgChapter {
  return {
    levelId,
    name,
    main: parseScript(main, `${levelId} main`),
    extra: parseScript(extra, `${levelId} extra`),
    reward: parseScript(reward, `${levelId} reward`),
  };
}
