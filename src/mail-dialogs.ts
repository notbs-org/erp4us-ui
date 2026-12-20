import {
  Component,
  computed,
  DestroyRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RequiredFields } from './required-fields';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { LucideTriangleAlert } from '@lucide/angular';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmSpinner } from '@spartan-ng/helm/spinner';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { ActionIcon } from './action-icon';
import { ArticleApi, salesOrderRead } from './article-api';
import {
  assignMail,
  deleteMail,
  markMailDone,
  readWorkMail,
  replyToMail,
  type WorkMail,
} from './mail-work-api';
import { mailRecordLabel, senderAddress } from './mail-work-links';
import type { Message } from './messages';
import { partnerRead, readPartner, searchPartners } from './partner-api';
import { Preferences } from './preferences';
import { readPurchaseDirectory } from './purchase-directory-api';
import { readRecordHits, recordNumberQuery } from './record-number-search';
import { quotationGrants } from './sales-quotation-api';
import { Feedback } from './ui';

const subjectPattern = /^\S(?:[^\x00-\x1f\x7f]*\S)?$/;
const addressPattern = /^[^@\s<>,;]+@[^@\s<>,;]+\.[^@\s<>,;]+$/;

type Notice = {
  key: Message;
  tone: 'neutral' | 'error' | 'success';
  values?: Record<string, string>;
};
function noticeText(t: (key: Message) => string, notice: Notice | null) {
  if (!notice) return '';
  let text = t(notice.key);
  for (const [key, value] of Object.entries(notice.values ?? {}))
    text = text.replace(`{${key}}`, value);
  return text;
}

/** The partner a record belongs to, for the recipient check of a reply. */
export type MailPartner = { name: string; contact: string | null };

