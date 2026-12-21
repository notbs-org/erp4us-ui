import { expect, test } from '@playwright/test';
import { canonicalText, textBlocks, textProblem } from '../src/document-text';
import cases from './support/formatted-text-cases.json';

// The cases the services publish for the same text (sdk
// contracts/examples/formatted-text-cases.json).
test('a document text reads as the services print it', () => {
  for (const { input, text, blocks } of cases.valid) {
    expect(canonicalText(input), input).toBe(text);
    expect(textProblem(input), input).toBeNull();
    expect(
      textBlocks(input).map((block) =>
        block.kind === 'paragraph'
          ? { paragraph: block.lines }
          : block.kind === 'bullets'
            ? { bullets: block.items }
            : { numbers: { start: block.start, items: block.items } },
      ),
      input,
    ).toEqual(blocks);
  }
  for (const input of cases.invalid)
    expect(!canonicalText(input) || textProblem(input), input).toBeTruthy();
  expect(textProblem('ü'.repeat(2000))).toBeNull();
  expect(textProblem('ü'.repeat(2001))).toBe('tooLong');
});
