import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmInput } from '@spartan-ng/helm/input';
import { Component, inject, input } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import {
  nominalFromInput,
  type Assignment,
  type Constraint,
  type Nominal,
  type ResolvedClass,
} from './article-classification-api';
import { localDecimal } from './article-classification-messages';
import { Preferences } from './preferences';
import { UnitPipe } from './unit-pipe';

type Slot = ResolvedClass['slots'][number];
type MultiSelectConstraint = Extract<Constraint, { type: 'multi_select' }>;
export type Field = { slot: Slot; name: string } & (
  | {
      kind: 'scalar';
      constraint: Exclude<Constraint, MultiSelectConstraint>;
      control: FormControl<string>;
      /** Whose number signs the person types. */
      german: boolean;
    }
  | {
      kind: 'multi_select';
      constraint: MultiSelectConstraint;
      control: FormControl<string[] | null>;
    }
);
/** Whether a number lies outside the attribute's allowed range. */
function outside(constraint: Constraint, nominal: Nominal) {
  if (
    (constraint.type !== 'integer' && constraint.type !== 'decimal') ||
    !constraint.range ||
    (nominal.type !== 'integer' && nominal.type !== 'decimal')
  )
    return false;
  const value = Number(nominal.value);
  return (
    value < Number(constraint.range.min) || value > Number(constraint.range.max)
  );
}

/** One form control per attribute of the class, filled from saved values;
 * null when a definition of the class cannot be read. */
export function assignmentFields(
  schema: ResolvedClass,
  saved: Assignment | undefined,
  locale: string,
): Field[] | null {
  const fields: Field[] = [];
  const german = locale.startsWith('de');
  for (const slot of schema.slots) {
    if (slot.definition.kind !== 'ready') {
      return null;
    }
    const { name, constraint } = slot.definition.value;
    const nominal = saved?.values.find(
      ({ attribute_id }) => attribute_id === slot.id,
    )?.nominal;
    if (constraint.type === 'multi_select') {
      const control = new FormControl<string[] | null>(
        nominal?.type === 'multi_select' ? nominal.values : null,
        {
          validators: [
            ({ value }) => {
              if (value === null)
                return slot.required ? { required: true } : null;
              return Array.isArray(value) &&
                value.length <= constraint.max_selections &&
                value.every(
                  (id: unknown) =>
                    typeof id === 'string' &&
                    constraint.allowed_ids.includes(id),
                )
                ? null
                : { nominal: true };
            },
          ],
        },
      );
      fields.push({ kind: 'multi_select', slot, name, constraint, control });
      continue;
    }
    const control = new FormControl(
      !nominal || nominal.type === 'multi_select'
        ? ''
        : nominal.type === 'decimal'
          ? localDecimal(locale, nominal.value)
          : String(nominal.value),
      {
        nonNullable: true,
        validators: [
          ...(slot.required ? [Validators.required] : []),
          ({ value }) => {
            if (typeof value !== 'string') return { nominal: true };
            if (value === '') return null;
            const nominal = nominalFromInput(constraint, value, german);
            if (!nominal) return { nominal: true };
            return outside(constraint, nominal) ? { range: true } : null;
          },
        ],
      },
    );
    fields.push({ kind: 'scalar', slot, name, constraint, control, german });
  }
  return fields;
}

/** The values to save: known ones only. */
export function assignmentValues(fields: readonly Field[]) {
  const values: Assignment['values'] = [];
  for (const field of fields) {
    const nominal: Nominal | null =
      field.kind === 'scalar'
        ? nominalFromInput(field.constraint, field.control.value, field.german)
        : field.control.value === null
          ? null
          : { type: 'multi_select', values: field.control.value };
    if (nominal) values.push({ attribute_id: field.slot.id, nominal });
  }
  return values;
}

/** The attribute fields of a class with units, hints and errors, for the
 * article's overview and the new article page. */
