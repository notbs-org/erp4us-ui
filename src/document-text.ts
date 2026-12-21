// The small Markdown subset of document texts, the same as the services'
// FormattedText (sdk nabs-values): paragraphs, line breaks, **bold**, *italic*,
// "- " bullets and "1. " numbers. Everything else is shown as typed; HTML,
// links and images are refused by the services.
export const maxTextLength = 2000;

export interface TextSpan {
  text: string;
  bold: boolean;
  italic: boolean;
}
export type TextBlock =
  | { kind: 'paragraph'; lines: TextSpan[][] }
  | { kind: 'bullets'; items: TextSpan[][] }
  | { kind: 'numbers'; start: number; items: TextSpan[][] };

/** One form for equal texts: LF, no space around lines, one empty line. */
export function canonicalText(value: string): string {
  const lines: string[] = [];
  for (const raw of value.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    if (line || lines.at(-1)) lines.push(line);
  }
  if (lines.at(-1) === '') lines.pop();
  return lines.join('\n');
}

export type TextProblem = 'tooLong' | 'html' | 'link' | 'control';

/** Why the services would refuse a text that is not empty. */
export function textProblem(value: string): TextProblem | null {
  const text = canonicalText(value);
  if ([...text].length > maxTextLength) return 'tooLong';
  if (/[\x00-\x09\x0b-\x1f\x7f-\x9f]/.test(text)) return 'control';
  if (/<(?:!|\/[A-Za-z]|[A-Za-z][^]*>)/.test(text)) return 'html';
  return text.includes('](') ? 'link' : null;
}

export function textBlocks(value: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  let open: TextBlock | null = null;
  for (const line of canonicalText(value).split('\n')) {
    if (!line) {
      open = null;
      continue;
    }
    const bullet = /^[-*] (.*)$/.exec(line);
    const number = /^(\d{1,3})\. (.*)$/.exec(line);
    if (bullet) {
      if (open?.kind !== 'bullets')
        blocks.push((open = { kind: 'bullets', items: [] }));
      open.items.push(spans(bullet[1]));
    } else if (number) {
      if (open?.kind !== 'numbers')
        blocks.push(
          (open = { kind: 'numbers', start: Number(number[1]), items: [] }),
        );
      open.items.push(spans(number[2]));
    } else {
      if (open?.kind !== 'paragraph')
        blocks.push((open = { kind: 'paragraph', lines: [] }));
      open.lines.push(spans(line));
    }
  }
  return blocks;
}

const word = (char: string | undefined) => !!char && /[\p{L}\p{N}]/u.test(char);
const blank = (char: string | undefined) => !char || /\s/u.test(char);
function stars(chars: string[], at: number) {
  let count = 0;
  while (chars[at + count] === '*') count += 1;
  return count;
}

/** Where the text a mark opens ends. A mark opens before a word and closes
 * after one, so "100*200*300 mm" keeps its stars. */
function closing(chars: string[], at: number, count: number): number | null {
  const from = at + count;
  if (word(chars[at - 1]) || blank(chars[from])) return null;
  let end = from;
  while (end < chars.length) {
    if (chars[end] === '\\') end += 2;
    else if (chars[end] === '*') {
      const run = stars(chars, end);
      if (
        run === count &&
        end > from &&
        !blank(chars[end - 1]) &&
        !word(chars[end + run])
      )
        return end;
      end += run;
    } else end += 1;
  }
  return null;
}

function spans(line: string): TextSpan[] {
  const found: TextSpan[] = [];
  const push = (char: string, bold: boolean, italic: boolean) => {
    const last = found.at(-1);
    if (last && last.bold === bold && last.italic === italic) last.text += char;
    else found.push({ text: char, bold, italic });
  };
  const style = (chars: string[], bold: boolean, italic: boolean) => {
    let at = 0;
    while (at < chars.length) {
      if (chars[at] === '\\' && chars[at + 1] === '*') {
        push('*', bold, italic);
        at += 2;
        continue;
      }
      if (chars[at] !== '*') {
        push(chars[at], bold, italic);
        at += 1;
        continue;
      }
      const count = stars(chars, at);
      const mark =
        count <= 3 && !(bold && count >= 2) && !(italic && count % 2 === 1);
      const end = mark ? closing(chars, at, count) : null;
      if (end === null) {
        for (let i = 0; i < count; i += 1) push('*', bold, italic);
        at += count;
      } else {
        style(
          chars.slice(at + count, end),
          bold || count >= 2,
          italic || count % 2 === 1,
        );
        at = end + count;
      }
    }
  };
  style([...line], false, false);
  return found;
}
