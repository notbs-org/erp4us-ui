import type {
  ClassificationFilter,
  Nominal,
} from './article-classification-api';
import { unitName } from './values';

/** Exact decimal text with the reader's decimal mark and no grouping, as it
 * is shown and typed: "7,1" in German. */
export function localDecimal(locale: string, value: string): string {
  const mark = new Intl.NumberFormat(locale).format(1.5).charAt(1);
  return value.replace('.', mark);
}

export function nominalLabel(
  nominal: Nominal,
  translate: (
    key: 'classificationTrue' | 'classificationFalse' | 'assignmentKnownNone',
  ) => string,
  locale: string,
): string {
  if (nominal.type === 'boolean')
    return translate(
      nominal.value ? 'classificationTrue' : 'classificationFalse',
    );
  // "7,1 kg" in German: number and unit in the reader's language.
  if (nominal.type === 'decimal')
    return `${localDecimal(locale, nominal.value)} ${unitName(locale, nominal.unit)}`;
  if (nominal.type === 'multi_select')
    return nominal.values.length
      ? nominal.values.join(', ')
      : translate('assignmentKnownNone');
  return String(nominal.value);
}

/** An interval as text; one bound is enough, the other side stays open. */
export function intervalLabel(
  filter: Extract<
    ClassificationFilter,
    { type: 'integer_interval' | 'decimal_interval' }
  >,
  locale: string,
): string {
  const amount = (value?: string | number) =>
    localDecimal(locale, String(value));
  const unit =
    filter.type === 'decimal_interval'
      ? ` ${unitName(locale, filter.unit)}`
      : '';
  if (filter.min === undefined) return `≤ ${amount(filter.max)}${unit}`;
  if (filter.max === undefined) return `≥ ${amount(filter.min)}${unit}`;
  if (filter.min === filter.max) return `${amount(filter.min)}${unit}`;
  return `${amount(filter.min)} – ${amount(filter.max)}${unit}`;
}
