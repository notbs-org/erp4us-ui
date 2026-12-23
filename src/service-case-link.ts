import { Component, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { ArticleApi } from './article-api';
import { deliveredUnitsRoute } from './delivered-unit-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import { readServiceCase } from './service-case-api';
import { Feedback } from './ui';

/** A link to a service case opens the file of its product. */
@Component({
  selector: 'nabs-service-case-link',
  imports: [Feedback],
  template: `<nabs-feedback [message]="t()(message())" />`,
})
export class ServiceCaseLink {
  private readonly api = inject(ArticleApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly t = inject(Preferences).t;
  protected readonly message = signal<Message>('busy');
  private readonly params = toSignal(this.route.paramMap, {
    requireSync: true,
  });

  constructor() {
    effect((cleanup) => {
      const id = this.params().get('id') ?? '';
      if (!this.api.freshCredential()) return this.message.set('unitSignIn');
      this.api.scopedContext();
      const controller = new AbortController();
      cleanup(() => controller.abort());
      void this.open(id, controller.signal);
    });
  }

  private async open(id: string, signal: AbortSignal) {
    const found = await readServiceCase(id, {
      headers: this.api.requestHeaders(),
      signal,
    });
    if (signal.aborted) return;
    if (found.kind !== 'ok')
      return this.message.set(
        found.kind === 'missing'
          ? 'serviceCaseMissing'
          : found.kind === 'denied'
            ? 'unitDenied'
            : 'unitFailed',
      );
    await this.router.navigate([deliveredUnitsRoute, found.value.serial], {
      queryParams: { unit: found.value.unitId },
      queryParamsHandling: 'merge',
      fragment: `case-${found.value.id}`,
      replaceUrl: true,
    });
  }
}
