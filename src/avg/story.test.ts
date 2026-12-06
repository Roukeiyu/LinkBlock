import { describe, expect, it } from 'vitest';
import { artworkRevision, LEVELS } from '../levels';
import { plateUrl, scenePlate } from './art';
import { sceneHanCount } from './script';
import { CHAPTERS, OFFICE, PROTAGONIST, chapterById } from './story';

describe('twenty-chapter script', () => {
  it('follows the campaign one chapter per level', () => {
    expect(CHAPTERS.map(chapter => chapter.levelId)).toEqual(LEVELS.map(level => level.id));
    expect(new Set(CHAPTERS.map(chapter => chapter.name)).size).toBe(CHAPTERS.length);
  });

  it('keeps every main chapter between 2000 and 5000 Han characters', () => {
    const counts = CHAPTERS.map(chapter => ({ id: chapter.levelId, name: chapter.name, n: sceneHanCount(chapter.main) }));
    for (const row of counts) {
      expect(row.n, `${row.id} ${row.name} main ${row.n}`).toBeGreaterThanOrEqual(2000);
      expect(row.n, `${row.id} ${row.name} main ${row.n}`).toBeLessThanOrEqual(5000);
    }
  });

  it('keeps full-health extras to a few hundred characters and shorter than the chapter', () => {
    for (const chapter of CHAPTERS) {
      const extra = sceneHanCount(chapter.extra);
      const main = sceneHanCount(chapter.main);
      expect(extra, `${chapter.levelId} extra ${extra}`).toBeGreaterThanOrEqual(300);
      expect(extra, `${chapter.levelId} extra ${extra}`).toBeLessThanOrEqual(1000);
      expect(extra, chapter.name).toBeLessThan(main);
    }
  });

  it('keeps monster rewards shorter than the main chapter and ending in departure', () => {
    for (const chapter of CHAPTERS) {
      const reward = sceneHanCount(chapter.reward);
      expect(reward, `${chapter.levelId} reward ${reward}`).toBeGreaterThanOrEqual(400);
      expect(reward, chapter.name).toBeLessThan(sceneHanCount(chapter.main));
      expect(chapter.reward.at(-1)?.text, chapter.name).toMatch(/离开|上路/);
    }
  });

  it('names 沈照微 and composites each cutout over its plate', () => {
    expect(PROTAGONIST).toBe('沈照微');
    expect(OFFICE).toBe('巡印者');
    const first = chapterById(1).main.map(line => `${line.speaker ?? ''}${line.text}`).join('');
    expect(first).toContain('沈照微');
    expect(first).toContain('阿澈');
    const finale = chapterById(20).main.map(line => line.text).join('');
    expect(finale).toContain('归衡');
    expect(finale).toContain('沈照微');
    const clear = scenePlate(1, 'main', { text: '解封' });
    expect(clear).toEqual({ background: 'review/backgrounds/1-bg-clear.webp', cutout: 'review/cutouts/1-human.webp' });
    expect(chapterById(1).main.some(line => line.cutout === undefined)).toBe(true);
    expect(artworkRevision(clear.background)).toBe('?v=avg-1');
    expect(artworkRevision(clear.cutout!)).toBe('?v=avg-cutout-r2');
    expect(plateUrl(clear.cutout!)).toBe(`review/cutouts/1-human.webp${artworkRevision(clear.cutout!)}`);
    expect(scenePlate(7, 'extra', { text: '余韵' })).toEqual({
      background: 'review/backgrounds/7-bg-clear.webp', cutout: 'review/cutouts/7-human-ninety.webp',
    });
    expect(scenePlate(20, 'reward', { text: '相认' })).toEqual({
      background: 'review/backgrounds/20-bg-boss.webp', cutout: 'review/cutouts/20-monster.webp',
    });
    expect(scenePlate(3, 'main', { text: '空镜', cutout: null }).cutout).toBeNull();
  });
});
