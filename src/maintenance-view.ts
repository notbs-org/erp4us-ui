import {
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { LucideCircle, LucideCircleCheck } from '@lucide/angular';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmSpinner } from '@spartan-ng/helm/spinner';
import { filter, map } from 'rxjs';
import { ApplicationHealth } from './application-health';
import { systemRoute } from './administration-routes';
import { authCallbackPath } from './browser-identity';
import { readMetadata } from './installed-release';
import { Maintenance } from './maintenance';
import type { Message } from './messages';
import { Preferences } from './preferences';

const REFRESH_MS = 2000;
// Here people sign in, or the administrator watches and ends the maintenance.
const OPEN_PATHS = [systemRoute, authCallbackPath, '/local-access'];

type State = 'waiting' | 'starting' | 'ready';
type Progress = {
  steps: string[];
  step: string;
  rollback: boolean;
  services: Record<string, State>;
};
type Row = { name: Message; state: State; note?: string };

const steps: Record<string, Message> = {
  backup: 'maintenanceStepBackup',
  download: 'maintenanceStepDownload',
  services: 'maintenanceStepServices',
};
const stateNames: Record<State, Message> = {
  waiting: 'maintenanceWaiting',
  starting: 'maintenanceStarting',
  ready: 'maintenanceReady',
};
// What people know by name; everything else is counted in one line.
const services: readonly (readonly [string, Message])[] = [
  ['mongo', 'maintenanceDatabase'],
  ['keycloak', 'maintenanceSignIn'],
  ['master-data', 'maintenanceMasterData'],
  ['sales', 'orderFlowAreaSales'],
  ['procurement', 'orderFlowAreaPurchasing'],
  ['inventory', 'orderFlowAreaWarehouse'],
  ['manufacturing', 'todayView_production'],
  ['documents', 'documentsDirectory'],
  ['registry', 'maintenanceSearch'],
  ['ui', 'maintenanceUi'],
];

const isState = (value: unknown): value is State =>
  value === 'waiting' || value === 'starting' || value === 'ready';

/** Null without a running update, also from a platform that does not report one. */
function progress(value: unknown): Progress | null {
  if (!value || typeof value !== 'object') return null;
  const { steps, step, rollback, services } = value as Record<string, unknown>;
  if (!Array.isArray(steps) || typeof step !== 'string') return null;
  return {
    steps: steps.filter((name) => typeof name === 'string'),
    step,
    rollback: rollback === true,
    services: Object.fromEntries(
      Object.entries(services ?? {}).filter((entry) => isState(entry[1])),
    ),
  };
}

/**
 * Covers the open page during maintenance with what the public maintenance page
 * shows. The page below stays loaded, so nobody loses what they typed.
 */
