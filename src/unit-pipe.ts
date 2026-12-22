import { inject, Pipe, type PipeTransform } from '@angular/core';
import { Preferences } from './preferences';
import { unitName } from './values';

/** A unit code the way the reader writes it: `EA` is `Stück` in German. */
// Impure: the language can change while the page is open.
@Pipe({ name: 'nabsUnit', pure: false })
export class UnitPipe implements PipeTransform {
  private readonly locale = inject(Preferences).locale;
  transform(unit: string): string {
    return unitName(this.locale(), unit);
  }
}
