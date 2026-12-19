import { parseSceneKey, sceneKey, type SceneRef } from './engine';
import { PROTAGONIST } from './story';

export const AVG_STORAGE_KEY = 'linkblock.fenglin.avg';
export const NAME_LIMIT = 12;

export interface AvgSave { seen: string[]; name?: string }

export const EMPTY_AVG: AvgSave = { seen: [] };

/** Empty, the default, or anything outside a short readable name becomes "use 沈照微". */
export function normalizePlayerName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/\s+/g, '').slice(0, NAME_LIMIT).replace(/[^\p{Script=Han}A-Za-z0-9·]/gu, '');
  if (!cleaned || cleaned === PROTAGONIST) return '';
  return cleaned;
}

export function protagonistName(save: AvgSave): string {
  return save.name || PROTAGONIST;
}

export function readAvg(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): AvgSave {
  try {
    const raw = storage?.getItem(AVG_STORAGE_KEY);
    if (!raw) return { seen: [] };
    const parsed = JSON.parse(raw) as { seen?: unknown; name?: unknown };
    if (!Array.isArray(parsed.seen)) return { seen: [] };
    const seen: string[] = [];
    for (const key of parsed.seen) {
      if (typeof key !== 'string') continue;
      const ref = parseSceneKey(key);
      if (!ref) continue;
      const canonical = sceneKey(ref);
      if (seen.includes(canonical)) continue;
      seen.push(canonical);
    }
    const name = normalizePlayerName(parsed.name);
    return name ? { seen, name } : { seen };
  } catch {
    return { seen: [] };
  }
}

export function writeAvg(save: AvgSave, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage) {
  try {
    const payload: { seen: string[]; name?: string } = { seen: save.seen };
    if (save.name) payload.name = save.name;
    storage?.setItem(AVG_STORAGE_KEY, JSON.stringify(payload));
  } catch { /* Private mode can reject storage; the scene still finishes. */ }
}

export function markSeen(save: AvgSave, refs: readonly SceneRef[]): AvgSave {
  const seen = [...save.seen];
  for (const ref of refs) {
    const key = sceneKey(ref);
    if (!parseSceneKey(key) || seen.includes(key)) continue;
    seen.push(key);
  }
  return save.name ? { seen, name: save.name } : { seen };
}

export function hasSeen(save: AvgSave, ref: SceneRef): boolean {
  return save.seen.includes(sceneKey(ref));
}
