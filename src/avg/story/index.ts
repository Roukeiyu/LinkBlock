import type { AvgChapter } from '../script';
import { act1 } from './act1';
import { act2 } from './act2';
import { act3 } from './act3';
import { act4 } from './act4';

export const PROTAGONIST = '沈照微';
export const OFFICE = '巡印者';

export const CHAPTERS: AvgChapter[] = [...act1, ...act2, ...act3, ...act4];

export function chapterById(levelId: number): AvgChapter {
  return CHAPTERS.find(chapter => chapter.levelId === levelId) ?? CHAPTERS[0];
}
