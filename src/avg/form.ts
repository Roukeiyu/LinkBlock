/** Same key as the 设置 toggle «角色形态». */
export const CHARACTER_FORM_KEY = 'linkblock.fenglin.character-form';

export type CharacterForm = 'human' | 'monster';

export function readCharacterForm(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): CharacterForm {
  try {
    return storage?.getItem(CHARACTER_FORM_KEY) === 'monster' ? 'monster' : 'human';
  } catch {
    return 'human';
  }
}

/** True only after an explicit 人形 / 魔物 choice. An unset key is not a choice. */
export function hasChosenCharacterForm(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): boolean {
  try {
    const value = storage?.getItem(CHARACTER_FORM_KEY);
    return value === 'human' || value === 'monster';
  } catch {
    return false;
  }
}
