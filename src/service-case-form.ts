import {
  Component,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { numbersIn } from './delivered-unit-api';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import { DateField } from './date-field';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { RequiredFields } from './required-fields';
import {
  changeServiceCase,
  openServiceCase,
  serviceCaseKinds,
  type ServiceCase,
  type ServiceCaseKind,
} from './service-case-api';
import { Feedback } from './ui';

type CaseUnit = { id: string; label: string; serial: string };
type CaseStart = {
  problem: string;
  contact: string;
  mailId: string;
  text: string;
};

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Serial numbers of one kind look alike: `PS-2026-0002` and `PS-2026-0003`. */
const shape = (number: string) => number.toLowerCase().replace(/\d/g, '0');

/** Opens a service case for a delivered unit, or changes one that is not
 * done. Only what is wrong is required; the rest can follow. */
@Component({
  selector: 'nabs-service-case-form',
  imports: [
    ActionIcon,
    DateField,
    Feedback,
    HlmButton,
    HlmDialogImports,
    HlmInput,
    HlmLabel,
    HlmNativeSelectImports,
    HlmTextarea,
    ReactiveFormsModule,
    RequiredFields,
  ],
  template: `
    <hlm-dialog>
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg"
        [closeLabel]="t()('shellClose')"
      >
        <hlm-dialog-header>
          <h2 hlmDialogTitle>
            {{ item()?.number ?? t()('serviceCaseNew') }}
          </h2>
          <p hlmDialogDescription>{{ unit()?.label }}</p>
        </hlm-dialog-header>
        <form
          id="service-case-form"
          class="grid gap-3"
          (submit)="$event.preventDefault(); submit()"
        >
          @if (mail(); as from) {
            @if (!from.named || from.others.length) {
              <nabs-feedback
                tone="neutral"
                [message]="
                  t()(
                    from.named ? 'serviceCaseMoreUnits' : 'serviceCaseOtherUnit'
                  )
                    .replace('{serials}', from.others.join(', '))
                    .replace('{serial}', unit()?.serial ?? '')
                "
              />
            }
            @if (from.text) {
              <div
                class="max-h-36 overflow-y-auto rounded-md border p-3 text-sm whitespace-pre-wrap [overflow-wrap:anywhere]"
                role="region"
                tabindex="0"
                [attr.aria-label]="t()('serviceCaseMailText')"
                [textContent]="from.text.trim()"
              ></div>
            }
          }
          @if (!item()) {
            <div class="grid gap-1.5">
              <label hlmLabel for="service-case-kind">{{
                t()('serviceCaseKind')
              }}</label>
              <hlm-native-select
                selectId="service-case-kind"
                class="min-w-0 max-w-full"
                [formControl]="kind"
              >
                @for (known of kinds; track known) {
                  <option hlmNativeSelectOption [value]="known">
                    {{ t()(caseKindLabel(known)) }}
                  </option>
                }
              </hlm-native-select>
            </div>
          }
          <div class="grid gap-1.5">
            <label hlmLabel for="service-case-problem">{{
              t()(
                kindValue() === 'commissioning'
                  ? 'serviceCaseTask'
                  : 'serviceCaseProblem'
              )
            }}</label>
            <textarea
              hlmTextarea
              id="service-case-problem"
              class="min-h-16"
              maxlength="500"
              required
              [formControl]="problem"
            ></textarea>
          </div>
          <div class="grid gap-1.5">
            <label hlmLabel for="service-case-contact">{{
              t()('serviceCaseContact')
            }}</label>
            <input
              hlmInput
              id="service-case-contact"
              autocomplete="off"
              maxlength="120"
              [formControl]="contact"
            />
          </div>
          <div class="grid gap-1.5">
            <label hlmLabel for="service-case-assignee">{{
              t()('serviceCaseAssignee')
            }}</label>
            <div class="flex flex-wrap gap-2">
              <input
                hlmInput
                id="service-case-assignee"
                class="min-w-0 flex-1"
                autocomplete="off"
                maxlength="120"
                [formControl]="assignee"
              />
              @if (me(); as name) {
                <button
                  hlmBtn
                  type="button"
                  variant="outline"
                  (click)="assignee.setValue(name)"
                >
                  <nabs-action-icon action="choose" />
                  {{ t()('serviceCaseMe') }}
                </button>
              }
            </div>
          </div>
          <div class="grid gap-3 sm:grid-cols-2">
            <div class="grid gap-1.5">
              <label hlmLabel for="service-case-due">{{
                t()('serviceCaseDue')
              }}</label>
              <nabs-date-field inputId="service-case-due" [formControl]="due" />
            </div>
            @if (item()) {
              <div class="grid gap-1.5">
                <label hlmLabel for="service-case-state">{{
                  t()('serviceCaseState')
                }}</label>
                <hlm-native-select
                  selectId="service-case-state"
                  class="min-w-0 max-w-full"
                  [formControl]="state"
                >
                  <option hlmNativeSelectOption value="open">
                    {{ t()('serviceCaseOpen') }}
                  </option>
                  <option hlmNativeSelectOption value="in_work">
                    {{ t()('serviceCaseInWork') }}
                  </option>
                </hlm-native-select>
              </div>
            }
          </div>
          <nabs-feedback
            tone="error"
            [message]="notice() ? t()(notice()!) : ''"
          />
        </form>
        <hlm-dialog-footer>
          <button
            hlmBtn
            type="button"
            variant="outline"
            [disabled]="busy()"
            (click)="ctx.close()"
          >
            <nabs-action-icon action="cancel" />
            {{ t()('cancel') }}
          </button>
          <button
            hlmBtn
            type="submit"
            form="service-case-form"
            [disabled]="busy()"
          >
            <nabs-action-icon [action]="item() ? 'save' : 'create'" />
            {{ t()(item() ? 'serviceCaseSave' : 'serviceCaseCreate') }}
          </button>
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class ServiceCaseForm {
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  private readonly dialog = viewChild.required(HlmDialog);
  readonly saved = output<ServiceCase>();
  /** Someone else changed the case, or it is done: read it again. */
  readonly stale = output<void>();
  protected readonly unit = signal<CaseUnit | null>(null);
  protected readonly item = signal<ServiceCase | null>(null);
  protected readonly me = computed(() => this.api.displayName());
  protected readonly busy = signal(false);
  protected readonly notice = signal<Message | null>(null);
  protected readonly kinds = serviceCaseKinds;
  protected readonly caseKindLabel = caseKindLabel;
  protected readonly kind = new FormControl<ServiceCaseKind>('fault', {
    nonNullable: true,
  });
  protected readonly kindValue = toSignal(this.kind.valueChanges, {
    initialValue: this.kind.value,
  });
  protected readonly problem = new FormControl('', { nonNullable: true });
  protected readonly contact = new FormControl('', { nonNullable: true });
  protected readonly assignee = new FormControl('', { nonNullable: true });
  protected readonly due = new FormControl('', { nonNullable: true });
  protected readonly state = new FormControl<'open' | 'in_work'>('open', {
    nonNullable: true,
  });
  private newId = crypto.randomUUID();

  /** The mail the case comes from, and whether it names this product. */
  protected readonly mail = signal<
    (CaseStart & { named: boolean; others: string[] }) | null
  >(null);

  open(
    unit: CaseUnit,
    item: ServiceCase | null = null,
    start: CaseStart | null = null,
  ) {
    const numbers = start ? numbersIn(`${start.problem}\n${start.text}`) : [];
    this.mail.set(
      start && {
        ...start,
        named: numbers.some((number) => same(number, unit.serial)),
        others: numbers.filter(
          (number) =>
            !same(number, unit.serial) && shape(number) === shape(unit.serial),
        ),
      },
    );
    this.unit.set(unit);
    this.item.set(item);
    this.notice.set(null);
    this.newId = crypto.randomUUID();
    this.kind.setValue(item?.kind ?? 'fault');
    this.problem.setValue(item?.problem ?? start?.problem ?? '');
    this.contact.setValue(item?.contact ?? start?.contact ?? '');
    this.assignee.setValue(item?.assignee ?? '');
    this.due.setValue(item?.dueOn ?? '');
    this.state.setValue(item?.state === 'in_work' ? 'in_work' : 'open');
    this.dialog().open();
  }

  protected async submit() {
    const unit = this.unit();
    if (this.busy() || !unit || this.due.invalid) return;
    const facts = {
      problem: this.problem.value.trim(),
      contact: this.contact.value.trim() || null,
      assignee: this.assignee.value.trim() || null,
      dueOn: this.due.value || null,
    };
    if (!facts.problem) return this.notice.set('serviceCaseNeedProblem');
    this.notice.set(null);
    this.busy.set(true);
    const item = this.item();
    const call = {
      headers: this.api.requestHeaders(),
      signal: AbortSignal.timeout(15_000),
    };
    const result = item
      ? await changeServiceCase(item, this.state.value, facts, call)
      : await openServiceCase(
          this.newId,
          unit.id,
          this.kind.value,
          facts,
          this.mail()?.mailId ?? null,
          call,
        );
    this.busy.set(false);
    if (result.kind === 'ok') {
      this.saved.emit(result.value);
      this.dialog().close();
      return;
    }
    if (result.kind === 'conflict') this.stale.emit();
    this.notice.set(serviceCaseFailure(result.kind));
  }
}

export const caseKindLabel = (kind: ServiceCaseKind): Message =>
  kind === 'commissioning' ? 'unitKindCommissioning' : 'serviceCaseFault';

export function serviceCaseFailure(
  kind: 'denied' | 'missing' | 'conflict' | 'invalid' | 'unknown',
): Message {
  return (
    {
      denied: 'unitServiceDenied',
      missing: 'unitNotFound',
      conflict: 'serviceCaseStale',
      invalid: 'serviceCaseInvalid',
      unknown: 'serviceCaseUnknown',
    } as const
  )[kind];
}
