<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://notbs.org/brand/horizontal-dark.svg">
  <img src="https://notbs.org/brand/horizontal-light.svg" alt="Not Another Business System" width="420">
</picture>

# Not Another Business System Workspace

The Angular workspace for [Not Another Business System](https://github.com/notbs-org/core). Use the assistant
to find records, ask questions and prepare actions. You review and confirm changes.

## Mock-first UI development

Use the runtime version in `.nvmrc`. From this directory:

```sh
npm ci
npm run start:mock
```

Open <http://127.0.0.1:4200/local-access>. The mock signs you in with synthetic data.
Try `motor` in the top search. Open **NovaMotion simulation** to change the scenario
or reset it. Changes are in memory. Stop with Ctrl+C.

For a purchasing walkthrough, choose `order-purchasing`. **Today** shows two
overdue orders and two awaiting confirmation. `PO-00000802` is in both lists.
Ask `Check supplier confirmation for PO-00000802` in the central search.
Compare the date, quantity and unit price. **Discard** leaves the order as it
was. **Confirm** updates it and refreshes both counts.

In `late-supplier`, the supplier confirmed the motor for SO-00000012's assembly
two days late. **Today** shows the order once, with the purchase order and the
assembly order as evidence. **Liefertermin vorschlagen** opens the order with the
later date; **Diesen Termin übernehmen** sets it and the exception is gone. Ask
`Können wir Auftrag 12 am Freitag liefern?` in the central search.

In `service-invoices`, a yearly maintenance contract is due: **Today** shows its
invoice. Issue it and open the invoice. **New invoice** bills a service without an
order; an article of goods is refused.

`trading` is the same order in a company that has not switched own assembly on:
nothing of assembly shows. Switch it on under **Administration → Companies**.

In `stock-runs`, open **Warehouses** and select `WORKSHOP`. In the layout,
edit `CELL-01` to change or clear the capacity. An empty limit means no limit
was set. Usage requires permission to read the stock directory.

## UI patterns

Use the [Workspace patterns](docs/design/README.md), including
[Spartan first](docs/design/README.md#spartan-first) and the
[shared Angular components](DEVELOPMENT.md#ui-patterns). Keep direct routes
available without the assistant. The owning service verifies each action.

## Checks

```sh
npx prettier --check .
npm run lint
npm run typecheck:tests
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser tests use synthetic API fixtures and need no backend. CI runs the
same; see [Checks and CI](DEVELOPMENT.md#checks-and-ci). Use
[Platform](https://github.com/notbs-org/platform) for a working stack with the
business services.

See [Using Not Another Business System](https://notbs.org/docs/using-nabs/),
[Workspace patterns](docs/design/README.md)
and [Contributing](CONTRIBUTING.md).
