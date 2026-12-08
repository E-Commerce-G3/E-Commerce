# shared/ (shared folder)

Shared UI used by more than one member's pages. **Owner: Ghaith (P2)** — agreed by the team on 2026-12-08 (`AGENTS.md`). Use these in your pages; ask Ghaith for a new variant instead of restyling one inside a page.

| What | Where | How to use |
|---|---|---|
| Buttons, form fields, cards, sticky booking/rental side card, badges, alerts, text helpers | `styles/ui.css` (loaded globally from `src/styles.css`) | Add the class in your template: `class="btn btn-primary"`, `class="field"`, `class="card"`, `class="side-card"`, `class="badge badge-success"`, `class="alert alert-danger"`. The full list is at the top of the file. |
| Status badge for orders, rentals and bookings | `status-badge/status-badge.ts` | `<app-status-badge [status]="order.status" />` (add `kind="rental"` for rentals). Maps only the statuses in `docs/shared-contracts.md`. |
| Logo | `logo/logo.ts`, files in `public/brand/` | `<app-logo />` or `<app-logo variant="mark" />`. |
| Layouts (navbar, footer, sidebars) | `src/app/layouts/` | Applied by the routes; pages render inside them. Don't add your own header. |
| Temporary assignment card | `page-placeholder/` | Delete it once no page uses it. |

The sticky header height is the CSS variable `--header-h`; use it for anything else that must stick below the header.