// Reply to a received mail in its thread (documents-v1 1.9 `reply_to`):
// to the sender by default, with a warning when that is not the partner's
// stored contact. Nothing leaves before the person selects Send reply.
@Component({
  selector: 'nabs-mail-reply-dialog',
  imports: [
    RequiredFields,
    ActionIcon,
    Feedback,
    HlmAlertImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmInputImports,
    HlmLabelImports,
    HlmTextarea,
    LucideTriangleAlert,
    ReactiveFormsModule,
  ],
  template: `
    <hlm-dialog #dialog (closed)="notice.set(null)">
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl"
        [closeLabel]="t()('shellClose')"
      >
        <hlm-dialog-header>
          <h2 hlmDialogTitle>
            {{ t()('mwReplyTitle').replace('{from}', original()?.from ?? '') }}
          </h2>
          <p hlmDialogDescription>{{ t()('mwReplyHelp') }}</p>
        </hlm-dialog-header>
        <form
          id="mail-reply-form"
          class="grid gap-3"
          (submit)="$event.preventDefault(); send()"
        >
          <div class="grid gap-1.5">
            <label hlmLabel for="mail-reply-to">{{ t()('mwReplyTo') }}</label>
            <input
              hlmInput
              id="mail-reply-to"
              type="email"
              autocomplete="off"
              maxlength="320"
              [formControl]="to"
            />
          </div>
          @if (foreign(); as warning) {
            <div hlmAlert variant="destructive" role="note">
              <svg lucideTriangleAlert aria-hidden="true"></svg>
              <p hlmAlertDescription>
                {{
                  t()('mwReplyNotContact')
                    .replace('{partner}', warning.name)
                    .replace('{contact}', warning.contact)
                }}
              </p>
            </div>
          }
          <div class="grid gap-1.5">
            <label hlmLabel for="mail-reply-subject">{{
              t()('mwReplySubject')
            }}</label>
            <input
              hlmInput
              id="mail-reply-subject"
              maxlength="200"
              [formControl]="subject"
            />
          </div>
          <div class="grid gap-1.5">
            <label hlmLabel for="mail-reply-text">{{
              t()('mwReplyText')
            }}</label>
            <textarea
              hlmTextarea
              id="mail-reply-text"
              class="min-h-40"
              maxlength="20000"
              [formControl]="text"
            ></textarea>
          </div>
          <nabs-feedback
            [tone]="notice()?.tone === 'error' ? 'error' : 'neutral'"
            [message]="noticeText(t(), notice())"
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
            form="mail-reply-form"
            [disabled]="busy()"
          >
            <nabs-action-icon action="send" />
            {{ t()('mwReplySend') }}
          </button>
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class MailReplyDialog {
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly noticeText = noticeText;
  private readonly dialog = viewChild<HlmDialog>('dialog');
  readonly sent = output<WorkMail>();
  protected readonly original = signal<WorkMail | null>(null);
  private readonly partner = signal<MailPartner | null>(null);
  protected readonly to = new FormControl('', { nonNullable: true });
  protected readonly subject = new FormControl('', { nonNullable: true });
  protected readonly text = new FormControl('', { nonNullable: true });
  private readonly recipient = signal('');
  protected readonly busy = signal(false);
  protected readonly notice = signal<Notice | null>(null);
  private retry: { key: string; id: string } | null = null;
  private lifetime = new AbortController();
  protected readonly foreign = computed(() => {
    const partner = this.partner();
    const to = this.recipient().trim().toLowerCase();
    return partner?.contact && to && to !== partner.contact.toLowerCase()
      ? { name: partner.name, contact: partner.contact }
      : null;
  });

  constructor() {
    this.to.valueChanges.subscribe((value) => this.recipient.set(value));
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  open(mail: WorkMail, partner: MailPartner | null) {
    this.original.set(mail);
    this.partner.set(partner);
    this.to.setValue(senderAddress(mail.from));
    const subject = mail.subject.trim();
    this.subject.setValue(
      /^(re|aw):/i.test(subject) ? subject : `Re: ${subject}`,
    );
    this.text.setValue('');
    this.notice.set(null);
    this.retry = null;
    this.dialog()?.open();
  }

  protected async send() {
    const original = this.original();
    const to = this.to.value.trim();
    const subject = this.subject.value.trim();
    const text = this.text.value;
    if (!original || this.busy()) return;
    if (
      !addressPattern.test(to) ||
      !subjectPattern.test(subject) ||
      !text.trim()
    ) {
      this.notice.set({ key: 'mwReplyInvalid', tone: 'error' });
      return;
    }
    const key = JSON.stringify([original.id, to, subject, text]);
    if (this.retry?.key !== key) this.retry = { key, id: crypto.randomUUID() };
    this.lifetime.abort();
    this.lifetime = new AbortController();
    const signal = this.lifetime.signal;
    this.busy.set(true);
    this.notice.set({ key: 'busy', tone: 'neutral' });
    const result = await replyToMail(
      this.retry.id,
      { replyTo: original.id, to, subject, text },
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.busy.set(false);
    if (result.kind === 'unknown') {
      this.notice.set({ key: 'mwReplyUnknown', tone: 'error' });
      return;
    }
    if (result.kind !== 'ok') {
      this.retry = null;
      this.notice.set({
        key:
          result.kind === 'denied'
            ? 'mwDenied'
            : result.kind === 'conflict'
              ? 'mwReplyNoMailbox'
              : 'mwReplyRefused',
        tone: 'error',
      });
      return;
    }
    if (result.value.state === 'failed') {
      this.notice.set({
        key: 'mwReplyFailed',
        tone: 'error',
        values: { error: result.value.error ?? '' },
      });
      this.sent.emit(result.value);
      return;
    }
    this.retry = null;
    this.sent.emit(result.value);
    this.dialog()?.close();
  }
}

// Delete moves the mail to the mailbox's trash folder; a mail a record was
// created from can only be marked done, which the dialog then offers.
@Component({
  selector: 'nabs-mail-delete-dialog',
  imports: [
    ActionIcon,
    Feedback,
    HlmAlertImports,
    HlmButtonImports,
    HlmDialogImports,
    LucideTriangleAlert,
  ],
  template: `
    <hlm-dialog #dialog (closed)="notice.set(null)">
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="sm:max-w-md"
        [closeLabel]="t()('shellClose')"
      >
        <hlm-dialog-header>
          <h2 hlmDialogTitle>{{ t()('mwDeleteTitle') }}</h2>
          <p hlmDialogDescription>{{ t()('mwDeleteHelp') }}</p>
        </hlm-dialog-header>
        @if (mail(); as current) {
          <p class="m-0 text-sm">
            <bdi class="font-medium">{{ current.subject }}</bdi>
            <span class="block text-muted-foreground"
              ><bdi>{{ current.from }}</bdi></span
            >
          </p>
        }
        @if (blocked()) {
          <div hlmAlert role="note">
            <svg lucideTriangleAlert aria-hidden="true"></svg>
            <p hlmAlertDescription>{{ t()('mwDeleteBlocked') }}</p>
          </div>
        }
        <nabs-feedback
          [tone]="notice()?.tone === 'error' ? 'error' : 'neutral'"
          [message]="noticeText(t(), notice())"
        />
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
          @if (blocked()) {
            <button hlmBtn type="button" [disabled]="busy()" (click)="done()">
              <nabs-action-icon action="check" />
              {{ t()('mwDone') }}
            </button>
          } @else {
            <button
              hlmBtn
              type="button"
              variant="destructive"
              [disabled]="busy()"
              (click)="remove()"
            >
              <nabs-action-icon action="delete" />
              {{ t()('mwDeleteConfirm') }}
            </button>
          }
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class MailDeleteDialog {
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly noticeText = noticeText;
  private readonly dialog = viewChild<HlmDialog>('dialog');
  /** The mail left the work list: deleted, or marked done instead. */
  readonly changed = output<{ mail: WorkMail; deleted: boolean }>();
  protected readonly mail = signal<WorkMail | null>(null);
  protected readonly blocked = signal(false);
  protected readonly busy = signal(false);
  protected readonly notice = signal<Notice | null>(null);
  private lifetime = new AbortController();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.lifetime.abort());
  }

  open(mail: WorkMail) {
    this.mail.set(mail);
    this.blocked.set(mail.handoffs.some((entry) => entry.supplierInvoiceId));
    this.notice.set(null);
    this.dialog()?.open();
  }

  private begin() {
    this.lifetime.abort();
    this.lifetime = new AbortController();
    this.busy.set(true);
    this.notice.set({ key: 'busy', tone: 'neutral' });
    return this.lifetime.signal;
  }

  protected async remove() {
    const mail = this.mail();
    if (!mail || this.busy()) return;
    const signal = this.begin();
    const result = await deleteMail(mail.id, this.api.requestHeaders(), signal);
    if (signal.aborted) return;
    this.busy.set(false);
    if (result.kind === 'ok') {
      this.changed.emit({ mail: result.value, deleted: true });
      this.dialog()?.close();
    } else if (result.kind === 'conflict') {
      this.blocked.set(true);
      this.notice.set(null);
    } else
      this.notice.set({
        key: result.kind === 'denied' ? 'mwDenied' : 'mwActionFailed',
        tone: 'error',
      });
  }

  protected async done() {
    const mail = this.mail();
    if (!mail || this.busy()) return;
    const signal = this.begin();
    const result = await markMailDone(
      mail.id,
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.busy.set(false);
    if (result.kind === 'ok') {
      this.changed.emit({ mail: result.value, deleted: false });
      this.dialog()?.close();
    } else
      this.notice.set({
        key: result.kind === 'denied' ? 'mwDenied' : 'mwActionFailed',
        tone: 'error',
      });
  }
}

type Choice = {
  key: string;
  label: string;
  detail: string;
  references?: { kind: string; id: string; number?: string }[];
  /** The partner the mail would belong to, if any. */
  partner?: { id: string; name: string };
};
type Suggestion = { choice: Choice; reason: Message };
type Field = 'number' | 'partner';
type Search = { timer?: number; request?: AbortController };

/** Typing starts a search after this pause; only the latest answer counts. */
const typingDelay = 250;
const minimumText = 2;

function stopSearch(search: Search) {
  window.clearTimeout(search.timer);
  search.request?.abort();
}

// Assign a mail by hand: a record by its number (SQ-, SO-, PO-) or the
// partner who sent it. Results come while typing; only the latest answer is
// shown, and a changed text drops the earlier hits and the choice. Linking
// only this mail and tying the sender for later mail are separate actions.
@Component({
  selector: 'nabs-mail-assign-dialog',
  imports: [
    ActionIcon,
    Feedback,
    HlmButtonImports,
    HlmComboboxImports,
    HlmDialogImports,
    HlmItemImports,
    HlmLabelImports,
    HlmSpinner,
  ],
  template: `
    <hlm-dialog #dialog (closed)="reset()">
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl"
        [closeLabel]="t()('shellClose')"
      >
        <hlm-dialog-header>
          <h2 hlmDialogTitle>{{ t()('mwAssignTitle') }}</h2>
          <p hlmDialogDescription>{{ t()('mwAssignHelp') }}</p>
        </hlm-dialog-header>
        @if (mail(); as current) {
          <section
            class="grid gap-1 text-sm"
            [attr.aria-label]="t()('mwAssignMessage')"
          >
            <p class="m-0">
              <bdi class="font-medium">{{ current.subject }}</bdi>
              <span class="block text-muted-foreground"
                ><bdi>{{ current.from }}</bdi></span
              >
            </p>
            @if (current.text) {
              <!-- The text with its signature, to compare name and address. -->
              <pre
                class="m-0 max-h-48 overflow-y-auto rounded-md border bg-muted/40 p-3 font-sans text-sm whitespace-pre-wrap [overflow-wrap:anywhere]"
                tabindex="0"
              ><bdi>{{ current.text }}</bdi></pre>
            }
          </section>
        }
        @for (hint of suggestions(); track hint.choice.key) {
          <div hlmItem variant="outline" size="sm">
            <div hlmItemContent>
              <span hlmItemTitle
                >{{ t()('mwAssignSuggested') }}:
                <bdi>{{ hint.choice.label }}</bdi></span
              >
              <span class="text-sm text-muted-foreground">{{
                t()(hint.reason)
              }}</span>
            </div>
            <div hlmItemActions>
              <button
                hlmBtn
                size="sm"
                variant="outline"
                type="button"
                [disabled]="busy()"
                (click)="pick('suggestion', hint.choice)"
              >
                <nabs-action-icon action="choose" />
                {{ t()('mwAssignTake') }}
              </button>
            </div>
          </div>
        }
        <div class="grid gap-1.5">
          <label hlmLabel for="mail-assign-number">{{
            t()('mwAssignNumber')
          }}</label>
          <hlm-combobox
            [value]="valueOf('number')"
            (valueChange)="pick('number', $event)"
            (searchChange)="type('number', $event)"
            [filter]="serverFiltered"
            [itemToString]="label"
            [isItemEqualToValue]="same"
            [disabled]="busy()"
          >
            <hlm-combobox-input
              class="font-mono"
              inputId="mail-assign-number"
              [placeholder]="t()('mwAssignNumberHint')"
              [triggerAriaLabel]="t()('mwAssignShowHits')"
            />
            <hlm-combobox-content *hlmComboboxPortal>
              @if (statusOf('number'); as status) {
                <hlm-combobox-status>{{ status }}</hlm-combobox-status>
              }
              <div hlmComboboxList>
                @for (choice of numbers(); track choice.key) {
                  <hlm-combobox-item [value]="choice"
                    ><bdi>{{ choice.label }}</bdi> ·
                    <bdi class="text-muted-foreground">{{
                      choice.detail
                    }}</bdi></hlm-combobox-item
                  >
                }
              </div>
            </hlm-combobox-content>
          </hlm-combobox>
        </div>
        <div class="grid gap-1.5">
          <label hlmLabel for="mail-assign-partner">{{
            t()('mwAssignPartner')
          }}</label>
          <hlm-combobox
            [value]="valueOf('partner')"
            (valueChange)="pick('partner', $event)"
            (searchChange)="type('partner', $event)"
            [filter]="serverFiltered"
            [itemToString]="label"
            [isItemEqualToValue]="same"
            [disabled]="busy() || !canReadPartners()"
          >
            <hlm-combobox-input
              inputId="mail-assign-partner"
              [placeholder]="t()('mwAssignPartnerHint')"
              [triggerAriaLabel]="t()('mwAssignShowHits')"
            />
            <hlm-combobox-content *hlmComboboxPortal>
              @if (statusOf('partner'); as status) {
                <hlm-combobox-status>{{ status }}</hlm-combobox-status>
              }
              <div hlmComboboxList>
                @for (choice of partners(); track choice.key) {
                  <hlm-combobox-item [value]="choice"
                    ><bdi>{{ choice.label }}</bdi> ·
                    <bdi class="font-mono text-muted-foreground">{{
                      choice.detail
                    }}</bdi></hlm-combobox-item
                  >
                }
              </div>
            </hlm-combobox-content>
          </hlm-combobox>
        </div>
        @if (searching()) {
          <hlm-spinner class="size-4" />
        }
        @if (selected(); as choice) {
          <div
            class="grid gap-2 rounded-md border p-3"
            role="group"
            [attr.aria-label]="t()('mwAssignChosen')"
          >
            <p class="m-0 text-sm">
              {{ t()('mwAssignChosen') }}:
              <bdi class="font-medium">{{ choice.label }}</bdi>
              <span class="text-muted-foreground">
                · <bdi>{{ choice.detail }}</bdi></span
              >
            </p>
            <div class="flex flex-wrap gap-2">
              <button
                hlmBtn
                type="button"
                [disabled]="busy()"
                (click)="assign(choice, false)"
              >
                <nabs-action-icon action="link" />
                {{ t()('mwAssignOnlyThis') }}
              </button>
              @if (choice.partner; as partner) {
                <button
                  hlmBtn
                  type="button"
                  variant="outline"
                  [disabled]="busy()"
                  (click)="assign(choice, true)"
                >
                  <nabs-action-icon action="link" />
                  {{
                    t()('mwAssignRememberSender').replace(
                      '{partner}',
                      partner.name
                    )
                  }}
                </button>
              }
            </div>
          </div>
        }
        <nabs-feedback
          [tone]="notice()?.tone === 'error' ? 'error' : 'neutral'"
          [message]="noticeText(t(), notice())"
        />
        <hlm-dialog-footer>
          <button
            hlmBtn
            type="button"
            variant="outline"
            [disabled]="busy()"
            (click)="ctx.close()"
          >
            <nabs-action-icon action="cancel" />
            {{ t()('mwAssignLater') }}
          </button>
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class MailAssignDialog {
  private readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly noticeText = noticeText;
  private readonly dialog = viewChild<HlmDialog>('dialog');
  readonly assigned = output<{ mail: WorkMail; label: string }>();
  protected readonly mail = signal<WorkMail | null>(null);
  protected readonly numbers = signal<Choice[]>([]);
  protected readonly partners = signal<Choice[]>([]);
  private readonly typed = signal<Record<Field, string>>({
    number: '',
    partner: '',
  });
  private readonly found = signal<Record<Field, boolean>>({
    number: false,
    partner: false,
  });
  protected readonly suggestions = signal<Suggestion[]>([]);
  protected readonly selected = signal<Choice | null>(null);
  private readonly selectedFrom = signal<Field | 'suggestion' | null>(null);
  protected readonly busy = signal(false);
  protected readonly searching = signal(false);
  protected readonly notice = signal<Notice | null>(null);
  private readonly searches: Record<Field, Search> = {
    number: {},
    partner: {},
  };
  private lifetime = new AbortController();
  protected readonly serverFiltered = () => true;
  protected readonly label = (choice: Choice) => choice.label;
  protected readonly same = (
    item: Choice | null | undefined,
    value: Choice | null | undefined,
  ) => !!item && item.key === value?.key;
  private readonly has = (name: string) =>
    this.api.grant()?.permissions.includes(name) ?? false;
  protected readonly canReadPartners = computed(() => this.has(partnerRead));

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopAll());
  }

  open(mail: WorkMail) {
    this.reset();
    this.mail.set(mail);
    this.dialog()?.open();
    const signal = this.lifetime.signal;
    void this.suggest(mail, signal);
    // Lists leave the text out; the dialog shows it with its signature.
    if (mail.text === null)
      void readWorkMail(mail.id, this.api.requestHeaders(), signal).then(
        (read) => {
          if (!signal.aborted && read.kind === 'ok')
            this.mail.set({ ...mail, text: read.value.text });
        },
      );
  }

  protected reset() {
    this.stopAll();
    this.lifetime = new AbortController();
    this.numbers.set([]);
    this.partners.set([]);
    this.typed.set({ number: '', partner: '' });
    this.found.set({ number: false, partner: false });
    this.suggestions.set([]);
    this.selected.set(null);
    this.selectedFrom.set(null);
    this.notice.set(null);
    this.busy.set(false);
    this.searching.set(false);
  }

  private stopAll() {
    this.lifetime.abort();
    stopSearch(this.searches.number);
    stopSearch(this.searches.partner);
  }

  protected valueOf(field: Field) {
    return this.selectedFrom() === field ? this.selected() : null;
  }

  /** What the list says: searching, nothing found and what was searched. */
  protected statusOf(field: Field) {
    const text = this.typed()[field].trim();
    if (text.length < minimumText) return null;
    const results = field === 'number' ? this.numbers() : this.partners();
    if (!this.found()[field] || results.length) return null;
    if (field === 'number')
      return this.t()('mwAssignNone').replace('{text}', text);
    const none = this.t()('mwAssignPartnerNone').replace('{text}', text);
    const known = this.suggestions().some(
      (hint) => hint.reason === 'mwAssignBySender',
    );
    return known
      ? none
      : `${none} ${this.t()('mwAssignAddressUnknown').replace('{address}', this.mail()?.from ?? '')}`;
  }

  protected pick(
    from: Field | 'suggestion',
    choice: Choice | null | undefined,
  ) {
    if (!choice) {
      if (this.selectedFrom() === from) this.clearChoice();
      return;
    }
    this.selected.set(choice);
    this.selectedFrom.set(from);
    this.notice.set(null);
  }

  private clearChoice() {
    this.selected.set(null);
    this.selectedFrom.set(null);
  }

  /** A changed text drops the earlier hits and the choice made from them. */
  protected type(field: Field, text: string) {
    const chosen = this.selected();
    if (this.selectedFrom() === field && chosen?.label === text) return;
    // Choosing a hit empties the search; the choice stays, named below.
    if (this.selectedFrom() === field && text) this.clearChoice();
    const search = this.searches[field];
    stopSearch(search);
    this.typed.update((typed) => ({ ...typed, [field]: text }));
    this.found.update((found) => ({ ...found, [field]: false }));
    (field === 'number' ? this.numbers : this.partners).set([]);
    this.searching.set(false);
    if (text.trim().length < minimumText) return;
    const request = new AbortController();
    search.request = request;
    search.timer = window.setTimeout(async () => {
      this.searching.set(true);
      const choices =
        field === 'number'
          ? await this.findNumber(text, request.signal)
          : await this.findPartner(text, request.signal);
      if (request.signal.aborted) return;
      this.searching.set(false);
      (field === 'number' ? this.numbers : this.partners).set(
        choices.slice(0, 6),
      );
      this.found.update((found) => ({ ...found, [field]: true }));
    }, typingDelay);
  }

  private async findNumber(text: string, signal: AbortSignal) {
    const query = recordNumberQuery(text);
    if (!query) return [];
    const headers = this.api.requestHeaders();
    const choices: Choice[] = [];
    if (query.kind === 'purchase-order') {
      if (!this.api.canReadPurchaseOrders()) return [];
      const read = await readPurchaseDirectory(
        headers,
        signal,
        query.exact ? { purchase_order_number: query.exact } : {},
        null,
        25,
      );
      if (read.kind === 'ready')
        for (const item of read.items)
          if (item.number?.startsWith(query.prefix))
            choices.push({
              key: item.order.purchase_order_id,
              label: mailRecordLabel(this.t(), {
                kind: 'order-purchase-order',
                number: item.number,
              }),
              detail: item.order.supplier.name,
              references: [
                {
                  kind: 'order-purchase-order',
                  id: item.order.purchase_order_id,
                  number: item.number,
                },
              ],
              partner: {
                id: item.order.supplier.id,
                name: item.order.supplier.name,
              },
            });
      return choices;
    }
    const hits = await readRecordHits(
      query,
      {
        quotation: this.has(quotationGrants.read),
        'sales-order': this.has(salesOrderRead),
        'purchase-order': false,
      },
      {},
      headers,
      signal,
    );
    for (const hit of hits.items) {
      const id = String(hit.route[1] ?? '');
      if (!id) continue;
      const kind = hit.kind === 'quotation' ? 'sales-quotation' : 'sales-order';
      choices.push({
        key: id,
        label: mailRecordLabel(this.t(), { kind, number: hit.number }),
        detail: hit.detail,
        references: [{ kind, id, number: hit.number }],
      });
    }
    return choices;
  }

  private async findPartner(text: string, signal: AbortSignal) {
    if (!this.has(partnerRead)) return [];
    const headers = this.api.requestHeaders();
    const reads = await Promise.all(
      (['customer', 'supplier'] as const).map((role) =>
        searchPartners(headers, signal, role, text.trim()),
      ),
    );
    const choices: Choice[] = [];
    for (const read of reads)
      if (read.kind === 'ready')
        for (const partner of read.items)
          if (!choices.some((known) => known.key === partner.id))
            choices.push(this.partnerChoice(partner));
    return choices;
  }

  private partnerChoice(partner: { id: string; code: string; name: string }) {
    return {
      key: partner.id,
      label: partner.name,
      detail: partner.code,
      partner: { id: partner.id, name: partner.name },
    } satisfies Choice;
  }

  /** What the mail already points to: the partner its address (or only its
   * domain) belongs to, and a record number it names. The person decides. */
  private async suggest(mail: WorkMail, signal: AbortSignal) {
    const headers = this.api.requestHeaders();
    const found: Suggestion[] = [];
    const partnerRef =
      mail.references.find((ref) => ref.kind === 'partner' && ref.id) ??
      mail.candidates.find((ref) => ref.kind === 'partner' && ref.id);
    if (partnerRef?.id && this.has(partnerRead)) {
      const read = await readPartner(headers, signal, partnerRef.id);
      if (signal.aborted) return;
      if (read.kind === 'ready')
        found.push({
          choice: this.partnerChoice(read.partner),
          reason:
            partnerRef.source === 'domain'
              ? 'mwAssignByDomain'
              : 'mwAssignBySender',
        });
    }
    const number = mail.candidates.find((ref) => ref.number)?.number;
    if (number) {
      const hits = await this.findNumber(number, signal);
      if (signal.aborted) return;
      const exact = hits.find(
        (choice) => choice.references?.[0]?.number === number.toUpperCase(),
      );
      if (exact) found.push({ choice: exact, reason: 'mwAssignByNumber' });
    }
    this.suggestions.set(found);
  }

  protected async assign(choice: Choice, rememberSender: boolean) {
    const mail = this.mail();
    if (!mail || this.busy()) return;
    this.stopAll();
    this.lifetime = new AbortController();
    const signal = this.lifetime.signal;
    this.busy.set(true);
    this.notice.set({ key: 'busy', tone: 'neutral' });
    const result = await assignMail(
      mail.id,
      {
        ...(choice.references ? { references: choice.references } : {}),
        ...(choice.partner
          ? { partner: choice.partner.id, remember_sender: rememberSender }
          : {}),
      },
      this.api.requestHeaders(),
      signal,
    );
    if (signal.aborted) return;
    this.busy.set(false);
    if (result.kind === 'ok') {
      this.assigned.emit({ mail: result.value, label: choice.label });
      this.dialog()?.close();
    } else
      this.notice.set({
        key:
          result.kind === 'conflict'
            ? 'mwConflict'
            : result.kind === 'denied'
              ? 'mwDenied'
              : 'mwActionFailed',
        tone: 'error',
      });
  }
}
