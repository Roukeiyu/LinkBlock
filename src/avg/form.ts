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
