import { Component, inject } from '@angular/core';
import { MeasuredDefinitionPanel } from './measured-definition';
import { Preferences } from './preferences';
import { PageHeading } from './ui';

/** Measured material definitions: read, preview the gross input, release and
 * record runs. */
@Component({
  imports: [MeasuredDefinitionPanel, PageHeading],
  host: { class: 'block min-w-0 @container' },
  template: `
    <nabs-page-heading [title]="t()('manufacturing')" />
    <nabs-measured-definition />
  `,
})
export class MeasuredMaterials {
  protected readonly t = inject(Preferences).t;
}
