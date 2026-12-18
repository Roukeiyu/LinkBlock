import type { SpeakerSide } from './standee';
import { PROTAGONIST } from './story';

/** Narration is an omitted speaker or 旁白. Any other name is spoken dialogue. */
export function lineVoice(speaker: string | undefined): 'speech' | 'narration' {
  const name = speaker?.trim();
  return name && name !== '旁白' ? 'speech' : 'narration';
}

/** 「我」 and the protagonist's name are the player. Every other speaker is an NPC. */
export function speechSide(speaker: string | undefined, playerName: string): SpeakerSide {
  if (lineVoice(speaker) !== 'speech') return 'narration';
  const name = speaker?.trim() ?? '';
  if (name === '我' || name === PROTAGONIST || name === playerName.trim()) return 'player';
  return 'npc';
}
