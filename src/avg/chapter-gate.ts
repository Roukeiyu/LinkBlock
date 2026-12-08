import type { SceneKind } from './script';

/** How long the black chapter card stays up. Input stays locked for the whole interval. */
export const CHAPTER_GATE_MS = 2400;

export const KIND_LABEL: Record<SceneKind, string> = {
  opening: '初见',
  main: '通关解封',
  extra: '满血余韵',
  reward: '魔物相认',
};

export interface ChapterTip {
  /** Fixed. This card means a new chapter, not the next line. */
  kicker: '下一章';
  /** Destination level title, the same chapter name the meta line uses. */
  title: string;
  /** Destination beat: 初见, 通关解封, 满血余韵, or 魔物相认. */
  kind: string;
}

/**
 * Copy for the black screen between chapters.
 * The kicker is always 「下一章」. The title is the level title of the scene
 * being entered (for example 「第二关 · 沙漠神殿」). The third line is that
 * scene's existing kind label, so a first clear that walks forward reads
 * 「下一章 / 第二关 · 沙漠神殿 / 初见」.
 */
export function chapterTip(levelTitle: string, kind: SceneKind): ChapterTip {
  return { kicker: '下一章', title: levelTitle, kind: KIND_LABEL[kind] };
}
