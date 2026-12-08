import type { AvgLine } from './script';

const OPEN_QUOTE: Record<string, string> = { '「': '」', '『': '』', '“': '”', '《': '》', '（': '）' };
const STOPS = '。！？';

/**
 * Break prose on full stops outside quotes and parentheses.
 * A run of 。！？ stays on the sentence it closes. One sentence is left unchanged.
 */
export function splitDialogueText(text: string): string[] {
  const parts: string[] = [];
  const stack: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const closer = OPEN_QUOTE[ch];
    if (closer) {
      stack.push(closer);
      continue;
    }
    if (stack.length && ch === stack[stack.length - 1]) {
      stack.pop();
      continue;
    }
    if (stack.length || !STOPS.includes(ch)) continue;
    let end = i;
    while (end + 1 < text.length && STOPS.includes(text[end + 1])) end++;
    if (!text.slice(end + 1).trim()) {
      i = end;
      continue;
    }
    const piece = text.slice(start, end + 1).trim();
    if (piece) parts.push(piece);
    start = end + 1;
    i = end;
  }
  const tail = text.slice(start).trim();
  if (tail) parts.push(tail);
  return parts.length ? parts : [text];
}

/** Keep `spans` intact so a later wording swap can still see the whole phrase. */
export function splitDialoguePreserving(text: string, spans: readonly string[]): string[] {
  const sorted = [...spans].filter(span => span.length > 0).sort((a, b) => b.length - a.length);
  if (!sorted.some(span => text.includes(span))) return splitDialogueText(text);
  let masked = text;
  const used: { token: string; span: string }[] = [];
  for (const span of sorted) {
    if (!masked.includes(span)) continue;
    const token = `\uE000${used.length}\uE001`;
    masked = masked.split(span).join(token);
    used.push({ token, span });
  }
  return splitDialogueText(masked).map(part => used.reduce((next, item) => next.split(item.token).join(item.span), part));
}

/**
 * One spoken or narrated box per sentence. Choices stay one beat.
 * `@enter` stays on the last sentence so the level still opens there.
 * `@askname` stays on the first sentence, where the name is typed.
 */
export function expandDialogueBeats(line: AvgLine, preserved: readonly string[] = []): AvgLine[] {
  if (line.choice?.length) return [line];
  const parts = splitDialoguePreserving(line.text, preserved);
  if (parts.length < 2) return [line];
  return parts.map((text, index) => {
    const beat: AvgLine = { ...line, text };
    if (index !== parts.length - 1) delete beat.enter;
    if (index !== 0) delete beat.askName;
    return beat;
  });
}
