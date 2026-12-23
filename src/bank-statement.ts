import { Component, computed, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import type { OwnerFailure, OwnerWrite } from './owner-client';
import { Preferences } from './preferences';
import { recordScopeQuery } from './record-links';
import { RecordCell, RecordList, type RecordColumn } from './record-list';
import { refusalText, type Refusal } from './refusal';
import {
  exceeds,
  invoiceGrants,
  readBankStatement,
  recordPayment,
  salesInvoicesRoute,
  type BankEntry,
} from './sales-invoice-api';
import { Feedback, ListPanel, PageHeading, StatusLabel } from './ui';
import { Values } from './values';

type Notice = {
  message: Message;
  tone: 'neutral' | 'success' | 'error';
  refusal?: Refusal;
};

const readFailures = {
  denied: 'bankStatementDenied',
  missing: 'bankStatementUnavailable',
  conflict: 'bankStatementUnavailable',
  invalid: 'refusalSalesBankStatement',
  unknown: 'bankStatementUnavailable',
} as const satisfies Record<OwnerFailure<OwnerWrite<unknown>>, Message>;
const paymentFailures = {
  denied: 'invoicePaymentDenied',
  missing: 'invoiceMissing',
  conflict: 'invoicePaymentConflict',
  invalid: 'invoicePaymentRefused',
  unknown: 'invoicePaymentUnknown',
} as const satisfies Record<OwnerFailure<OwnerWrite<unknown>>, Message>;

// The incoming payments of a bank statement next to the invoices they name.
// Sales reads the file and keeps nothing of it; each payment is recorded when
// a person confirms it, and the same entry is never recorded twice.
@Component({
  imports: [
    ActionIcon,
    Feedback,
    HlmButton,
    ListPanel,
    PageHeading,
    RecordCell,
    RecordList,
    RouterLink,
    StatusLabel,
  ],
  template: `
    <nabs-page-heading [title]="t()('bankStatementTitle')">
      @if (allowed()) {
        <input
          #file
          type="file"
          class="sr-only"
          tabindex="-1"
          accept=".xml,application/xml,text/xml"
          aria-hidden="true"
          (change)="chosen(file)"
        />
        <button hlmBtn type="button" [disabled]="busy()" (click)="file.click()">
          <nabs-action-icon action="upload" />
          {{ t()('bankStatementChoose') }}
        </button>
      }
    </nabs-page-heading>
    @if (!allowed()) {
      <nabs-feedback
        [message]="
          t()(api.freshCredential() ? 'bankStatementDenied' : 'invoiceSignIn')
        "
      />
      <a routerLink="/local-access">{{ t()('access') }}</a>
    } @else {
      <nabs-feedback
        [tone]="notice()?.tone ?? 'neutral'"
        [message]="noticeText()"
      />
      @if (entries(); as rows) {
        @if (rows.length) {
          <section
            nabsListPanel
            headingId="bank-statement-payments"
            [title]="t()('bankStatementPayments')"
          >
            <nabs-record-list
              [caption]="t()('bankStatementPayments')"
              [hideCaption]="true"
              [columns]="columns()"
              [rows]="rows"
              [key]="entryKey"
            >
              <ng-template [nabsCellOf]="rows" nabsCell="invoice" let-entry>
                @if (entry.invoice; as invoice) {
                  <a
                    class="whitespace-nowrap"
                    [routerLink]="[invoicesRoute, invoice.id]"
                    [queryParams]="scopeQuery()"
                    >{{ invoice.number }}</a
                  >
                  <small class="block text-muted-foreground">{{
                    invoice.status === 'cancelled'
                      ? t()('invoiceStatusCancelled')
                      : invoice.remaining === '0.00'
                        ? t()('invoiceStatusPaid')
                        : t()('bankStatementOpen').replace(
                            '{amount}',
                            format().money(invoice.remaining)
                          )
                  }}</small>
                } @else {
                  <span class="text-muted-foreground">{{
                    t()('bankStatementNoInvoice')
                  }}</span>
                }
              </ng-template>
              <ng-template [nabsCellOf]="rows" nabsCell="action" let-entry>
                @if (entry.recorded) {
                  <nabs-status-label tone="success">{{
                    t()('bankStatementRecorded')
                  }}</nabs-status-label>
                } @else if (entry.invoice; as invoice) {
                  @if (fits(entry)) {
                    <button
                      hlmBtn
                      type="button"
                      size="sm"
                      variant="outline"
                      class="whitespace-nowrap"
                      [disabled]="busy()"
                      [attr.aria-label]="
                        t()('invoiceRecordPayment') + ': ' + invoice.number
                      "
                      (click)="record(entry)"
                    >
                      <nabs-action-icon action="payment" />
                      {{ t()('invoiceRecordPayment') }}
                    </button>
                  } @else {
                    <span class="text-sm text-muted-foreground">{{
                      t()('bankStatementTooMuch')
                    }}</span>
                  }
                }
              </ng-template>
            </nabs-record-list>
          </section>
        } @else {
          <nabs-feedback [message]="t()('bankStatementEmpty')" />
        }
      } @else {
        <p class="m-0 max-w-prose">{{ t()('bankStatementHelp') }}</p>
      }
    }
  `,
})
export class BankStatement {
  protected readonly api = inject(ArticleApi);
  protected readonly t = inject(Preferences).t;
  protected readonly format = inject(Values).format;
  protected readonly invoicesRoute = salesInvoicesRoute;
  protected readonly allowed = computed(() => {
    const permissions = this.api.freshCredential()
      ? (this.api.grant()?.permissions ?? [])
      : [];
    return [invoiceGrants.read, invoiceGrants.payment].every((grant) =>
      permissions.includes(grant),
    );
  });
  protected readonly scopeQuery = computed(() =>
    recordScopeQuery(this.api.grant()),
  );
  // Another company or person starts without a statement.
  protected readonly entries = linkedSignal<unknown, BankEntry[] | null>({
    source: this.api.scopedContext,
    computation: () => null,
  });
  protected readonly notice = linkedSignal<unknown, Notice | null>({
    source: this.api.scopedContext,
    computation: () => null,
  });
  protected readonly busy = linkedSignal<unknown, boolean>({
    source: this.api.scopedContext,
    computation: () => false,
  });
  protected readonly noticeText = computed(() => {
    const notice = this.notice();
    return notice
      ? (refusalText(this.t(), notice.refusal) ?? this.t()(notice.message))
      : '';
  });
  protected readonly entryKey = (entry: BankEntry) => entry.commandId;
  protected readonly fits = ({ amount, invoice }: BankEntry) =>
    !!invoice && !exceeds(amount, invoice.remaining);
  protected readonly columns = computed((): RecordColumn<BankEntry>[] => {
    const t = this.t();
    const format = this.format();
    return [
      {
        key: 'date',
        label: t('invoicePaymentDate'),
        value: (entry) => format.date(entry.paymentDate),
        sort: (entry) => entry.paymentDate,
      },
      {
        key: 'payer',
        summary: 'title',
        header: true,
        label: t('bankStatementPayer'),
        value: (entry) => entry.payer ?? '–',
        sort: (entry) => entry.payer ?? '',
      },
      {
        key: 'reference',
        label: t('invoicePaymentReference'),
        value: (entry) => entry.reference,
      },
      {
        key: 'amount',
        summary: 'figure',
        numeric: true,
        label: t('invoicePaymentAmount'),
        value: (entry) => format.money(entry.amount),
        sort: (entry) => Number(entry.amount),
      },
      {
        key: 'invoice',
        label: t('invoice'),
        sort: (entry) => entry.invoice?.number ?? '',
      },
      { key: 'action', label: t('bankStatementAction'), hiddenLabel: true },
    ];
  });

  protected async chosen(element: HTMLInputElement) {
    const file = element.files?.[0];
    element.value = '';
    if (!file || this.busy()) return;
    const context = this.api.scopedContext();
    this.busy.set(true);
    this.notice.set({ message: 'busy', tone: 'neutral' });
    const read = await readBankStatement(file, this.api.requestHeaders());
    if (this.api.scopedContext() !== context) return;
    this.busy.set(false);
    this.entries.set(read.kind === 'ok' ? read.value : null);
    this.notice.set(
      read.kind === 'ok'
        ? null
        : {
            message: readFailures[read.kind],
            refusal: read.refusal,
            tone: 'error',
          },
    );
  }

  protected async record(entry: BankEntry) {
    const { invoice } = entry;
    if (!invoice || this.busy()) return;
    const context = this.api.scopedContext();
    this.busy.set(true);
    this.notice.set({ message: 'busy', tone: 'neutral' });
    const saved = await recordPayment(
      invoice.id,
      entry.commandId,
      entry,
      this.api.requestHeaders(),
      new AbortController().signal,
    );
    if (this.api.scopedContext() !== context) return;
    this.busy.set(false);
    if (saved.kind !== 'ok') {
      this.notice.set({
        message: paymentFailures[saved.kind],
        refusal: saved.refusal,
        tone: 'error',
      });
      return;
    }
    this.notice.set({ message: 'bankStatementSaved', tone: 'success' });
    const { remaining } = saved.value;
    // Further payments of the statement may be for the same invoice.
    this.entries.update(
      (entries) =>
        entries?.map((other) =>
          other.invoice?.id === invoice.id
            ? {
                ...other,
                recorded: other.recorded || other === entry,
                invoice: { ...other.invoice, remaining },
              }
            : other,
        ) ?? null,
    );
  }
}
