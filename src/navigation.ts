import { Injectable, InjectionToken, signal, type Type } from '@angular/core';
import type { Message } from './messages';

export interface Access {
  readonly installed: ReadonlySet<string>;
  readonly enabled: ReadonlySet<string>;
  readonly permissions: ReadonlySet<string>;
  /** What the company has switched on, e.g. `assembly`. */
  readonly features?: ReadonlySet<string>;
}
interface Restricted {
  readonly permissions?: readonly string[];
  readonly anyPermission?: readonly string[];
  /** Shown only while the company has this switched on. */
  readonly feature?: string;
}
interface Entry extends Restricted {
  readonly id: string;
  readonly label: Message;
  readonly route: string;
  readonly children?: readonly Entry[];
}
export interface ModuleManifest extends Restricted {
  readonly schemaVersion: 1;
  readonly section: 'workspace' | 'operations' | 'support';
  readonly id: string;
  readonly label: Message;
  readonly icon: Type<unknown>;
  readonly route: string;
  readonly groups: readonly {
    readonly id: string;
    readonly label: Message;
    readonly entries: readonly Entry[];
  }[];
}
export interface PanelRegistration extends Restricted {
  readonly id: string;
  readonly title: Message;
  readonly component: Type<unknown>;
}
export interface ShellRegistration {
  readonly modules: readonly ModuleManifest[];
  readonly panels: readonly PanelRegistration[];
  readonly access: Access;
  readonly localSetup: boolean;
}
export const SHELL_REGISTRATION = new InjectionToken<ShellRegistration>(
  'shell registration',
);

export function permits(access: Access, item: Restricted): boolean {
  return (
    (item.permissions?.every((grant) => access.permissions.has(grant)) ??
      true) &&
    (item.anyPermission?.some((grant) => access.permissions.has(grant)) ??
      true) &&
    (item.feature === undefined || !!access.features?.has(item.feature))
  );
}

function visibleEntries(entries: readonly Entry[], access: Access): Entry[] {
  return entries
    .filter((entry) => permits(access, entry))
    .map((entry) => ({
      ...entry,
      children: entry.children && visibleEntries(entry.children, access),
    }));
}

export function visibleModules(
  manifests: readonly ModuleManifest[],
  access: Access,
): ModuleManifest[] {
  return manifests.flatMap((module) => {
    if (
      !access.installed.has(module.id) ||
      !access.enabled.has(module.id) ||
      !permits(access, module)
    )
      return [];
    const groups = module.groups
      .map((group) => ({
        ...group,
        entries: visibleEntries(group.entries, access),
      }))
      .filter((group) => group.entries.length);
    // A module whose sub-areas are all hidden (own assembly switched off,
    // say) is not shown; a module without sub-areas stays.
    return groups.length || !module.groups.length
      ? [{ ...module, groups }]
      : [];
  });
}

/** The route part of the breadcrumb bar: the current page's module, then its
 * nav entries down to the active one. The shell sets it on navigation. */
@Injectable({ providedIn: 'root' })
export class CurrentModule {
  readonly trail = signal<
    readonly { readonly label: Message; readonly route: string }[]
  >([]);
}
