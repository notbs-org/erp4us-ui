import type { Message } from './messages';
import { typedDecimal } from './typed-number';
import type { Values } from './values';

/** What is wrong with one entry, in words that name its place, what is
 * allowed and what was typed: "Line 1 · SPR-2001: 1 to 1,000 whole pieces.
 * Entered: 10,000,000." */
export function entryProblem(
  t: (key: Message) => string,
  german: boolean,
  format: ReturnType<Values['format']>,
  where: string,
  allowed: string,
  typed: string,
): string {
  const number = typedDecimal(typed, german, 20);
  const shown =
    number === null ? typed.trim().slice(0, 40) : format.quantity(number);
  return (
    `${where}: ${allowed}.` +
    (shown ? ` ${t('entryTyped').replace('{typed}', () => shown)}` : '')
  );
}

/** Puts the cursor into the field that needs a correction, once it shows. */
export const focusField = (id: string) =>
  setTimeout(() => {
    const field = document.getElementById(id);
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: 'center' });
  });
