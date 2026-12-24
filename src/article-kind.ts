import { NgComponentOutlet } from '@angular/common';
import { Component, computed, inject, input, type Type } from '@angular/core';
import {
  LucideBolt,
  LucideCog,
  LucideFactory,
  LucideHardHat,
  LucidePackage,
} from '@lucide/angular';
import { articleKinds, type ArticleKind } from './article-commercial-api';
import type { Message } from './messages';
import { Preferences } from './preferences';

export const articleKindLabels: Record<ArticleKind, Message> = {
  goods: 'articleKindGoods',
  machine: 'articleKindMachine',
  spare_part: 'articleKindSparePart',
  bought_in_part: 'articleKindBoughtInPart',
  service: 'articleKindService',
};

const icons: Record<ArticleKind, Type<unknown>> = {
  goods: LucidePackage,
  machine: LucideFactory,
  spare_part: LucideCog,
  bought_in_part: LucideBolt,
  service: LucideHardHat,
};

export const decodeArticleKind = (value: unknown): ArticleKind | null =>
  articleKinds.find((known) => known === value) ?? null;

/** One symbol per kind of article, so that work and things are told apart at
 * a glance. Its name is in the tooltip and for screen readers. */
@Component({
  selector: 'nabs-article-kind',
  imports: [NgComponentOutlet],
  host: { '[title]': 'label()' },
  template: `<span class="inline-flex" aria-hidden="true"
      ><ng-container *ngComponentOutlet="icon()" /></span
    ><span class="sr-only">{{ label() }}</span>`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      flex: none;
      color: var(--muted-foreground);
    }
    :host ::ng-deep svg {
      inline-size: var(--action-icon-size, 1rem);
      block-size: var(--action-icon-size, 1rem);
    }
  `,
})
export class ArticleKindIcon {
  readonly kind = input.required<ArticleKind>();
  private readonly t = inject(Preferences).t;
  protected readonly icon = computed(() => icons[this.kind()]);
  protected readonly label = computed(() =>
    this.t()(articleKindLabels[this.kind()]),
  );
}
