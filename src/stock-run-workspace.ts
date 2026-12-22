import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ArticleApi } from './article-api';
import { bomReadGrant } from './bom-explorer-api';
import { BuildHome } from './build-home';
import {
  buildPieces,
  validRevision,
  validSku,
  type RevisionPin,
} from './bom-pin';
import type { BuildQuestion } from './material-needs-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { receiptId } from './purchase-receipt-api';
import {
  recordLinkScope,
  recordReturnTarget,
  recordScopeStatus,
} from './record-links';
import { stockRunGrants } from './stock-run-api';
import { StockRunDetail } from './stock-run-detail';
import { bookOnArrival, StockRunRecord } from './stock-run-record';
import { Feedback, PageHeading } from './ui';
import { warehouseGrants } from './warehouse-api';

type View =
  | { kind: 'home'; asked: BuildQuestion | null }
  | { kind: 'run'; id: string }
  | { kind: 'record'; pin: RevisionPin; quantity: string };

@Component({
  imports: [
    BuildHome,
    Feedback,
    PageHeading,
    RouterLink,
    StockRunRecord,
    StockRunDetail,
  ],
  template: `
    @if (error(); as error) {
      <nabs-page-heading [title]="t()('stockRuns')" />
      <nabs-feedback [message]="t()(error)" />
      @if (error === 'stockRunSignIn') {
        <a routerLink="/local-access" [queryParams]="returnQuery()">{{
          t()('access')
        }}</a>
      } @else if (error === 'recordScopeSelect' && linkedLabel()) {
        <p>{{ linkedLabel() }}</p>
      }
    } @else {
      @for (start of sessions(); track start.key) {
        @switch (start.view.kind) {
          @case ('record') {
            <nabs-stock-run-record
              [pin]="start.view.pin"
              [quantity]="start.view.quantity"
            />
          }
          @case ('run') {
            <nabs-stock-run-detail
              [id]="start.view.id"
              [bookNow]="justReported"
            />
          }
          @case ('home') {
            <nabs-build-home [asked]="start.view.asked" />
          }
        }
      }
    }
  `,
})
export class StockRunWorkspace {
  private readonly api = inject(ArticleApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, {
    requireSync: true,
  });
  private readonly query = toSignal(this.route.queryParamMap, {
    requireSync: true,
  });
  protected readonly t = inject(Preferences).t;
  /** Only on arriving from the report, not on a reload or on the way back. */
  protected readonly justReported =
    this.router.currentNavigation()?.extras.state?.['bookStockRun'] ===
    bookOnArrival.bookStockRun;
  protected readonly returnQuery = computed(() => ({
    returnTo: recordReturnTarget(
      this.router.lastSuccessfulNavigation()?.finalUrl?.toString(),
    ),
  }));
  private readonly linked = computed(() => recordLinkScope(this.query()));
  protected readonly linkedLabel = computed(() => {
    const linked = this.linked();
    return linked && linked !== 'invalid' ? this.api.scopeLabel(linked) : '';
  });
  protected readonly canRecord = computed(() => {
    const grant = this.api.grant();
    return [
      stockRunGrants.read,
      stockRunGrants.complete,
      stockRunGrants.unitRoles,
      bomReadGrant,
      warehouseGrants.layout,
    ].every((permission) => grant?.permissions.includes(permission));
  });
  private readonly view = computed<View | null>(() => {
    const params = this.params();
    const query = this.query();
    const asked = query.get('quantity');
    const quantity = asked !== null && buildPieces.test(asked) ? asked : '1';
    if (this.route.snapshot.data['record'] === true) {
      const sku = params.get('sku');
      const revision = params.get('revision');
      return validSku(sku) && validRevision(revision)
        ? { kind: 'record', pin: { sku, revision }, quantity }
        : null;
    }
    const id = params.get('id');
    if (id !== null) return receiptId(id) ? { kind: 'run', id } : null;
    const sku = query.get('sku');
    const revision = query.get('revision');
    return {
      kind: 'home',
      asked:
        validSku(sku) && validRevision(revision)
          ? { sku, revision, quantity }
          : null,
    };
  });
  protected readonly error = computed<Message | null>(() => {
    const linked = this.linked();
    const view = this.view();
    if (
      !view ||
      linked === 'invalid' ||
      (!linked && view.kind !== 'home') ||
      this.query().keys.some(
        (key) =>
          !['tenant', 'organization', 'sku', 'revision', 'quantity'].includes(
            key,
          ),
      )
    )
      return 'recordScopeDenied';
    const grant = this.api.grant();
    if (!this.api.freshCredential() || !grant) return 'stockRunSignIn';
    const access = [stockRunGrants.read, stockRunGrants.posting].map(
      (permission) =>
        recordScopeStatus(linked, grant, this.api.grants(), permission) ??
        (grant.permissions.includes(permission) ? null : 'stockRunReadDenied'),
    );
    if (access.every((result) => result !== null))
      return access.includes('recordScopeSelect')
        ? 'recordScopeSelect'
        : access[0];
    return view.kind === 'record' && !this.canRecord()
      ? 'stockRunReadOnly'
      : null;
  });

  // A new route, session or scope gets a new lifetime for reads and command reviews.
  protected readonly sessions = computed(() => {
    // The build page keeps its place while its question changes.
    const context = this.api.scopedContext();
    const view = this.view();
    if (!view || this.error()) return [];
    return [{ view, key: view.kind === 'home' ? context : view }];
  });
}
