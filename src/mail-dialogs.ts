import { listOrderPurchaseOrders } from './order-purchasing-api';
import {
  Component,
  computed,
  DestroyRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { blank, RequiredFields } from './required-fields';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { LucideTriangleAlert } from '@lucide/angular';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { ActionIcon } from './action-icon';
import { ArticleApi, salesOrderRead } from './article-api';
import {
  assignMail,
  deleteMail,
  markMailDone,
  readLearnedSenders,
  readWorkMail,
  replyToMail,
  type WorkMail,
} from './mail-work-api';
import { mailRecordLabel, senderAddress } from './mail-work-links';
import { mailErrorText } from './mail-errors';
import type { Message } from './messages';
import { partnerRead, readPartner, searchPartners } from './partner-api';
import { Preferences } from './preferences';
import { readRecordHits, recordNumberQuery } from './record-number-search';
import { invoiceGrants } from './sales-invoice-api';
import { quotationGrants } from './sales-quotation-api';
import { Feedback } from './ui';
import { Lookup, type LookupHit, type LookupSearch } from './lookup';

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
              required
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
              required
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
              required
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
    this.notice.set(null);
    // Empty fields are marked and counted by the form.
    if (blank(to) || blank(subject) || blank(text)) return;
    if (!addressPattern.test(to)) {
      this.notice.set({ key: 'mwReplyInvalid', tone: 'error' });
      return;
    }
    const key = JSON.stringify([original.id, to, subject, text]);
    const again = this.retry?.key === key;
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
    // The same reply is still being sent: keep the command, or it goes out twice.
    if (result.kind === 'conflict' && again) {
      this.notice.set({ key: 'mailSendConflict', tone: 'error' });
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
        values: { error: mailErrorText(result.value.error ?? '', this.t()) },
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
  /** Sender addresses or domains already tied to the partner. */
  addresses?: readonly string[];
  /** Found through the mail's own sender address or domain. */
  bySender?: boolean;
};

/** Legal forms and fillers that say nothing about which company it is. */
const filler = new Set([
  'gmbh',
  'mbh',
  'ag',
  'kg',
  'ohg',
  'gbr',
  'ug',
  'se',
  'ek',
  'co',
  'und',
  'the',
  'and',
  'ltd',
  'inc',
  'llc',
  'haftungsbeschränkt',
]);
const words = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 2 && !filler.has(word));

/** Whether the mail itself points to the chosen partner: its sender
 * address or domain was tied to it before, or the partner's name appears
 * in the sender, subject or text. A valid hit from a mistyped number is
 * otherwise easy to take for the right one. */
function mailNamesPartner(
  mail: Pick<WorkMail, 'from' | 'subject' | 'text'>,
  choice: Choice,
) {
  if (!choice.partner || choice.bySender) return true;
  const address = senderAddress(mail.from);
  const domain = address.split('@')[1] ?? '';
  if (
    (choice.addresses ?? []).some((known) => {
      const tied = known.toLowerCase();
      return (
        tied === address || (!!domain && tied.replace(/^@/, '') === domain)
      );
    })
  )
    return true;
  const said = new Set(
    words([mail.from, mail.subject, mail.text ?? ''].join(' ')),
  );
  const name = words(choice.partner.name);
  return name.length > 0 && name.some((word) => said.has(word));
}
type Suggestion = { choice: Choice; reason: Message };
type Field = 'number' | 'partner';
const hitOf = (choice: Choice): LookupHit<Choice> => ({
  key: choice.key,
  label: choice.label,
  detail: choice.detail,
  value: choice,
});

