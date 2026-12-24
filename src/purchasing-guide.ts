import { Component, inject } from '@angular/core';
import { Preferences } from './preferences';

@Component({
  selector: 'nabs-manual-purchase-guide',
  template: `
    <p>{{ t()('scopeMeaning') }}</p>
    <p>{{ t()('manualPurchaseGuidePreview') }}</p>
    <p>{{ t()('manualPurchaseGuideSave') }}</p>
  `,
})
export class ManualPurchaseGuide {
  protected readonly t = inject(Preferences).t;
}
