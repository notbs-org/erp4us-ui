import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { Maintenance } from './maintenance';
import { readMetadata } from './read-metadata';
import { releaseName } from './release-overview';
import { ServiceReleases } from './service-releases-api';

/** The footer and help use the same release, even without administrative access. */
@Injectable({ providedIn: 'root' })
export class InstalledRelease {
  private readonly diagnostics = inject(ServiceReleases);
  private readonly served = signal<string | null>(null);
  private readonly overview = computed(() => {
    const state = this.diagnostics.state();
    return state.kind === 'observed' ? state.overview : null;
  });
  readonly name = computed(
    () => this.served() ?? this.overview()?.release ?? null,
  );
  readonly matches = computed(() => {
    const overview = this.overview();
    return (
      !overview?.differs.length &&
      (!overview?.release || overview.release === this.name())
    );
  });
  private readonly loaded = signal<string | null>(null);
  /** An update came while this page was open: it still runs the version before. */
  readonly outdated = computed(
    () => !!this.loaded() && !!this.name() && this.loaded() !== this.name(),
  );
  readonly ready = this.read().then(() => this.loaded.set(this.served()));

  constructor() {
    const maintenance = inject(Maintenance);
    let paused = false;
    effect(() => {
      const on = maintenance.state()?.on;
      if (paused && on === false) void this.read();
      paused = on === true;
    });
  }

  private async read() {
    const name = releaseName(await readMetadata('/release.json', 512));
    if (name) this.served.set(name);
  }
}
