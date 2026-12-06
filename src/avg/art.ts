import { artworkRevision } from '../levels';
import type { SceneKind, AvgLine, CutoutId } from './script';

export type PlateBg = 'clear' | 'boss';

export function cutoutFile(levelId: number, cutout: CutoutId): string {
  return `review/cutouts/${levelId}-${cutout}.webp`;
}

export function backgroundFile(levelId: number, bg: PlateBg): string {
  return `review/backgrounds/${levelId}-bg-${bg}.webp`;
}

export function defaultCutout(kind: SceneKind): CutoutId {
  if (kind === 'reward') return 'monster';
  if (kind === 'extra') return 'human-ninety';
  return 'human';
}

export function defaultBackground(kind: SceneKind): PlateBg {
  return kind === 'reward' ? 'boss' : 'clear';
}

/** Cutout layered on the completed plate. A checkerboard is never used in play. */
export function scenePlate(levelId: number, kind: SceneKind, line: AvgLine): { background: string; cutout: string | null } {
  const bg = line.bg ?? defaultBackground(kind);
  const figure = line.cutout === undefined ? defaultCutout(kind) : line.cutout;
  return {
    background: backgroundFile(levelId, bg),
    cutout: figure ? cutoutFile(levelId, figure) : null,
  };
}

export function plateUrl(file: string): string {
  return `${file}${artworkRevision(file)}`;
}
