import { expect, test } from '@playwright/test';
import { eurPerEach } from '../src/article-commercial-api';
import { paymentAmount } from '../src/sales-invoice-api';
import { canonicalPercent } from '../src/sales-quotation-api';
import { shownDecimal, typedDecimal } from '../src/typed-number';

// Typed text, then what it means in German and in English; null is refused.
const cases: [string, string | null, string | null][] = [
  ['1250', '1250', '1250'],
  ['1.250', '1250', '1.25'],
  ['1,250', '1.25', '1250'],
  ['1.250,50', '1250.5', null],
  ['1,250.50', null, '1250.5'],
  ['1250,5', '1250.5', '1250.5'],
  ['1250.5', '1250.5', '1250.5'],
  ['1.250.000', '1250000', null],
  ['1,250,000', null, '1250000'],
  ['14.3', '14.3', '14.3'],
  ['14,3', '14.3', '14.3'],
  ['0.125', '0.125', '0.125'],
  ['0,125', '0.125', '0.125'],
  // Neither a thousands sign nor surely a decimal point.
  ['1250.125', null, '1250.125'],
  ['1250,125', '1250.125', null],
  ['12.34,5', null, null],
  ['1.25.000', null, null],
  ['1 250', '1250', '1250'],
  ['', null, null],
  ['-3', null, null],
  ['1e3', null, null],
];

test('typed numbers follow the number signs of the language and are never guessed', () => {
  for (const [typed, german, english] of cases) {
    expect(typedDecimal(typed, true, 6), `German ${typed}`).toBe(german);
    expect(typedDecimal(typed, false, 6), `English ${typed}`).toBe(english);
  }
  // What a field shows reads back as the same number.
  for (const value of ['1.25', '1250.5', '0.125', '12345.678901', '7'])
    for (const german of [true, false])
      expect(typedDecimal(shownDecimal(value, german), german, 6)).toBe(value);
  expect(eurPerEach('1.250', true)?.amount).toBe('1250');
  expect(paymentAmount('5.000,00', true)).toBe('5000.00');
  expect(paymentAmount('5,000.00', false)).toBe('5000.00');
  expect(canonicalPercent('2,5', true)).toBe('2.5');
  expect(canonicalPercent('100,01', true)).toBeNull();
});
