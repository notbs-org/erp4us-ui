import { HlmLabel } from '@spartan-ng/helm/label';
import { Component, computed, inject, input, model } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import type { AccessArea, AccessRole } from './access-api';
import { Preferences } from './preferences';

export type Picked = ReadonlySet<string>;

function toggled(current: Picked, id: string, on: boolean) {
  const next = new Set(current);
  if (on) next.add(id);
  else next.delete(id);
  return next;
}

/** Whether two selections name the same entries, in any order. */
export function samePicked(left: Picked, right: readonly string[]) {
  return left.size === right.length && right.every((id) => left.has(id));
}

const choiceStyles = `
  .choice {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: 0.875rem;
  }
`;

/** The card in which a person or an API access gets its roles. */
@Component({
  selector: 'nabs-role-choices',
  imports: [HlmLabel, HlmCardImports, HlmCheckbox],
  template: `
    <section
      hlmCard
      role="group"
      aria-labelledby="role-choices-title"
      aria-describedby="role-choices-hint"
    >
      <div hlmCardHeader>
        <h2 hlmCardTitle id="role-choices-title">{{ t()('accessRoles') }}</h2>
      </div>
      <div hlmCardContent class="grid gap-4">
        @for (role of roles(); track role.id) {
          <label hlmLabel class="choice leading-normal">
            <hlm-checkbox
              [checked]="picked().has(role.id)"
              [disabled]="busy()"
              (checkedChange)="pick(role.id, $event)"
            />
            {{ role.name }}
          </label>
        }
        <small id="role-choices-hint">{{ hint() }}</small>
      </div>
    </section>
  `,
  styles: [choiceStyles, 'small { color: var(--muted); }'],
})
export class RoleChoices {
  protected readonly t = inject(Preferences).t;
  readonly roles = input.required<readonly AccessRole[]>();
  readonly hint = input.required<string>();
  readonly busy = input(false);
  readonly picked = model.required<Picked>();

  protected pick(id: string, on: boolean) {
    this.picked.update((current) => toggled(current, id, on));
  }
}

/** One card per area with the permissions of a role. */
@Component({
  selector: 'nabs-permission-choices',
  imports: [HlmLabel, HlmBadge, HlmCardImports, HlmCheckbox],
  template: `
    @for (area of areas(); track area.id) {
      <section
        hlmCard
        role="group"
        [attr.aria-labelledby]="'permissions-' + area.id"
      >
        <div hlmCardHeader>
          <h2 hlmCardTitle [id]="'permissions-' + area.id">
            {{ area.label }}
          </h2>
        </div>
        <div hlmCardContent class="fields">
          @for (permission of area.permissions; track permission.id) {
            <label hlmLabel class="choice leading-normal">
              <hlm-checkbox
                [checked]="picked().has(permission.id)"
                [disabled]="busy()"
                (checkedChange)="pick(permission.id, $event)"
              />
              {{ permission.label }}
              @if (fresh().includes(permission.id)) {
                <span hlmBadge variant="secondary">{{ t()('accessNew') }}</span>
              }
            </label>
          }
        </div>
      </section>
    }
  `,
  styles: [
    choiceStyles,
    `
      :host {
        display: contents;
      }
      .fields {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--space-4) var(--space-3);
      }
      @media (max-width: 960px) {
        .fields {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `,
  ],
})
export class PermissionChoices {
  protected readonly t = inject(Preferences).t;
  readonly areas = input.required<readonly AccessArea[]>();
  /** Permissions of this version the role was not saved with yet. */
  readonly fresh = input<readonly string[]>([]);
  readonly busy = input(false);
  readonly picked = model.required<Picked>();

  protected pick(id: string, on: boolean) {
    this.picked.update((current) => toggled(current, id, on));
  }
}

/** How many permissions are ticked, in total and per area. */
@Component({
  selector: 'nabs-permission-summary',
  template: `
    <p class="m-0 text-sm">
      {{ t()('roleNewChosen').replace('{count}', '' + picked().size) }}
    </p>
    @if (counts().length) {
      <ul class="m-0 mt-4 ps-4 text-sm">
        @for (area of counts(); track area.label) {
          <li>{{ area.label }}: {{ area.count }}</li>
        }
      </ul>
    }
  `,
})
export class PermissionSummary {
  protected readonly t = inject(Preferences).t;
  readonly areas = input.required<readonly AccessArea[]>();
  readonly picked = input.required<Picked>();
  protected readonly counts = computed(() =>
    this.areas()
      .map(({ label, permissions }) => ({
        label,
        count: permissions.filter(({ id }) => this.picked().has(id)).length,
      }))
      .filter(({ count }) => count),
  );
}