// Assign a mail by hand: a record by its number (SQ-, SO-, PO-) or the
// partner who sent it. Results come while typing; only the latest answer is
// shown, and a changed text drops the earlier hits and the choice. Linking
// only this mail and tying the sender for later mail are separate actions.
@Component({
  selector: 'nabs-mail-assign-dialog',
  imports: [
    ActionIcon,
    Feedback,
    HlmAlertImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmItemImports,
    HlmLabelImports,
    LucideTriangleAlert,
    Lookup,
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
                (click)="take(hint.choice)"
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
          <nabs-lookup
            inputId="mail-assign-number"
            [mono]="true"
            [placeholder]="t()('mwAssignNumberHint')"
            [search]="numberSearch"
            [empty]="t()('mwAssignNone')"
            [value]="valueOf('number')"
            (valueChange)="pick('number', $event)"
            [disabled]="busy()"
          />
        </div>
        <div class="grid gap-1.5">
          <label hlmLabel for="mail-assign-partner">{{
            t()('mwAssignPartner')
          }}</label>
          <nabs-lookup
            inputId="mail-assign-partner"
            [placeholder]="t()('mwAssignPartnerHint')"
            [search]="partnerSearch"
            [empty]="partnerEmpty()"
            [value]="valueOf('partner')"
            (valueChange)="pick('partner', $event)"
            [disabled]="busy() || !canReadPartners()"
          />
        </div>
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
            @if (mismatch() && choice.partner; as partner) {
              <div hlmAlert variant="destructive" role="note">
                <svg lucideTriangleAlert aria-hidden="true"></svg>
                <p hlmAlertDescription>
                  {{
                    t()('mwAssignMismatch')
                      .replace('{partner}', partner.name)
                      .replace('{from}', mail()?.from ?? '')
                  }}
                </p>
              </div>
            }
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
                  <nabs-action-icon
                    [action]="mismatch() ? 'warning' : 'link'"
                  />
                  {{
                    t()(
                      mismatch()
                        ? 'mwAssignRememberAnyway'
                        : 'mwAssignRememberSender'
                    ).replace('{partner}', partner.name)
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
  protected readonly suggestions = signal<Suggestion[]>([]);
  protected readonly selected = signal<Choice | null>(null);
  /** The chosen partner does not show in the mail: check before tying
   * the sender for later mail. */
  protected readonly mismatch = computed(() => {
    const mail = this.mail();
    const choice = this.selected();
    return !!mail && !!choice && !mailNamesPartner(mail, choice);
  });
  private readonly selectedFrom = signal<Field | 'suggestion' | null>(null);
  protected readonly busy = signal(false);
  protected readonly notice = signal<Notice | null>(null);
  private lifetime = new AbortController();
  protected readonly numberSearch: LookupSearch<Choice> = async (
    text,
    signal,
  ) => (await this.findNumber(text, signal)).slice(0, 6).map(hitOf);
  protected readonly partnerSearch: LookupSearch<Choice> = async (
    text,
    signal,
  ) => {
    const found = await this.findPartner(text, signal);
    // A failed search is not "no partner".
    return found
      ? found.slice(0, 6).map(hitOf)
      : { note: this.t()('unavailable') };
  };
  /** Nothing found, and whether the sender's address is known at all. */
  protected readonly partnerEmpty = computed(() => {
    const none = this.t()('mwAssignPartnerNone');
    const known = this.suggestions().some(
      (hint) => hint.reason === 'mwAssignBySender',
    );
    return known
      ? none
      : `${none} ${this.t()('mwAssignAddressUnknown').replace('{address}', this.mail()?.from ?? '')}`;
  });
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
    this.suggestions.set([]);
    this.selected.set(null);
    this.selectedFrom.set(null);
    this.notice.set(null);
    this.busy.set(false);
  }

  private stopAll() {
    this.lifetime.abort();
  }

  protected valueOf(field: Field) {
    const chosen = this.selected();
    return this.selectedFrom() === field && chosen ? hitOf(chosen) : null;
  }

  protected pick(from: Field, hit: LookupHit<Choice> | null) {
    if (!hit) {
      if (this.selectedFrom() === from) this.clearChoice();
      return;
    }
    this.selected.set(hit.value);
    this.selectedFrom.set(from);
    this.notice.set(null);
  }

  protected take(choice: Choice) {
    this.selected.set(choice);
    this.selectedFrom.set('suggestion');
    this.notice.set(null);
  }

  private clearChoice() {
    this.selected.set(null);
    this.selectedFrom.set(null);
  }

  private async findNumber(text: string, signal: AbortSignal) {
    const query = recordNumberQuery(text);
    if (!query) return [];
    const headers = this.api.requestHeaders();
    const choices: Choice[] = [];
    if (query.kind === 'purchase-order') {
      if (!this.api.canReadPurchaseOrders()) return [];
      const read = await listOrderPurchaseOrders(
        query.exact ? { number: query.exact, limit: 25 } : { limit: 25 },
        headers,
        signal,
      );
      if (read.kind === 'ok')
        for (const item of read.value.items)
          // `PO-30` names PO-00000030 exactly; `PO-000` is a prefix.
          if (
            item.number &&
            (item.number === query.exact ||
              item.number.startsWith(query.prefix))
          )
            choices.push({
              key: item.id,
              label: mailRecordLabel(this.t(), {
                kind: 'order-purchase-order',
                number: item.number,
              }),
              detail: item.supplier.name,
              references: [
                {
                  kind: 'order-purchase-order',
                  id: item.id,
                  number: item.number,
                },
              ],
              partner: {
                id: item.supplier.id,
                name: item.supplier.name,
              },
            });
      return choices;
    }
    const hits = await readRecordHits(
      query,
      {
        quotation: this.has(quotationGrants.read),
        'sales-order': this.has(salesOrderRead),
        'delivery-note': false,
        'purchase-order': false,
        'sales-invoice': this.has(invoiceGrants.read),
      },
      {},
      headers,
      signal,
    );
    for (const hit of hits.items) {
      // A mail reference stores the record's ID; the number is only shown.
      const id = hit.id;
      if (!id) continue;
      const kind =
        hit.kind === 'quotation'
          ? 'sales-quotation'
          : hit.kind === 'sales-invoice'
            ? 'sales-invoice'
            : 'sales-order';
      choices.push({
        key: id,
        label: mailRecordLabel(this.t(), { kind, number: hit.number }),
        detail: hit.detail,
        references: [{ kind, id, number: hit.number }],
      });
    }
    return choices;
  }

  /** Partners by name or code, and by a sender address or domain that was
   * tied to them before; each hit names its known addresses. */
  private async findPartner(text: string, signal: AbortSignal) {
    if (!this.has(partnerRead)) return [];
    const headers = this.api.requestHeaders();
    const [customers, suppliers, bySender] = await Promise.all([
      searchPartners(headers, signal, 'customer', text),
      searchPartners(headers, signal, 'supplier', text),
      readLearnedSenders({ text }, headers, signal),
    ]);
    if (customers.kind !== 'ready' && suppliers.kind !== 'ready') return null;
    const partners = new Map<
      string,
      { id: string; code: string; name: string }
    >();
    for (const read of [customers, suppliers])
      if (read.kind === 'ready')
        for (const partner of read.items) partners.set(partner.id, partner);
    const senders = bySender.kind === 'ok' ? bySender.value : [];
    for (const id of new Set(senders.map((sender) => sender.partnerId))) {
      if (partners.has(id) || partners.size >= 6) continue;
      const read = await readPartner(headers, signal, id);
      if (read.kind === 'ready') partners.set(id, read.partner);
    }
    if (signal.aborted || !partners.size) return [];
    const known = await readLearnedSenders(
      { partnerIds: [...partners.keys()] },
      headers,
      signal,
    );
    const addresses = known.kind === 'ok' ? known.value : senders;
    return [...partners.values()].map((partner) =>
      this.partnerChoice(
        partner,
        addresses
          .filter((sender) => sender.partnerId === partner.id)
          .map((sender) => sender.address),
      ),
    );
  }

  private partnerChoice(
    partner: { id: string; code: string; name: string },
    addresses: readonly string[] = [],
  ) {
    return {
      key: partner.id,
      label: partner.name,
      detail: [partner.code, ...addresses.slice(0, 3)].join(' · '),
      partner: { id: partner.id, name: partner.name },
      addresses,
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
          choice: { ...this.partnerChoice(read.partner), bySender: true },
          reason:
            partnerRef.source === 'domain'
              ? 'mwAssignByDomain'
              : 'mwAssignBySender',
        });
    }
    if (!found.length && this.has(partnerRead)) {
      // The address a partner's master data names, unless several share it.
      const partners = await this.findPartner(senderAddress(mail.from), signal);
      if (signal.aborted) return;
      if (partners?.length === 1)
        found.push({
          choice: { ...partners[0], bySender: true },
          reason: 'mwAssignByContact',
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
