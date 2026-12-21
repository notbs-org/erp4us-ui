import { Directive } from '@angular/core';
import { BrnSelectPlaceholder } from '@spartan-ng/brain/select';
import { classes } from '@spartan-ng/helm/utils';

@Directive({
	selector: '[hlmSelectPlaceholder],hlm-select-placeholder',
	exportAs: 'hlmSelectPlaceholder',
	hostDirectives: [BrnSelectPlaceholder],
	host: { 'data-slot': 'select-placeholder' },
})
export class HlmSelectPlaceholder {
	constructor() {
		classes(
			() =>
				"gap-2 [&_svg:not([class*='size-'])]:size-4 flex items-center data-hidden:hidden [&_svg]:pointer-events-none [&_svg]:shrink-0",
		);
	}
}
