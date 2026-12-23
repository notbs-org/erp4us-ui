import { Component, inject } from '@angular/core';
import { Preferences } from './preferences';

@Component({
  selector: 'nabs-delivered-unit-guide',
  template: `
    <p>{{ t()('unitGuideDelivery') }}</p>
    <p>{{ t()('unitGuideHistory') }}</p>
  `,
})
export class DeliveredUnitGuide {
  protected readonly t = inject(Preferences).t;
}
