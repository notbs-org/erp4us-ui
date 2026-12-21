import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  forwardRef,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';
import { BrnCalendarI18nService } from '@spartan-ng/brain/calendar';
import {
  HlmDatePickerImports,
  provideHlmDatePickerConfig,
} from '@spartan-ng/helm/date-picker';
import { Preferences } from './preferences';

/** `YYYY-MM-DD` for a local calendar day. */
export function isoDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** A calendar day from `YYYY-MM-DD` or `TT.MM.JJJJ`, or null. */
export function parseDay(text: string): Date | null {
  const value = text.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  const german = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value);
  const [year, month, day] = iso
    ? [+iso[1], +iso[2], +iso[3]]
    : german
      ? [+german[3], +german[2], +german[1]]
      : [NaN, NaN, NaN];
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? date
    : null;
}

const germanDay = (date: Date) =>
  `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;

/**
 * A date as the forms keep it (`YYYY-MM-DD`), entered with the spartan Date
 * Picker: type it in (German `TT.MM.JJJJ` or ISO) or pick it in the calendar.
 */
@Component({
  selector: 'nabs-date-field',
  imports: [HlmDatePickerImports],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DateField),
      multi: true,
    },
    provideHlmDatePickerConfig<Date>({
      autoCloseOnSelect: true,
      formatDate: (date) => format(date),
      formatInputDate: (date) => format(date),
      parseDate: parseDay,
    }),
  ],
  host: { class: 'block', '(input)': 'typed($event)' },
  template: `
    <hlm-date-picker
      [date]="date()"
      [minDate]="minDate()"
      [maxDate]="maxDate()"
      [disabled]="disabledState()"
      (dateChange)="choose($event)"
    >
      <hlm-date-picker-input
        [inputId]="inputId()"
        [placeholder]="t()('datePlaceholder')"
        [aria-label]="ariaLabel()"
        [aria-describedby]="ariaDescribedby()"
        [forceInvalid]="invalid()"
        [calendarAriaLabel]="t()('dateOpenCalendar')"
        [clearAriaLabel]="t()('dateClear')"
      />
    </hlm-date-picker>
  `,
})
export class DateField implements ControlValueAccessor {
  protected readonly t = inject(Preferences).t;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private static next = 0;
  readonly inputId = input(`nabs-date-${DateField.next++}`);
  readonly min = input<string | null>(null);
  readonly max = input<string | null>(null);
  readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
  readonly ariaDescribedby = input<string | null>(null, {
    alias: 'aria-describedby',
  });
  readonly required = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly invalid = input(false, { transform: booleanAttribute });

  private readonly value = signal('');
  private readonly disabledByForm = signal(false);
  protected readonly disabledState = computed(
    () => this.disabled() || this.disabledByForm(),
  );
  protected readonly date = computed(() => parseDay(this.value()) ?? undefined);
  protected readonly minDate = computed(() => day(this.min()));
  protected readonly maxDate = computed(() => day(this.max()));
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  constructor() {
    const preferences = inject(Preferences);
    const calendar = inject(BrnCalendarI18nService);
    effect(() => {
      const locale = preferences.locale() === 'de' ? 'de-DE' : 'en-GB';
      const t = preferences.t();
      untracked(() =>
        calendar.use({
          firstDayOfWeek: () => 1,
          formatWeekdayName: (index) =>
            new Date(2024, 0, 7 + index).toLocaleDateString(locale, {
              weekday: 'short',
            }),
          labelWeekday: (index) =>
            new Date(2024, 0, 7 + index).toLocaleDateString(locale, {
              weekday: 'long',
            }),
          formatHeader: (month, year) =>
            new Date(year, month).toLocaleDateString(locale, {
              month: 'long',
              year: 'numeric',
            }),
          labelPrevious: () => t('datePreviousMonth'),
          labelNext: () => t('dateNextMonth'),
        }),
      );
      format = preferences.locale() === 'de' ? germanDay : isoDay;
    });
    // Forms find required fields by the native attribute of the text input.
    afterRenderEffect(() => {
      const required = this.required();
      const field = this.host.nativeElement.querySelector('input');
      if (field) field.required = required;
    });
  }

  // A completely typed day counts at once, not only on blur or Enter.
  protected typed(event: Event) {
    const text = (event.target as HTMLInputElement).value.trim();
    if (!/^(\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.\d{4})$/.test(text)) return;
    const date = parseDay(text);
    if (!date) return;
    // Like a native date input, typing reports even an unchanged day.
    this.value.set(isoDay(date));
    this.onChange(isoDay(date));
  }

  protected choose(date: Date | null) {
    const value = date ? isoDay(date) : '';
    if (value === this.value()) return;
    this.value.set(value);
    this.onChange(value);
    this.onTouched();
  }

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }
  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(disabled: boolean): void {
    this.disabledByForm.set(disabled);
  }
}

let format: (date: Date) => string = isoDay;

function day(value: string | null) {
  return value ? (parseDay(value) ?? undefined) : undefined;
}
