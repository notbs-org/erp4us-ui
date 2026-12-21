import { ChangeDetectionStrategy, Component } from '@angular/core';
import { classes } from '@spartan-ng/helm/utils';
import { LucideChevronRight } from '@lucide/angular';

@Component({
	selector: 'hlm-dropdown-menu-item-sub-indicator',
	exportAs: 'hlmDropdownMenuItemSubIndicator',
	imports: [LucideChevronRight],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<svg lucideChevronRight class="size-4 rtl:rotate-180"></svg>
	`,
})
export class HlmDropdownMenuItemSubIndicator {
	constructor() {
		classes(() => 'ms-auto flex items-center justify-center');
	}
}
