# Workspace development reference

The Angular workspace of [Not Another Business System](https://notbs.org), including navigation, user-facing business workflows, design system, localization and browser tests. Business data, authorization and business rules remain owned by backend services; the browser consumes their published contracts and must not invent domain behavior.

Start with the [quick start](README.md) and the
[Workspace patterns](docs/design/README.md). What the screens do is described in
[Using Not Another Business System](https://notbs.org/docs/using-nabs/), what a
service offers in its contract in [core](https://github.com/notbs-org/core). Use
synthetic data and a disposable local environment.

## Repository map

- [core](https://github.com/notbs-org/core): business services, domain contracts, architecture, requirements and central roadmap.
- [sdk](https://github.com/notbs-org/sdk): technical messaging/identity libraries and shared protocol compatibility; not a direct Angular dependency.
- [platform](https://github.com/notbs-org/platform): installation, runtime orchestration, cross-service integration and lifecycle tooling.
- [Project website](https://notbs.org).

## Mock-first UI development

Use the real Angular application with the development-only, in-memory NovaMotion
simulator for local feature work and visual review:

```sh
npm ci --cache "$TMPDIR/npm-cache"
npm run start:mock
```

Open `http://127.0.0.1:4200/local-access` to start the mock sign-in.
The simulated provider completes the existing callback without an account or
password. The **NovaMotion simulation** link opens the scenario controls. Select
a scenario and choose **Apply and reset** to reseed records; then repeat the
read or reload the page. Stop the server with Ctrl+C.

Access tokens stay in memory. After a reload in the same tab, the Workspace
asks the provider for a silent sign-in (`prompt=none`) and returns to the same
page while the provider session lasts; otherwise it returns signed out. Only a
non-secret, tab-scoped hint is kept in `sessionStorage`. Signing out, the access
page and a bookmark opened in a new tab never sign in silently.

Try `motor`, `Find sales orders SO-00000001`, `Which items have fewer than 10
pieces available?`, **Purchase orders**, switching companies and opening and
closing the assistant. The assistant fixture answers its example question
about Articles containing `motor`; it makes no model calls. Rename an Article
to exercise a reversible, in-memory write. Scenarios include an empty data set,
800 ms latency on owner requests, denial, write conflict and unavailability. Unknown or unsupported operations return an explicit error. Quotation
`SQ-00000005` has several lines with line and document discounts and opens a
synthetic PDF; edit a draft quotation line by line. Open
**Notifications** to see synthetic record notices, advance your personal
state and open the record. Enter `Find BOMs packaging` and open `NM-PACKER/A` to review the design
hierarchy, gross totals and usage paths. Open **Administration → AI & Models** to try saving or disabling assistant
routes in memory. The `model-review` scenario retains a retired saved profile
with routing off, so you can review it and choose a compatible replacement. Order `SO-00000009` shipped in full: its **Supply** panel reads **Fulfilled**
with the ordered and shipped quantities. Send its order confirmation or its
delivery note to the customer; the mail and the customer's order show as the
conversation at the order. The `sales-role` scenario signs in with the
standard sales role only, which quotes catalog articles by article number. In `article-versions`, open `NM-ENDPLATE` and switch between **Versions**
and **History**. History shows the inspection hold and its resolution, not
the draft design change. Hide **Drawing** in the version list to check that
**Release** stays on the draft row. Open `NM-MOTOR-48` from **Articles** and select **Files**: it shows a
synthetic datasheet and a test log that is also linked to `NM-MOTOR-24`. Drop
synthetic files to publish them, add a version, edit details or link a document
to another Article. Enter `Find documents` or open **Documents** to filter all
readable documents. Purchase order `PO-00000001` and its supplier show a
synthetic order confirmation e-mail, offered only as a download; the simulated
user may read but not attach there. Publishing, links and downloads use
in-memory data in this simulator. Select **partial-fulfillment** in **NovaMotion simulation**, apply the reset,
return to Workspace and sign in. Select **kanban** to operate the managed ferrule replenishment point. Open its link in the scenario controls, sign in, and review an empty-container
signal. Then select both current bin snapshots and post the reviewed refill. Select **assembly** to rehearse own assembly to order: open `SO-00000012` from the scenario controls, create its assembly order, report what the reserved components allow (one spring is missing for the second machine) and ship it with the proposed serial numbers. Select **stock-runs** to rehearse standalone production from released BOMs. In the same scenario, open the **WORKSHOP** warehouse and use **Stock counts**
to count `RAW-BAR` at `CELL-01`: the count records no stock, and a discrepancy
is posted only as a separate, reviewed adjustment.

Open `NM-MOTOR-24` from **Articles** and choose **Key figures** at the right edge
to see how its purchase price developed over the past year.

Open **Finance → Open items** for receivables and payables with their
aging, and **Export for the tax advisor** to export last month: that period
was exported before, so choose whether only new invoices or all of them are
exported again, then download the synthetic ZIP or CSV. Nothing is booked.

The simulator uses the [pinned owner contracts](https://github.com/notbs-org/core/tree/caeac7e205d9995e9ab44654e4de652f9b8eba4c/contracts/openapi),
the [assistant wire format](https://github.com/notbs-org/core/blob/c0bc426ca01952733c1ad91529abfbee16a58698/docs/development/workspace-intent-pilot.md#model-assisted-read-only-assistant-assistant_v1-516)
and the [Registry notification contract](https://github.com/notbs-org/core/blob/151c6af6b83309039ddabef34b4cb0245cc50cf9/contracts/openapi/registry-workspace-notifications-v1.yaml).
Its isolated build configuration is used only by `start:mock`; standard
`npm start`, `npm run build` and the static image retain the real integration
profiles. Mock behavior establishes UI presentation and interaction only.

For the shared header and reference views, run the focused browser fixtures:

```sh
npx playwright install chromium
npm run test:e2e -- tests/shell.spec.ts tests/shell-health.spec.ts tests/workspace-goal.spec.ts tests/workspace-assistant.spec.ts tests/article-catalog.spec.ts tests/sales-table.spec.ts
```

Stop `start:mock` first: these tests use their own Playwright scenarios on the
standard application profile.

## Checks and CI

Use Node from `.nvmrc`. From this repository root:

```sh
npm ci
npx prettier --check .
npm run lint
npm run typecheck:tests
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser tests start `npm start` and answer every API call with synthetic
fixtures; they need no backend. `tests/mock-contracts.spec.ts` walks the mock
sandbox and checks each successful answer against the services' contracts in
`tests/contracts`. After a contract change in core, copy them again with
`node scripts/sync-contracts.mjs <core checkout>` and fix the sandbox.

[UI CI](.github/workflows/ci.yml) runs the same on pull requests and `main`:
`checks` (format, lint, typecheck, build) and `e2e` (the browser tests in three
shards). `quality-gate` passes when both pass. Integration with the published
backend images is tested in [Platform](https://github.com/notbs-org/platform),
which runs its stack test against the images pinned in its `images.lock`. For a
working stack with the business services, use Platform and run `npm start`
here; the development proxy targets loopback only.

## Runtime image (Linux amd64)

The [Dockerfile](Dockerfile) builds Angular with the Node pin and `npm ci`; only browser build output and the nginx configuration are added to the non-root runtime. `/healthz` checks the UI listener; check each backend owner separately. The [Compose service](runtime/compose.yaml) publishes HTTP on `127.0.0.1:4200`, uses a read-only filesystem with temporary scratch space, and expects these owner DNS names and ports on its Compose network:

| Same-origin API                                                     | Upstream             |
| ------------------------------------------------------------------- | -------------------- |
| `/v1/admin/**`                                                      | `diagnostics:8091`   |
| `/v1/sales/**`                                                      | `sales:8092`         |
| `/v1/inventory/**`                                                  | `inventory:8093`     |
| `/v1/procurement/**`, `/v2/procurement/**`                          | `procurement:8094`   |
| `/v1/manufacturing/**`                                              | `manufacturing:8090` |
| `/v1/documents/**`                                                  | `documents:8100`     |
| Other `/v1/**`, including `/v1/session` and `/v1/classification/**` | `master-data:8080`   |

Methods, paths, query strings and bearer headers go to the owners. Other versioned API paths return 404. Deep links and `/auth/callback` load the Angular shell; missing assets and owner errors retain their HTTP status.

For sign-in, add [the OIDC overlay](runtime/compose.oidc.yaml) and set `NABS_UI_PUBLIC_OIDC_FILE` to the absolute path of the administrator-owned public JSON file, for example `{"issuer":"https://127.0.0.1:9443/realms/nabs-preview","clientId":"nabs-workspace"}`. The mount is read-only and the response is non-cacheable. Leave the overlay out for a 404 and no OIDC sign-in. Never mount the identity configuration directory, private keys or credentials.

**Every green `main` commit is published.** After **UI CI** succeeds for a push to `main`, [Publish workspace UI image](.github/workflows/publish-workspace-ui.yml) builds that exact commit, scans it for fixable HIGH and CRITICAL findings and pushes `ghcr.io/notbs-org/workspace-ui:<commit SHA>` with a build provenance attestation. The job summary and the `workspace-ui-image-<SHA>` artifact (`images.lock`, `images.json`) record the digest and the passing CI run. Pull requests and failed runs never publish. Platform pins the digest in its `images.lock` and runs its own stack test before merging.

## Building blocks for records

- **Documents:** `nabs-business-documents` is the documents section of every
  record. The page passes the record's kind and ID; the component reads,
  uploads, versions and links through Documents. A kind is registered once in
  [`src/document-types.ts`](src/document-types.ts), with the grants its owner
  asks for. Files are verified by size and SHA-256; only pictures and plain
  text are shown, everything else is a download.
- **Order flow and record files:** `nabs-board` (`src/record-board.ts`),
  `nabs-timeline` (`src/record-timeline.ts`) and `nabs-record-file`
  (`src/record-file.ts`) show the stages, timeline and facts the owning service
  reports; `src/record-file-api.ts` holds the decoders. Another area adds an
  adapter like `src/sales-order-flow.ts` and its keys in `src/record-texts.ts`,
  not new components.
- **Administration:** see [Administration](docs/administration-workspace.md).
  The screens show what the services report; an area without an answer says so
  and shows no placeholder values.
- **Writes:** every write carries a command ID and the revision the user saw. A
  retry after a lost answer reuses both, so nothing is applied twice; a
  conflict reads the record again.

## Settings in `demo-oidc.json`

The public sign-in file is served at `/demo-oidc.json`. Besides `issuer`,
`clientId` and `workspaceOrigin`, an installation can set:

| Setting              | Effect                                                              |
| -------------------- | ------------------------------------------------------------------- |
| `workspaceAssistant` | The assistant answers questions and prepares work                   |
| `workspaceAttention` | Purchase orders without a confirmation have their own view and link |
| `workspaceDemo`      | Demo flows may fill in and save by themselves                       |

These work only on the local development address `http://127.0.0.1:4200`; an
HTTPS installation with one of them offers no sign-in:

| Setting                                                                                                            | Effect                                                                    |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `supplierQuoteDrafts`, `supplierQuoteReviewedSave`, `supplierQuoteConfiguredUnits`, `supplierQuoteModelAssistance` | Review a supplier quote and save it as a draft (`/supplier-quote-drafts`) |

## UI patterns

Follow [Spartan first](docs/design/README.md#spartan-first) for new and changed UI. Check the [component catalog](https://spartan.ng/components/) and `libs/ui` before creating controls. Replace equivalent custom implementations incrementally as their workflows change.

| Pattern                        | Example                            | Usage                                                                                                                                                                                                                                               |
| ------------------------------ | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page frame                     | `/products`                        | Use `nabs-page-heading` with translated title, summary and typed breadcrumb keys (shown in the breadcrumb bar). Project toolbar links and buttons.                                                                                                  |
| Buttons, controls and fields   | `/sales/quotations`                | Use `hlmBtn` on native buttons and action links, default for the primary action and `variant="outline"` for secondary actions. Use Helm fields with labels, required state and error descriptions. Hide decorative icons from assistive technology. |
| Forms and sections             | `/products/new`                    | Use typed Reactive Forms, explicit fieldsets and legends. `nabs-feedback` provides a text status; return focus to the invalid field and preserve form data on service errors.                                                                       |
| Lookup, empty and error states | `/products` and `/products/:id`    | Use `nabs-section` and `nabs-feedback`. Treat unsupported lists differently from real empty results.                                                                                                                                                |
| Dense tables                   | `/sales/orders`                    | Use `nabs-record-list` with Helm Table, named column headers, sorting and responsive rows. For special table structures use Helm Table in `nabs-table-scroll` with an accessible name and row and column headers.                                   |
| Entity details                 | `/products/:id`                    | Use the page frame and an `nabs-section` with a definition list for read-only properties. Keep revision separate from the business identifier. Do not invent lifecycle or tabs when no service data supports them.                                  |
| Contextual panel               | **View help** in the Products area | Register an ID, localized title and approved component; choose it through route metadata. The panel stacks instead of overlaying small screens.                                                                                                     |

## Design and locale

Canonical assets and tokens live in [`public/brand`](public/brand). Inter and JetBrains Mono (SIL Open Font License) are bundled locally for the initial Latin locales. Site CSS may use the system fallback. Use `--ink`/`--muted` on surfaces, `--on-accent` on a primary fill, and `--edge-strong` for control boundaries. Don't use the decorative `--edge` as the only control boundary. The adjusted light primary and muted text improve contrast; semantic colors always accompany text or an accessible label. Breakpoints are 760px for navigation and 1080px for the contextual panel, expressed in media queries because CSS custom properties cannot be used there. Use logical properties and test long strings.

Keep new strings in the message file of their area (`src/*-messages.ts`); English is the source and fallback and German must provide the same keys. For new business formats pass the locale to `Intl`, with explicit currency and time zone where relevant; money and quantities are exact strings on the wire. Share only public resources with optional localization tooling. No translation or AI provider is used at runtime.

## Accessibility and layout tests

`tests/shell.spec.ts` checks the light workspace, scoped preferences, dark desktop and light mobile Article pages, and the mobile notification drawer with axe, keyboard focus, reflow and access to the footer after the content. These are synthetic browser fixtures without pixel baselines; review visual changes with running screenshots in the PR. Automated rules do not certify WCAG conformance.

## Contributing and license

Follow [AGENTS.md](AGENTS.md), [CONTRIBUTING.md](CONTRIBUTING.md) and [GOVERNANCE.md](GOVERNANCE.md), including the DCO and required CI gates. Use [the central issue tracker](https://github.com/notbs-org/core/issues) for strategic requirements and link component implementation issues. Code is licensed under [Apache-2.0](LICENSE); bundled assets retain their respective notices and licenses. Report vulnerabilities according to [SECURITY.md](SECURITY.md).
