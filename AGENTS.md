# Working in the UI

The UI is the browser Workspace of Not Another Business System. Read the core
[AGENTS.md](https://github.com/notbs-org/core/blob/main/AGENTS.md) first; its rules apply here too.

- **API first.** The UI is one client of the services' published APIs, like the assistant and nabsctl.
  It never owns business rules, never grants authorization and never writes implicitly. If a screen
  needs something the API does not offer, change the owning service's contract first.
- **Keep it simple.** Spartan, plain wording, icons on buttons. Before adding a check, test, flag or
  setting, ask whether it can be left out. Show only what works.
- **Spartan first.** Reuse the [spartan/ui catalog](https://spartan.ng/components/), local Helm
  components in `libs/ui` and existing compositions before building a component. See the
  [design guide](docs/design/README.md).
- Strict TypeScript, Signals, Reactive Forms, translated labels (DE/EN), accessibility and the
  existing design tokens. Synthetic data only, no credentials. English project materials.
- Use the [mock-first sandbox](README.md#mock-first-ui-development) for local work and attach
  screenshots of visible changes to the PR.

Fixed UI rules:

- One search only: the central search at the top. Pages have no search fields, find buttons or term inputs; a list page lends the central search its context (`PageSearch`).
- No links to issues, PRs or requirements in the software, and no "not available" placeholders: show only what works; when something is unavailable at runtime, say in plain words what the operator can do.
- One sidebar on the left: modules, and the active module's sub-areas below it as text entries. Sub-areas go there under their module, never as page tabs; tabs are only for 2–4 views of one record. Collapsed, the sidebar is an icon rail whose modules open their sub-areas in a popover (click, touch, keyboard); phones open the same tree from the Menu button in a drawer over the content (backdrop, Escape and navigation close it; focus returns to Menu).
- A slim breadcrumb bar (about 30 px) is fixed below the header with the full path, every part but the last a link; the page heading holds only title, subtitle and actions. On record pages the slim horizontal process bar (about 40 px) stays below it while the body scrolls; the vertical work steps scroll with the content. Sticky bars must not cover anchors or focus (scroll padding).
- Use icons for sidebar modules, the two process bars and action controls. Sub-areas, breadcrumbs and tabs are text only, optionally with a count. Keep running text and data cells free of decoration.
- One contextual primary action, outlined secondary actions and a three-dot disclosure for infrequent commands. Use the shared Lucide mapping in `src/action-icon.ts`. Keep translated labels; compact row actions may use just the symbol with a translated accessible name and tooltip.
- Each message has one place by reach: record state inline (plus a warning mark on its vertical step), system-wide in one slim banner below the header, your own action as a toast, events elsewhere or later as notifications that link to the record.


Run focused local checks from [DEVELOPMENT.md](DEVELOPMENT.md#standalone-local-checks); CI covers the rest.
Small, focused PRs. User-visible changes get one line `Changelog: <one plain sentence>` in the PR body; the platform's release notes collect these lines.

## Product principles

[Manifest](https://github.com/notbs-org/.github/blob/main/MANIFESTO.md) · [Vision](https://github.com/notbs-org/.github/blob/main/VISION.md) · [English manifesto](https://github.com/notbs-org/.github/blob/main/MANIFESTO.en.md) · [English vision](https://github.com/notbs-org/.github/blob/main/VISION.en.md)

Start with the decision on the order. Can someone see which part is missing, verify the source and open the next permitted action without retyping an order number? Keep the direct route usable without AI.
