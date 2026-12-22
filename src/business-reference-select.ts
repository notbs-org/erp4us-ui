import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { Component, ElementRef, input, output, viewChild } from '@angular/core';
import { type FormControl, ReactiveFormsModule } from '@angular/forms';

interface BusinessReference {
  readonly id: string;
  readonly code: string;
  readonly name?: string;
}

@Component({
  selector: 'nabs-business-reference-choices',
  imports: [HlmButton],
  template: `
    @if (options().length) {
      <ul role="list">
        @for (option of options(); track option.id) {
          <li>
            <button
              hlmBtn
              variant="outline"
              size="sm"
              type="button"
              (click)="selected.emit(option)"
              [disabled]="disabled()"
            >
              <bdi>{{
                option.name ? option.code + ' · ' + option.name : option.code
              }}</bdi>
            </button>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    ul {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      padding: 0;
      list-style: none;
    }
    li,
    button {
      max-inline-size: 100%;
    }
    button {
      overflow-wrap: anywhere;
      text-align: start;
    }
  `,
})
export class BusinessReferenceChoices<T extends BusinessReference> {
  readonly options = input.required<readonly T[]>();
  readonly disabled = input(false);
  readonly selected = output<T>();
}

@Component({
  selector: 'nabs-business-reference-select',
  imports: [HlmLabel, HlmNativeSelectImports, ReactiveFormsModule],
  template: `
    <label hlmLabel class="mt-3 mb-1 first:mt-0" [for]="fieldId()">{{
      label()
    }}</label>
    <hlm-native-select
      #field
      [selectId]="fieldId()"
      [formControl]="control()"
      [required]="required()"
      [aria-invalid]="errorId() ? 'true' : null"
      [aria-describedby]="errorId()"
    >
      <option hlmNativeSelectOption value="">{{ placeholder() }}</option>
      @for (option of options(); track option.id) {
        <option hlmNativeSelectOption [value]="option.id">
          {{ option.name ? option.code + ' · ' + option.name : option.code }}
        </option>
      }
    </hlm-native-select>
  `,
  styles: `
    select {
      max-inline-size: 100%;
    }
  `,
})
export class BusinessReferenceSelect {
  private readonly field = viewChild.required('field', { read: ElementRef });
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly placeholder = input.required<string>();
  readonly options = input<readonly BusinessReference[]>([]);
  readonly required = input(false);
  readonly errorId = input<string | null>(null);

  focus() {
    this.field().nativeElement.querySelector('select')?.focus();
  }
}
