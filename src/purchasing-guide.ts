import { Component, inject } from '@angular/core';
import { MasterDataGlossary } from './master-data-glossary';
import { Preferences } from './preferences';

@Component({
  selector: 'nabs-supplier-quote-guide',
  imports: [MasterDataGlossary],
  template: `
    <p>{{ t()('supplierQuoteIntro') }}</p>
    <p>{{ t()('quoteGuideReview') }}</p>
    <p>{{ t()('quoteGuideSave') }}</p>
    <nabs-master-data-glossary
      [entries]="['stockUnit', 'purchaseUnit', 'priceBasis', 'quoteCurrency']"
    />
  `,
})
export class SupplierQuoteGuide {
  protected readonly t = inject(Preferences).t;
}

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
