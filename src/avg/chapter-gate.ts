import type { SceneKind } from './script';

/** How long the black chapter card stays up. Input stays locked for the whole interval. */
export const CHAPTER_GATE_MS = 2400;

export const KIND_LABEL: Record<SceneKind, string> = {
  meet: '初见',
  meetClear: '解封',
  gift: '临别',
  giftClear: '赠物',
  hidden: '再访',
  hiddenClear: '亲密',
};

export interface ChapterTip {
  /** Fixed. This card means a new chapter, not the next line. */
  kicker: '下一章';
  /** Destination level title, the same chapter name the meta line uses. */
  title: string;
  /** Destination beat: 初见, 解封, 临别, 赠物, 再访, or 亲密. */
  kind: string;
}

/**
 * Copy for the black screen between chapters.
 * The kicker is always 「下一章」. The title is the chapter title of the scene
 * being entered (for example 「第二章 · 沙漠神殿」). The third line is that
 * scene's existing kind label, so a first clear that walks forward reads
 * 「下一章 / 第二章 · 沙漠神殿 / 初见」.
 */
export function chapterTip(levelTitle: string, kind: SceneKind): ChapterTip {
  return { kicker: '下一章', title: levelTitle, kind: KIND_LABEL[kind] };
}
