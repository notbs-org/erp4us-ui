import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { HlmButton, provideBrnButtonConfig } from '@spartan-ng/helm/button';
import { hlm } from '@spartan-ng/helm/utils';
import { HlmCarousel } from './hlm-carousel';
import { LucideArrowLeft } from '@lucide/angular';

@Component({
	selector: 'button[hlm-carousel-previous], button[hlmCarouselPrevious]',
	exportAs: 'hlmCarouselPrevious',
	imports: [LucideArrowLeft],
	providers: [provideBrnButtonConfig({ variant: 'outline', size: 'icon-sm' })],
	changeDetection: ChangeDetectionStrategy.OnPush,
	hostDirectives: [{ directive: HlmButton, inputs: ['variant', 'size'] }],
	host: {
		'data-slot': 'carousel-previous',
		'[disabled]': 'isDisabled()',
		'(click)': '_carousel.scrollPrev()',
	},
	template: `
		<svg lucideArrowLeft class="rtl:rotate-180"></svg>
		<span class="sr-only">Previous slide</span>
	`,
})
export class HlmCarouselPrevious {
	private readonly _button = inject(HlmButton);

	protected readonly _carousel = inject(HlmCarousel);

	private readonly _computedClass = computed(() =>
		hlm(
			'rounded-full absolute h-8 w-8',
			this._carousel.orientation() === 'horizontal'
				? '-start-12 top-1/2 -translate-y-1/2'
				: '-top-12 left-1/2 -translate-x-1/2 rotate-90',
		),
	);
	protected readonly isDisabled = () => !this._carousel.canScrollPrev();

	constructor() {
		effect(() => {
			const computedClass = this._computedClass();
			untracked(() => this._button.setClass(computedClass));
		});
	}
}
