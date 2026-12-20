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

@Component({
  selector: 'nabs-planned-purchase-guide',
  template: `
    <p>{{ t()('scopeMeaning') }}</p>
    <h3>{{ t()('procurementDraft') }}</h3>
    <p>{{ t()('plannedPurchaseGuideDraft') }}</p>
    <h3>{{ t()('budgetApproval') }}</h3>
    <p>{{ t()('plannedPurchaseGuideApproval') }}</p>
    <h3>{{ t()('purchaseIssuance') }}</h3>
    <p>{{ t()('plannedPurchaseGuideIssue') }}</p>
    <h3>{{ t()('receiptTitle') }}</h3>
    <p>{{ t()('plannedPurchaseGuideReceipt') }}</p>
  `,
})
export class PlannedPurchaseGuide {
  protected readonly t = inject(Preferences).t;
}

@Component({
  selector: 'nabs-purchase-supply-guide',
  template: `
    <p>{{ t()('scopeMeaning') }}</p>
    <p>{{ t()('purchaseSupplyGuideRead') }}</p>
  `,
})
export class PurchaseSupplyGuide {
  protected readonly t = inject(Preferences).t;
}

@Component({
  selector: 'nabs-supplier-confirmation-guide',
  template: `
    <p>{{ t()('scopeMeaning') }}</p>
    <p>{{ t()('supplierConfirmationGuideReview') }}</p>
    <p>{{ t()('supplierConfirmationGuideSave') }}</p>
  `,
})
export class SupplierConfirmationGuide {
  protected readonly t = inject(Preferences).t;
}
