import { Component, inject, input, model } from '@angular/core';
import { RouterLink, type Params } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { ActionIcon, type ActionName } from './action-icon';
import { Preferences } from './preferences';
import { Feedback } from './ui';

/** The action bar of a create page: the primary submit, "Create and next"
 * where it makes sense, the message about this save and Cancel. It sits in
 * the page's form; the page gives it the class `action-bar`. */
@Component({
  selector: 'nabs-new-actions',
  imports: [ActionIcon, Feedback, HlmButton, RouterLink],
  template: `
    <button
      hlmBtn
      type="submit"
      [disabled]="busy()"
      (click)="andNext.set(false)"
    >
      <nabs-action-icon [action]="icon()" />
      {{ label() }}
    </button>
    @if (withNext()) {
      <button
        hlmBtn
        variant="outline"
        type="submit"
        [disabled]="busy()"
        (click)="andNext.set(true)"
      >
        <nabs-action-icon action="create" />
        {{ t()('articleNewCreateNext') }}
      </button>
    }
    <nabs-feedback
      [tone]="busy() ? 'neutral' : 'error'"
      [message]="message()"
    />
    <ng-content />
    <a
      hlmBtn
      variant="outline"
      class="cancel"
      [routerLink]="cancelRoute()"
      [queryParams]="cancelQuery()"
      ><nabs-action-icon action="cancel" />{{ t()('cancel') }}</a
    >
  `,
  styles: `
    .cancel {
      margin-inline-start: auto;
    }
  `,
})
export class NewRecordActions {
  protected readonly t = inject(Preferences).t;
  readonly label = input.required<string>();
  readonly icon = input<ActionName>('create');
  readonly busy = input(false);
  readonly message = input<string>('');
  readonly cancelRoute = input.required<string | readonly unknown[]>();
  readonly cancelQuery = input<Params | null>();
  /** Offers "Create and next"; `andNext` says which button was used. */
  readonly withNext = input(false);
  readonly andNext = model(false);
}