@Component({
  selector: 'nabs-assignment-fields',
  imports: [
    HlmLabel,
    HlmInput,
    UnitPipe,
    HlmCheckbox,
    HlmNativeSelectImports,
    ReactiveFormsModule,
  ],
  template: `
    <div class="fields">
      @for (field of fields(); track field.slot.id) {
        @let id = 'nominal-' + field.slot.id;
        @let invalid =
          field.control.invalid &&
          (field.control.touched || field.control.dirty);
        @if (field.kind === 'multi_select') {
          <fieldset class="field" [attr.aria-describedby]="id + '-hint'">
            <legend [class.required]="field.slot.required">
              {{ field.name }}
            </legend>
            <div>
              <label hlmLabel class="choice leading-normal">
                <hlm-checkbox
                  [inputId]="id"
                  [checked]="field.control.value !== null"
                  [forceInvalid]="invalid"
                  [aria-describedby]="
                    id + '-hint' + (invalid ? ' ' + id + '-error' : '')
                  "
                  (checkedChange)="recordSelection(field.control, $event)"
                />
                {{ t()('assignmentRecordSelection') }}
              </label>
              @if (field.control.value; as choices) {
                @for (choice of field.constraint.allowed_ids; track choice) {
                  <label hlmLabel class="choice leading-normal">
                    <hlm-checkbox
                      [checked]="choices.includes(choice)"
                      (checkedChange)="
                        selectChoice(field.control, choice, $event)
                      "
                    />
                    <bdi>{{ choice }}</bdi>
                  </label>
                }
              }
              <small [id]="id + '-hint'">
                {{ t()('classificationMaxSelections') }}:
                {{ field.constraint.max_selections }}
              </small>
              @if (invalid) {
                <small class="error" [id]="id + '-error'">{{
                  t()(
                    field.control.value === null
                      ? 'assignmentSelectionRequired'
                      : 'assignmentSelectionLimit'
                  )
                }}</small>
              }
            </div>
          </fieldset>
        } @else {
          @let constraint = field.constraint;
          <div class="field">
            <label
              hlmLabel
              class="mt-3 mb-1 first:mt-0"
              [for]="id"
              [class.required]="field.slot.required"
            >
              {{ field.name }}
            </label>
            <div>
              <div class="control">
                @if (
                  constraint.type === 'enum' || constraint.type === 'boolean'
                ) {
                  <hlm-native-select
                    [selectId]="id"
                    [formControl]="field.control"
                    [aria-required]="field.slot.required || null"
                    [aria-invalid]="invalid || null"
                    [aria-describedby]="
                      id + '-hint' + (invalid ? ' ' + id + '-error' : '')
                    "
                  >
                    <option hlmNativeSelectOption value="">
                      {{ t()('assignmentUnknownValue') }}
                    </option>
                    @if (constraint.type === 'boolean') {
                      <option hlmNativeSelectOption value="true">
                        {{ t()('classificationTrue') }}
                      </option>
                      <option hlmNativeSelectOption value="false">
                        {{ t()('classificationFalse') }}
                      </option>
                    } @else {
                      @for (choice of constraint.choices; track choice) {
                        <option hlmNativeSelectOption [value]="choice">
                          {{ choice }}
                        </option>
                      }
                    }
                  </hlm-native-select>
                } @else {
                  <input
                    hlmInput
                    type="text"
                    [id]="id"
                    [formControl]="field.control"
                    [attr.aria-required]="field.slot.required || null"
                    [attr.inputmode]="
                      constraint.type === 'decimal'
                        ? 'decimal'
                        : constraint.type === 'integer'
                          ? 'numeric'
                          : null
                    "
                    [attr.aria-invalid]="invalid || null"
                    [aria-describedby]="
                      (constraint.type === 'decimal' ? id + '-unit ' : '') +
                      id +
                      '-hint' +
                      (invalid ? ' ' + id + '-error' : '')
                    "
                  />
                }
                @if (constraint.type === 'decimal') {
                  <span class="unit" [id]="id + '-unit'">{{
                    constraint.unit | nabsUnit
                  }}</span>
                }
              </div>
              <small [id]="id + '-hint'">
                @switch (constraint.type) {
                  @case ('decimal') {
                    {{ t()('classificationDecimal') }}
                  }
                  @case ('integer') {
                    {{ t()('classificationInteger') }}
                  }
                  @case ('enum') {
                    {{ t()('attributesChoices') }}:
                    {{ constraint.choices.join(', ') }}
                  }
                  @case ('boolean') {
                    {{ t()('classificationBoolean') }}
                  }
                  @case ('text') {
                    {{ t()('classificationText') }}
                  }
                }
                @if (
                  constraint.type === 'integer' || constraint.type === 'decimal'
                ) {
                  @if (constraint.range; as range) {
                    · {{ t()('classificationRange') }} {{ bound(range.min) }} –
                    {{ bound(range.max) }}
                  }
                }
              </small>
              @if (invalid) {
                <small class="error" [id]="id + '-error'">{{
                  t()(
                    field.control.hasError('required')
                      ? 'attributesRequired'
                      : field.control.hasError('range')
                        ? 'assignmentOutsideBounds'
                        : 'assignmentInvalid'
                  )
                }}</small>
              }
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .fields {
      display: grid;
      gap: var(--space-3);
      margin-block-end: var(--space-3);
    }
    .field {
      display: grid;
      grid-template-columns: minmax(8rem, 14rem) minmax(0, 1fr);
      gap: var(--space-1) var(--space-3);
      align-items: start;
      min-inline-size: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }
    .field > label,
    .field > legend {
      padding-block-start: 0.4rem;
      font-weight: 500;
    }
    fieldset.field > legend {
      float: left;
    }
    .field small {
      display: block;
    }
    .field .error {
      color: var(--error);
    }
    /* The mark is decoration; aria-required tells assistive technology. */
    .required::after {
      content: ' *' / '';
      color: var(--error);
    }
    .control {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      max-inline-size: 24rem;
    }
    .control > :is(input, select) {
      flex: 1 1 auto;
      min-inline-size: 0;
    }
    .unit {
      flex: none;
      font-weight: 500;
    }
    .choice {
      display: block;
    }
    @media (max-width: 640px) {
      .field {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
})
export class AssignmentFields {
  readonly fields = input.required<readonly Field[]>();
  protected readonly t = inject(Preferences).t;
  private readonly locale = inject(Preferences).locale;

  /** A bound of a decimal range as it is typed: "0,5" in German. */
  protected bound(value: string | number) {
    return localDecimal(this.locale(), String(value));
  }

  protected recordSelection(
    control: FormControl<string[] | null>,
    known: boolean,
  ) {
    control.setValue(known ? [] : null);
    control.markAsTouched();
  }

  protected selectChoice(
    control: FormControl<string[] | null>,
    choice: string,
    checked: boolean,
  ) {
    const values = control.value;
    if (values === null) return;
    control.setValue(
      checked
        ? [...values.filter((id) => id !== choice), choice].sort()
        : values.filter((id) => id !== choice),
    );
    control.markAsTouched();
  }
}
