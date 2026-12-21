import { ChangeDetectionStrategy, Component } from '@angular/core';
import { classes } from '@spartan-ng/helm/utils';
import { LucideCheck } from '@lucide/angular';

@Component({
	selector: 'hlm-dropdown-menu-checkbox-indicator',
	exportAs: 'hlmDropdownMenuCheckboxIndicator',
	imports: [LucideCheck],
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: { 'data-slot': 'dropdown-menu-checkbox-item-indicator' },
	template: `
		<svg lucideCheck></svg>
	`,
})
export class HlmDropdownMenuCheckboxIndicator {
	constructor() {
		classes(
			() =>
				'absolute end-2 flex items-center justify-center [&_svg]:size-4 pointer-events-none opacity-0 group-data-checked/dropdown-menu-checkbox:opacity-100',
		);
	}
}
