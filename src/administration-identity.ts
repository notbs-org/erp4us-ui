import { LucideChevronRight } from '@lucide/angular';
import { HlmCollapsibleImports } from '@spartan-ng/helm/collapsible';
import { Component, computed, inject } from '@angular/core';
import {
  formatCount,
  ADMINISTRATION_DETAILS_STYLE,
} from './administration-format';
import { AdministrationDirectory } from './administration-directory';
import { ArticleApi } from './article-api';
import { Preferences } from './preferences';
import { RecordList, RecordCell } from './record-list';
import { ListPanel, StatusLabel } from './ui';

@Component({
  selector: 'nabs-administration-organizations',
  imports: [
    LucideChevronRight,
    HlmCollapsibleImports,
    AdministrationDirectory,
    ListPanel,
    StatusLabel,
    RecordList,
    RecordCell,
  ],
  template: `
    <section
      nabsListPanel
      headingId="organizations-title"
      [title]="t()('adminVerifiedScopes')"
    >
      @if (scopes().length) {
        <nabs-record-list
          listId="admin.scopes"
          [caption]="t()('adminVerifiedScopes')"
          [hideCaption]="true"
          [rows]="scopes()"
          key="key"
        >
          <ng-template
            [nabsCellOf]="scopes()"
            [sortValue]="(scope) => scope.label"
            nabsCell="selectScope"
            [label]="t()('selectScope')"
            let-scope
            >{{ scope.label }}</ng-template
          >
          <ng-template
            [nabsCellOf]="scopes()"
            [sortValue]="(scope) => scope.permissions.length"
            nabsCell="adminScopePermissions"
            [label]="t()('adminScopePermissions')"
            let-scope
            ><div hlmCollapsible>
              <button hlmCollapsibleTrigger type="button" class="fold-trigger">
                <svg lucideChevronRight aria-hidden="true"></svg>
                {{ count(scope.permissions.length) }}
                {{
                  t()(
                    scope.permissions.length === 1
                      ? 'permissionCountOne'
                      : 'adminPermissionCount'
                  )
                }}
              </button>
              <hlm-collapsible-content>
                <ul class="technical">
                  @for (permission of scope.permissions; track permission) {
                    <li>{{ permission }}</li>
                  }
                </ul>
              </hlm-collapsible-content>
            </div></ng-template
          >
          <ng-template
            [nabsCellOf]="scopes()"
            [sortValue]="(scope) => +scope.selected"
            nabsCell="adminScopeState"
            [label]="t()('adminScopeState')"
            let-scope
          >
            @if (scope.selected) {
              <nabs-status-label tone="success">{{
                t()('adminScopeCurrent')
              }}</nabs-status-label>
            }
          </ng-template>
        </nabs-record-list>
        <div hlmCollapsible class="record-provenance">
          <button hlmCollapsibleTrigger type="button" class="fold-trigger">
            <svg lucideChevronRight aria-hidden="true"></svg
            >{{ t()('adminScopeIds') }}
          </button>
          <hlm-collapsible-content>
            <dl class="entity-details">
              @for (scope of scopes(); track scope.key) {
                <dt>{{ scope.label }}</dt>
                <dd class="technical">
                  {{ scope.tenantId }} / {{ scope.organizationId }}
                </dd>
              }
            </dl>
          </hlm-collapsible-content>
        </div>
      } @else {
        <p>{{ t()('adminNoScopes') }}</p>
      }
    </section>
    <nabs-administration-directory kind="organizations" />
  `,
  styles: [
    ADMINISTRATION_DETAILS_STYLE,
    `
      :host {
        display: grid;
        gap: var(--content-gap);
      }
      [data-slot='collapsible'] ul {
        margin-block: var(--space-2) 0;
        padding-inline-start: var(--space-4);
      }
    `,
  ],
})
export class AdministrationOrganizations {
  private readonly api = inject(ArticleApi);
  private readonly preferences = inject(Preferences);
  readonly t = this.preferences.t;
  readonly scopes = computed(() => {
    const selected = this.api.selectedIndex();
    return this.api.grants().map((grant, index) => ({
      key: `${grant.tenant_id}/${grant.organization_id}`,
      // Same display-only label as the header scope selector.
      label: this.api.scopeLabel(grant),
      tenantId: grant.tenant_id,
      organizationId: grant.organization_id,
      permissions: [...grant.permissions].sort(),
      selected: index === selected,
    }));
  });

  count(value: number) {
    return formatCount(this.preferences.locale(), value);
  }
}
