import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { textBlocks } from './document-text';

/** Shows a document text as it is printed. Text only, never HTML. */
@Component({
  selector: 'nabs-formatted-text',
  template: `
    <ng-template #line let-parts>
      @for (part of parts; track $index) {
        <span [class.font-semibold]="part.bold" [class.italic]="part.italic">{{
          part.text
        }}</span>
      }
    </ng-template>
    @for (block of blocks(); track $index) {
      @switch (block.kind) {
        @case ('paragraph') {
          <p class="m-0">
            @for (parts of block.lines; track $index) {
              @if ($index) {
                <br />
              }
              <ng-container
                [ngTemplateOutlet]="line"
                [ngTemplateOutletContext]="{ $implicit: parts }"
              />
            }
          </p>
        }
        @case ('bullets') {
          <ul class="m-0 list-disc ps-5">
            @for (parts of block.items; track $index) {
              <li>
                <ng-container
                  [ngTemplateOutlet]="line"
                  [ngTemplateOutletContext]="{ $implicit: parts }"
                />
              </li>
            }
          </ul>
        }
        @case ('numbers') {
          <ol class="m-0 list-decimal ps-6" [start]="block.start">
            @for (parts of block.items; track $index) {
              <li>
                <ng-container
                  [ngTemplateOutlet]="line"
                  [ngTemplateOutletContext]="{ $implicit: parts }"
                />
              </li>
            }
          </ol>
        }
      }
    }
  `,
  imports: [NgTemplateOutlet],
  host: {
    class:
      'grid gap-1.5 text-sm font-normal whitespace-normal [overflow-wrap:anywhere] [&_p]:text-inherit',
  },
})
export class FormattedText {
  readonly text = input.required<string>();
  protected readonly blocks = computed(() => textBlocks(this.text()));
}
