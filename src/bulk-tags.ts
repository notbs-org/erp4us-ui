import { HlmLabel } from '@spartan-ng/helm/label';
import { toast } from '@spartan-ng/brain/sonner';
import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { ActionIcon } from './action-icon';
import { ArticleApi } from './article-api';
import type { Message } from './messages';
import { Preferences } from './preferences';
import {
  changeTags,
  normalizeTag,
  sameTag,
  TagVocabulary,
  type TagKind,
} from './tags-api';
import { Feedback } from './ui';

const failures: Readonly<Record<string, Message>> = {
  denied: 'bulkTagDenied',
  missing: 'bulkTagMissing',
  invalid: 'bulkTagInvalid',
  failed: 'bulkTagFailed',
};

/** One tag for the rows a person picked in a list, through the same tag
 * API as a single record. */
@Component({
  selector: 'nabs-bulk-tags',
  imports: [HlmLabel, ActionIcon, Feedback, HlmButtonImports, HlmInputImports],
  template: `
    @if (selected().length) {
      <form
        class="bulk"
        [attr.aria-label]="t()('bulkTagTitle')"
        (submit)="$event.preventDefault(); assign()"
      >
        <span>{{
          t()('bulkTagSelected').replace('{count}', '' + selected().length)
        }}</span>
        <label hlmLabel class="sr-only mt-3 mb-1 first:mt-0" [for]="inputId">{{
          t()('bulkTagLabel')
        }}</label>
        <input
          hlmInput
          [id]="inputId"
          [attr.list]="inputId + '-tags'"
          autocomplete="off"
          [placeholder]="t()('bulkTagPlaceholder')"
          [value]="tag()"
          (input)="tag.set($any($event.target).value)"
        />
        <datalist [id]="inputId + '-tags'">
          @for (known of vocabulary.items(); track known.name) {
            <option [value]="known.name"></option>
          }
        </datalist>
        <button
          hlmBtn
          size="sm"
          type="submit"
          [disabled]="working() || !normalized()"
        >
          <nabs-action-icon action="tag" />
          {{ t()('bulkTagAssign') }}
        </button>
        <button
          hlmBtn
          variant="ghost"
          size="sm"
          type="button"
          [disabled]="working()"
          (click)="cleared.emit()"
        >
          <nabs-action-icon action="cancel" />
          {{ t()('bulkTagClear') }}
        </button>
      </form>
    }
    <nabs-feedback
      [message]="notice()"
      [tone]="failed() ? 'error' : 'success'"
    />
  `,
  styles: `
    .bulk {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
      margin-block: var(--space-2);
    }
    input {
      inline-size: 14rem;
    }
  `,
})
export class BulkTags {
  private static next = 0;
  readonly kind = input.required<TagKind>();
  readonly selected = input.required<readonly string[]>();
  /** The records' tags after the change, by id. */
  readonly changed = output<Map<string, string[]>>();
  readonly cleared = output<void>();
  protected readonly t = inject(Preferences).t;
  protected readonly vocabulary = inject(TagVocabulary);
  private readonly api = inject(ArticleApi);
  protected readonly inputId = `bulk-tag-${BulkTags.next++}`;
  protected readonly tag = signal('');
  protected readonly working = signal(false);
  protected readonly notice = signal('');
  protected readonly failed = signal(false);
  protected readonly normalized = computed(() => normalizeTag(this.tag()));

  protected async assign() {
    const tag = this.normalized();
    const ids = [...this.selected()];
    if (!tag || !ids.length || this.working()) return;
    // The company's own spelling, when the tag is already known.
    const spelled = this.vocabulary
      .items()
      .find((item) => sameTag(item.name, tag))?.name;
    const known = spelled ?? tag;
    this.working.set(true);
    const result = await changeTags(
      this.api.requestHeaders(),
      this.kind(),
      ids,
      {
        add: [known],
      },
    );
    this.working.set(false);
    if (result.kind !== 'changed') {
      this.failed.set(true);
      this.notice.set(this.t()(failures[result.kind] ?? 'bulkTagFailed'));
      return;
    }
    // A new tag joins the company's suggestions, as on a single record.
    if (!spelled && this.vocabulary.canDefine())
      await this.vocabulary.define(known);
    this.failed.set(false);
    this.notice.set('');
    this.tag.set('');
    toast.success(
      this.t()('bulkTagDone')
        .replace('{tag}', known)
        .replace('{count}', '' + result.tags.size),
    );
    this.changed.emit(result.tags);
  }
}
