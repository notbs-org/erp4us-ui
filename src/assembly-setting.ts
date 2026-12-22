import { HlmLabel } from '@spartan-ng/helm/label';
import {
  Component,
  computed,
  effect,
  inject,
  Injectable,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { HlmRadioGroupImports } from '@spartan-ng/helm/radio-group';
import { ArticleApi } from './article-api';
import {
  assemblyGrants,
  readAssemblySettings,
  writeAssemblySettings,
  type AssemblySettings,
} from './assembly-order-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { Feedback } from './ui';

/** The company's assembly setting (manufacturing 1.9), read once per company.
 * Assembly shows only while it is on and a BOM is released; a trading
 * company sees nothing of it. */
@Injectable({ providedIn: 'root' })
export class AssemblySetting {
  private readonly api = inject(ArticleApi);
  readonly settings = signal<AssemblySettings | null>(null);
  /** Own assembly is on and something can be assembled. */
  readonly active = computed(() => {
    const settings = this.settings();
    return !!settings?.assembly && settings.releasedBoms;
  });
  /** Somebody switched own assembly off and no bill of materials is released:
   * nothing of manufacturing concerns the company. One that never chose
   * (revision 0) keeps the module, or it could not release its first BOM. */
  readonly tradesOnly = computed(() => {
    const settings = this.settings();
    return (
      !!settings &&
      settings.revision > 0 &&
      !settings.assembly &&
      !settings.releasedBoms
    );
  });
  private readonly permissions = computed(
    () => this.api.grant()?.permissions ?? [],
  );
  readonly canRead = computed(() =>
    [assemblyGrants.read, assemblyGrants.settings].some((grant) =>
      this.permissions().includes(grant),
    ),
  );
  readonly canWrite = computed(() =>
    this.permissions().includes(assemblyGrants.settings),
  );
  private controller?: AbortController;

  constructor() {
    effect(() => {
      this.api.scopedContext();
      const canRead = this.canRead();
      untracked(() => {
        this.controller?.abort();
        this.settings.set(null);
        if (!canRead || !this.api.credentialStillCurrent()) return;
        const controller = new AbortController();
        this.controller = controller;
        void readAssemblySettings(
          this.api.requestHeaders(),
          controller.signal,
        ).then((read) => {
          if (!controller.signal.aborted && read.kind === 'ok')
            this.settings.set(read.value);
        });
      });
    });
  }

  /** Switches assembly on or off; the result the person sees. */
  async switch(on: boolean): Promise<Message> {
    const current = this.settings();
    const controller = new AbortController();
    const written = await writeAssemblySettings(
      { expectedRevision: current?.revision ?? 0, assembly: on },
      this.api.requestHeaders(),
      controller.signal,
    );
    if (written.kind === 'ok') {
      this.settings.set(written.value);
      return on ? 'assemblySettingOn' : 'assemblySettingOff';
    }
    if (written.kind === 'conflict') {
      const read = await readAssemblySettings(
        this.api.requestHeaders(),
        controller.signal,
      );
      if (read.kind === 'ok') this.settings.set(read.value);
      return 'assemblySettingChanged';
    }
    return written.kind === 'denied'
      ? 'assemblySettingDenied'
      : 'assemblySettingFailed';
  }
}

// Company profile → Own assembly: a choice of two, saved when clicked.
@Component({
  selector: 'nabs-assembly-setting',
  imports: [HlmLabel, Feedback, HlmRadioGroupImports],
  template: `
    @if (setting.canRead() && setting.settings(); as current) {
      <section
        class="min-w-0 rounded-lg border bg-card p-4 text-card-foreground"
        aria-labelledby="assembly-setting-title"
      >
        <h2
          id="assembly-setting-title"
          class="mt-0 mb-3 text-base font-semibold"
        >
          {{ t()('assemblySettingTitle') }}
        </h2>
        <hlm-radio-group
          class="grid gap-3"
          aria-labelledby="assembly-setting-title"
          [value]="picked()"
          (valueChange)="choose($event)"
          [disabled]="busy() || !setting.canWrite()"
        >
          @for (option of options; track option.value) {
            <label hlmLabel class="flex items-start gap-3 leading-normal">
              <hlm-radio class="mt-0.5" [value]="option.value">
                <hlm-radio-indicator indicator />
              </hlm-radio>
              <span class="grid gap-1">
                <span>{{ t()(option.label) }}</span>
                <small class="font-normal text-muted-foreground">{{
                  t()(option.hint)
                }}</small>
              </span>
            </label>
          }
        </hlm-radio-group>
        @if (hint(); as text) {
          <p class="mt-3 mb-0 text-sm text-muted-foreground">{{ t()(text) }}</p>
        }
        <nabs-feedback
          [tone]="tone()"
          [message]="message() ? t()(message()!) : ''"
        />
      </section>
    }
  `,
})
export class AssemblySettingCard {
  protected readonly setting = inject(AssemblySetting);
  protected readonly t = inject(Preferences).t;
  protected readonly busy = signal(false);
  protected readonly message = signal<Message | null>(null);
  protected readonly tone = computed(() =>
    this.message() === 'assemblySettingOn' ||
    this.message() === 'assemblySettingOff'
      ? 'success'
      : 'error',
  );
  protected readonly options = [
    {
      value: 'own',
      label: 'assemblySettingOwn',
      hint: 'assemblySettingOwnHint',
    },
    {
      value: 'trade',
      label: 'assemblySettingTrade',
      hint: 'assemblySettingTradeHint',
    },
  ] as const satisfies { value: string; label: Message; hint: Message }[];
  /** Nothing is chosen while nobody has decided (revision 0). */
  protected readonly choice = computed(() => {
    const settings = this.setting.settings();
    if (!settings?.revision) return undefined;
    return settings.assembly ? 'own' : 'trade';
  });
  protected readonly hint = computed((): Message | null => {
    const settings = this.setting.settings();
    if (!settings) return null;
    if (!settings.revision) return 'assemblySettingUndecided';
    if (settings.assembly && !settings.releasedBoms)
      return 'assemblySettingNoBom';
    // Manufacturing stays in the menu while a released BOM is left.
    return !settings.assembly && settings.releasedBoms
      ? 'assemblySettingBomsLeft'
      : null;
  });

  /** What the person clicked, back to the saved choice if saving fails. */
  protected readonly picked = linkedSignal(() => this.choice());

  protected async choose(value: unknown) {
    if (value !== 'own' && value !== 'trade') return;
    if (value === this.choice()) return;
    this.picked.set(value);
    await this.switch(value === 'own');
    this.picked.set(this.choice());
  }

  protected async switch(on: boolean) {
    this.busy.set(true);
    this.message.set(null);
    this.message.set(await this.setting.switch(on));
    this.busy.set(false);
  }
}
