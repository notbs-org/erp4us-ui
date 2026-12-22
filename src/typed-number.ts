/** A typed number as canonical decimal text, or null: the one way every
 * field of the Workspace reads numbers. In German `1.250` and `1.250,50` are
 * thousands and `1250,5` is a decimal; in English it is the other way round.
 * The other language's decimal sign is taken only where it cannot be a
 * thousands sign (`14.3`, `0.125`); anything else, such as `1250.125`, is
 * refused instead of guessed. Not negative. */
export function typedDecimal(
  typed: string,
  german: boolean,
  decimals: number,
): string | null {
  const text = typed.trim().replace(/[\s\u00a0\u202f]/g, '');
  const [group, sign] = german ? ['.', ','] : [',', '.'];
  const thousands = german
    ? /^[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?$/
    : /^[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/;
  const other = german
    ? /^(?:\d+\.(?:\d{1,2}|\d{4,})|0+\.\d+)$/
    : /^(?:\d+,(?:\d{1,2}|\d{4,})|0+,\d+)$/;
  const plain = thousands.test(text)
    ? text.replaceAll(group, '')
    : other.test(text)
      ? text.replace(group, sign)
      : text;
  const match = /^0*(\d{1,18})(?:([.,])(\d+))?$/.exec(plain);
  if (!match || (match[2] && match[2] !== sign)) return null;
  const fraction = (match[3] ?? '').replace(/0+$/, '');
  if (fraction.length > decimals) return null;
  return fraction ? `${match[1]}.${fraction}` : match[1];
}

/** An owner's decimal text the way a person types it: `87,5` in German. */
export const shownDecimal = (
  value: string | null | undefined,
  german: boolean,
) => {
  const text = (value ?? '').includes('.')
    ? (value ?? '').replace(/\.?0+$/, '')
    : (value ?? '');
  return german ? text.replace('.', ',') : text;
};

/** An owner's EUR amount the way a person types it, with its cents. */
export const shownAmount = (value: string, german: boolean) =>
  german ? value.replace('.', ',') : value;
