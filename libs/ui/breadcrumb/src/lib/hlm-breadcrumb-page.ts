import { Directive } from '@angular/core';
import { classes } from '@spartan-ng/helm/utils';

@Directive({
	selector: '[hlmBreadcrumbPage]',
	exportAs: 'hlmBreadcrumbPage',
	host: {
		'data-slot': 'breadcrumb-page',
		// Local change: the current page is plain text, not a disabled link.
		'aria-current': 'page',
	},
})
export class HlmBreadcrumbPage {
	constructor() {
		classes(() => 'text-foreground font-normal');
	}
}
