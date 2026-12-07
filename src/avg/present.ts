import type { AvgLine, AvgOption } from './script';
import { PROTAGONIST } from './story';

/** Swap the canonical protagonist token for the name the player is using. */
export function substituteProtagonist(text: string, name: string): string {
  if (!text || !name || name === PROTAGONIST) return text;
  return text.replaceAll(PROTAGONIST, name);
}

function presentOption(option: AvgOption, name: string): AvgOption {
  return {
    ...option,
    label: substituteProtagonist(option.label, name),
    reply: substituteProtagonist(option.reply, name),
    ...(option.speaker ? { speaker: substituteProtagonist(option.speaker, name) } : {}),
  };
}

/** Speaker labels, narration, and choice copy, with the player's name filled in. */
export function presentLine(line: AvgLine, name: string): AvgLine {
  return {
    ...line,
    ...(line.speaker ? { speaker: substituteProtagonist(line.speaker, name) } : {}),
    text: substituteProtagonist(line.text, name),
    ...(line.choice ? { choice: line.choice.map(option => presentOption(option, name)) } : {}),
  };
}
