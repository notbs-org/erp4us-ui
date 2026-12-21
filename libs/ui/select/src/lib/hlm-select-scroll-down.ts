import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BrnSelectScrollDown } from '@spartan-ng/brain/select';
import { classes } from '@spartan-ng/helm/utils';
import { LucideChevronDown } from '@lucide/angular';

@Component({
	selector: 'hlm-select-scroll-down',
	exportAs: 'hlmSelectScrollDown',
	imports: [LucideChevronDown],
	changeDetection: ChangeDetectionStrategy.OnPush,
	hostDirectives: [BrnSelectScrollDown],
	template: `
		<svg lucideChevronDown></svg>
	`,
})
export class HlmSelectScrollDown {
	constructor() {
		classes(() => "bg-popover z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*='size-'])]:size-4 sticky bottom-0 w-full data-hidden:hidden");
	}
}
