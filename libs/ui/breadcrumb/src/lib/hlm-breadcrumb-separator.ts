import { ChangeDetectionStrategy, Component } from '@angular/core';
import { classes } from '@spartan-ng/helm/utils';
import { LucideChevronRight } from '@lucide/angular';

@Component({
	// eslint-disable-next-line @angular-eslint/component-selector
	selector: '[hlmBreadcrumbSeparator]',
	exportAs: 'hlmBreadcrumbSeparator',
	imports: [LucideChevronRight],
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: {
		'data-slot': 'breadcrumb-separator',
		role: 'presentation',
		'aria-hidden': 'true',
	},
	template: `
		<ng-content>
			<svg lucideChevronRight></svg>
		</ng-content>
	`,
})
export class HlmBreadcrumbSeparator {
	constructor() {
		classes(() => '[&>svg]:size-3.5 [&>svg]:flex');
	}
}
