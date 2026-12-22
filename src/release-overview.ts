// Parses what Diagnostics reports in GET /v1/admin/service-releases for the
// footer's version panel, and the build files the workspace serves.

export interface Build {
  service: string;
  commit: string | null;
  builtAt: string | null;
}

export interface Change {
  group: string;
  text: string;
}

/** Bytes and a time; a value the server could not read is null. */
export interface HostFigures {
  diskFree: number | null;
  diskTotal: number | null;
  memoryAvailable: number | null;
  memoryTotal: number | null;
  lastBackupAt: number | null;
}

/** What Diagnostics reports in GET /v1/admin/service-releases. */
export interface ReleaseOverview {
  release: string | null;
  availableRelease: string | null;
  builds: Build[];
  differs: string[];
  components: { id: string; version: string }[];
  /** What the host agent measures on the server; null when it does not tell. */
  host: HostFigures | null;
  whatsNew: { release: string; changes: Change[] }[];
}

const RELEASE = /^\d{4}\.\d{1,2}\.\d{1,2}\.\d{1,4}$/;
const ID = /^[a-z][a-z0-9-]{0,62}$/;
const COMMIT = /^[0-9a-f]{40}$/;
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const TEXT = /^[^\p{Cc}]{1,300}$/u;

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function text(value: unknown, pattern: RegExp): string | null {
  return typeof value === 'string' && pattern.test(value) ? value : null;
}

function hostFigures(value: unknown): HostFigures | null {
  const host = record(value);
  if (!host) return null;
  const number = (name: string) =>
    Number.isSafeInteger(host[name]) && (host[name] as number) >= 0
      ? (host[name] as number)
      : null;
  return {
    diskFree: number('disk_free_bytes'),
    diskTotal: number('disk_total_bytes'),
    memoryAvailable: number('memory_available_bytes'),
    memoryTotal: number('memory_total_bytes'),
    lastBackupAt: number('last_backup_at_unix_ms'),
  };
}

function list<T>(value: unknown, read: (item: unknown) => T | null): T[] {
  return Array.isArray(value)
    ? value.slice(0, 100).flatMap((item) => read(item) ?? [])
    : [];
}

export function releaseName(value: unknown): string | null {
  return text(record(value)?.['release'], RELEASE);
}

export function uiBuild(value: unknown): Build | null {
  const body = record(value);
  return body
    ? {
        service: 'ui',
        commit: text(body['git_sha'], COMMIT),
        builtAt: text(body['built_at'], TIME),
      }
    : null;
}

export function releaseOverview(value: unknown): ReleaseOverview | null {
  const body = record(value);
  if (!body || !Array.isArray(body['services'])) return null;
  return {
    release: text(body['release'], RELEASE),
    availableRelease: text(body['available_release'], RELEASE),
    builds: list(body['builds'], (item) => {
      const build = record(item);
      const service = text(build?.['service'], ID);
      return service
        ? {
            service,
            commit: text(build?.['commit'], COMMIT),
            builtAt: text(build?.['built_at'], TIME),
          }
        : null;
    }),
    differs: list(body['services'], (item) => {
      const row = record(item);
      return row?.['differs_from_release'] === true
        ? text(row['service_id'], ID)
        : null;
    }),
    components: list(body['components'], (item) => {
      const component = record(item);
      const id = text(component?.['id'], ID);
      const version = text(component?.['version'], /^[0-9A-Za-z.+-]{1,64}$/);
      return id && version ? { id, version } : null;
    }),
    host: hostFigures(body['host']),
    whatsNew: list(body['whats_new'], (item) => {
      const notes = record(item);
      const release = text(notes?.['release'], RELEASE);
      return release
        ? {
            release,
            changes: list(notes?.['changes'], (entry) => {
              const change = record(entry);
              const group = text(change?.['group'], ID);
              const line = text(change?.['text'], TEXT);
              return group && line ? { group, text: line } : null;
            }),
          }
        : null;
    }),
  };
}
