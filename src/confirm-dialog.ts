import { Component, inject, output, signal, viewChild } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { ActionIcon, type ActionName } from './action-icon';
import { Preferences } from './preferences';

export interface Confirmation<T> {
  readonly value: T;
  readonly title: string;
  readonly text: string;
  readonly action: string;
  readonly icon: ActionName;
  readonly destructive?: boolean;
}

/** Asks once before a step that takes effect at once. `ask` opens it;
 * `confirmed` carries the value back. */
@Component({
  selector: 'nabs-confirm-dialog',
  imports: [ActionIcon, HlmButtonImports, HlmDialogImports],
  template: `
    <hlm-dialog #dialog (closed)="question.set(null)">
      <hlm-dialog-content
        *hlmDialogPortal="let ctx"
        class="sm:max-w-md"
        [closeLabel]="t()('shellClose')"
      >
        @if (question(); as asked) {
          <hlm-dialog-header>
            <h2 hlmDialogTitle>{{ asked.title }}</h2>
            <p hlmDialogDescription>{{ asked.text }}</p>
          </hlm-dialog-header>
          <hlm-dialog-footer>
            <button
              hlmBtn
              variant="outline"
              type="button"
              (click)="ctx.close()"
            >
              <nabs-action-icon action="cancel" />
              {{ t()('cancel') }}
            </button>
            <button
              hlmBtn
              type="button"
              [variant]="asked.destructive ? 'destructive' : 'default'"
              (click)="confirmed.emit(asked.value); ctx.close()"
            >
              <nabs-action-icon [action]="asked.icon" />
              {{ asked.action }}
            </button>
          </hlm-dialog-footer>
        }
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class ConfirmDialog<T> {
  protected readonly t = inject(Preferences).t;
  private readonly dialog = viewChild.required(HlmDialog);
  protected readonly question = signal<Confirmation<T> | null>(null);
  readonly confirmed = output<T>();

  ask(question: Confirmation<T>) {
    this.question.set(question);
    this.dialog().open();
  }
}
