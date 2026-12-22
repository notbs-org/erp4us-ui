// Synthetic release data for the footer's version panel (no real installation).
export const releasePath = '/release.json';

const release = '2026.12.15.2';
export const releaseBody = { release };

const commit = (digit) => digit.repeat(40);

/** The #307 fields of GET /v1/admin/service-releases. */
export const releaseFields = {
  release,
  host: {
    disk_free_bytes: 182_000_000_000,
    disk_total_bytes: 250_000_000_000,
    memory_available_bytes: 9_400_000_000,
    memory_total_bytes: 16_000_000_000,
    last_backup_at_unix_ms: Date.now() - 86_400_000,
  },
  available_release: '2026.12.16.1',
  whats_new: [
    {
      release: '2026.12.16.1',
      changes: [
        {
          group: 'sales',
          text: 'Orders can cancel the open rest after a partial delivery.',
        },
        { group: 'ui', text: 'Lists remember their sort order.' },
      ],
    },
    { release, changes: [] },
  ],
  components: [
    { id: 'keycloak', version: '26.8.2' },
    { id: 'mongodb', version: '8.0.38' },
    { id: 'nats', version: '2.12.15' },
  ],
  builds: [
    ['diagnostics', '3', '2026-12-15T08:12:00Z'],
    ['master-data', '3', '2026-12-15T08:12:00Z'],
    ['registry', '3', '2026-12-15T08:12:00Z'],
    ['documents', '3', '2026-12-15T08:12:00Z'],
    ['sales', '7', '2026-12-16T10:40:00Z'],
    ['inventory', '5', '2026-12-14T16:05:00Z'],
  ].map(([service, digit, built_at]) => ({
    service,
    commit: commit(digit),
    built_at,
  })),
};
