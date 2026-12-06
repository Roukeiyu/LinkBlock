import { parseSceneKey, sceneKey, type SceneRef } from './engine';

export const AVG_STORAGE_KEY = 'linkblock.fenglin.avg';

export interface AvgSave { seen: string[] }

export const EMPTY_AVG: AvgSave = { seen: [] };

export function readAvg(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): AvgSave {
  try {
    const raw = storage?.getItem(AVG_STORAGE_KEY);
    if (!raw) return { seen: [] };
    const parsed = JSON.parse(raw) as { seen?: unknown };
    if (!Array.isArray(parsed.seen)) return { seen: [] };
    const seen: string[] = [];
    for (const key of parsed.seen) {
      if (typeof key !== 'string' || !parseSceneKey(key) || seen.includes(key)) continue;
      seen.push(key);
    }
    return { seen };
  } catch {
    return { seen: [] };
  }
}

export function writeAvg(save: AvgSave, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage) {
  try { storage?.setItem(AVG_STORAGE_KEY, JSON.stringify({ seen: save.seen })); } catch { /* Private mode can reject storage; the scene still finishes. */ }
}

export function markSeen(save: AvgSave, refs: readonly SceneRef[]): AvgSave {
  const seen = [...save.seen];
  for (const ref of refs) {
    const key = sceneKey(ref);
    if (!parseSceneKey(key) || seen.includes(key)) continue;
    seen.push(key);
  }
  return { seen };
}

export function hasSeen(save: AvgSave, ref: SceneRef): boolean {
  return save.seen.includes(sceneKey(ref));
}