@Component({
  selector: 'nabs-maintenance-view',
  imports: [
    HlmButton,
    HlmDialogImports,
    HlmItemImports,
    HlmSpinner,
    LucideCircle,
    LucideCircleCheck,
    RouterLink,
  ],
  template: `
    <hlm-dialog [state]="open() ? 'open' : 'closed'" [disableClose]="true">
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="h-dvh w-screen max-w-none content-center justify-items-center overflow-y-auto rounded-none py-8 ring-0 sm:max-w-none"
        [showCloseButton]="false"
      >
        <div class="grid w-full max-w-xl gap-4 text-base">
          <!-- Drawn here: the server with /brand is down during an update. -->
          <div class="flex items-center gap-3 text-xl font-semibold">
            <svg viewBox="0 0 100 100" class="size-14" aria-hidden="true">
              <path
                fill="currentColor"
                d="M7 25 50 1 69 11.6 62 54 42 23H27L17 80.58 7 75Z"
              />
              <path
                transform="rotate(180 50 50)"
                fill="var(--accent)"
                d="M7 25 50 1 69 11.6 62 54 42 23H27L17 80.58 7 75Z"
              />
            </svg>
            <span>Not Another<br />Business System</span>
          </div>
          <h2 hlmDialogTitle class="text-2xl">
            {{ t()('maintenanceViewTitle') }}
          </h2>
          <p class="m-0 break-words">{{ reason() }}</p>
          @if (current()?.rollback) {
            <p class="m-0">{{ t()('maintenanceRollback') }}</p>
          }
          @for (list of lists(); track $index) {
            <ul class="m-0 grid list-none border-b p-0 pb-2">
              @for (row of list; track row.name) {
                <li hlmItem size="sm" class="flex-nowrap px-0 py-1 text-base">
                  <div hlmItemMedia>
                    @switch (row.state) {
                      @case ('ready') {
                        <svg
                          lucideCircleCheck
                          class="size-5 text-success"
                          aria-hidden="true"
                        ></svg>
                      }
                      @case ('starting') {
                        <hlm-spinner
                          role="presentation"
                          class="size-5 [&_svg]:size-5"
                        />
                      }
                      @default {
                        <svg
                          lucideCircle
                          class="size-5 text-muted-foreground"
                          aria-hidden="true"
                        ></svg>
                      }
                    }
                  </div>
                  <span
                    class="flex-1"
                    [class.font-semibold]="row.state === 'starting'"
                    >{{ t()(row.name) }}</span
                  >
                  <span class="text-end text-sm text-muted-foreground">{{
                    row.note ?? t()(stateNames[row.state])
                  }}</span>
                </li>
              }
            </ul>
          }
          <p hlmDialogDescription class="m-0">
            {{ t()('maintenanceViewHelp') }}
          </p>
          @if (admin()) {
            <a
              hlmBtn
              variant="outline"
              class="justify-self-start"
              [routerLink]="systemRoute"
              >{{ t()('bannerOpenSystem') }}</a
            >
          }
        </div>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class MaintenanceView {
  private readonly maintenance = inject(Maintenance);
  private readonly router = inject(Router);
  protected readonly t = inject(Preferences).t;
  protected readonly admin = inject(ApplicationHealth).allowed;
  protected readonly systemRoute = systemRoute;
  protected readonly stateNames = stateNames;
  protected readonly current = signal<Progress | null>(null);

  private readonly path = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => location.pathname),
    ),
    { initialValue: location.pathname },
  );
  private readonly active = computed(() => !!this.maintenance.state()?.on);
  protected readonly open = computed(
    () => this.active() && !OPEN_PATHS.includes(this.path()),
  );
  protected readonly reason = computed(() => {
    const state = this.maintenance.state();
    return state?.on ? state.reason : '';
  });

  protected readonly lists = computed(() => {
    const now = this.current();
    if (!now) return [];
    const states = Object.values(now.services);
    const count = (all: State[]) =>
      `${all.filter((state) => state === 'ready').length} / ${all.length}`;
    const at = now.steps.indexOf(now.step);
    const main = now.steps
      .map((step, index): Row | null => {
        const name = steps[step];
        if (!name) return null;
        return {
          name:
            now.rollback && step === 'download'
              ? 'maintenanceStepPrevious'
              : name,
          state: index < at ? 'ready' : index === at ? 'starting' : 'waiting',
          note:
            step === 'services' && index === at && states.length
              ? count(states)
              : '',
        };
      })
      .filter((row) => row !== null);
    const known = services
      .filter(([id]) => now.services[id])
      .map(([id, name]): Row => ({ name, state: now.services[id] }));
    const others = Object.entries(now.services)
      .filter(([id]) => !services.some(([known]) => known === id))
      .map(([, state]) => state);
    if (others.length)
      known.push({
        name: 'maintenanceOthers',
        state: others.every((state) => state === 'ready')
          ? 'ready'
          : others.every((state) => state === 'waiting')
            ? 'waiting'
            : 'starting',
        note: count(others),
      });
    return [main, known].filter((rows) => rows.length);
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.open()) return;
      let stopped = false;
      let timer: number | undefined;
      const refresh = async () => {
        const next = progress(
          await readMetadata('/maintenance-progress.json', 16384),
        );
        await this.maintenance.refresh();
        if (stopped) return;
        this.current.set(next);
        timer = window.setTimeout(() => void refresh(), REFRESH_MS);
      };
      untracked(() => void refresh());
      onCleanup(() => {
        stopped = true;
        window.clearTimeout(timer);
        this.current.set(null);
      });
    });
  }
}
