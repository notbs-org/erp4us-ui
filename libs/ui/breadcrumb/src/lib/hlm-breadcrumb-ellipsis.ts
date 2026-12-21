import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { classes } from '@spartan-ng/helm/utils';
import { LucideEllipsis } from '@lucide/angular';

@Component({
	selector: 'hlm-breadcrumb-ellipsis',
	exportAs: 'hlmBreadcrumbEllipsis',
	imports: [LucideEllipsis],
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: {
		'data-slot': 'breadcrumb-ellipsis',
		role: 'presentation',
	},
	template: `
		<svg lucideEllipsis></svg>
		<span class="sr-only">{{ srOnlyText() }}</span>
	`,
})
export class HlmBreadcrumbEllipsis {
	/** Screen reader only text for the ellipsis */
	public readonly srOnlyText = input<string>('More');

	constructor() {
		classes(() => 'size-5 [&>svg]:size-4 flex items-center justify-center');
	}
}
