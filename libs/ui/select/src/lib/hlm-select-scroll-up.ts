import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BrnSelectScrollUp } from '@spartan-ng/brain/select';
import { classes } from '@spartan-ng/helm/utils';
import { LucideChevronUp } from '@lucide/angular';

@Component({
	selector: 'hlm-select-scroll-up',
	exportAs: 'hlmSelectScrollUp',
	imports: [LucideChevronUp],
	changeDetection: ChangeDetectionStrategy.OnPush,
	hostDirectives: [BrnSelectScrollUp],
	template: `
		<svg lucideChevronUp></svg>
	`,
})
export class HlmSelectScrollUp {
	constructor() {
		classes(() => "bg-popover z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*='size-'])]:size-4 sticky top-0 w-full data-hidden:hidden");
	}
}
