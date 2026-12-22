import {
  Component,
  computed,
  effect,
  inject,
  Injectable,
  signal,
  untracked,
} from '@angular/core';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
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

// Company profile → Own assembly: one checkbox, saved when clicked.
@Component({
  selector: 'nabs-assembly-setting',
  imports: [Feedback, HlmCheckbox],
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
        <label class="flex items-start gap-3">
          <hlm-checkbox
            class="mt-0.5"
            [checked]="current.assembly"
            [disabled]="busy() || !setting.canWrite()"
            (checkedChange)="switch($event)"
          />
          <span class="grid gap-1">
            <span>{{ t()('assemblySettingLabel') }}</span>
            <small class="font-normal text-muted-foreground">{{
              hint()
            }}</small>
          </span>
        </label>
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
  protected readonly hint = computed(() => {
    const settings = this.setting.settings();
    const t = this.t();
    if (settings?.assembly && !settings.releasedBoms)
      return t('assemblySettingNoBom');
    return t('assemblySettingHint');
  });

  protected async switch(on: boolean) {
    this.busy.set(true);
    this.message.set(null);
    this.message.set(await this.setting.switch(on));
    this.busy.set(false);
  }
}
