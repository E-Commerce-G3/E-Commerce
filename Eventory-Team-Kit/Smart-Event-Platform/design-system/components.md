# Eventory shared UI components (redesign v2)

Owner: Agent A (for Ghaith, P2). Folder: `src/app/shared/ui/`. Import from `src/app/shared/ui` (barrel `index.ts`).
They're standalone, presentational-only components: no services, no data fetching, no business logic. Pages pass in data they already have and keep their own logic. Styling uses the tokens in `design-system/tokens.css` and the classes in `ui.css`.

Rule for everyone: **redesign only, nothing new.** A component never adds a feature a page didn't have. A page uses only the parts its current features need.

---

## `<ui-icon name="..." [size]="20">`
Inline SVG line icons (2px stroke, currentColor).
- `name`: `equipment | services | venues | catering | companies | search | filter | heart | share | star | close | chevron-left | chevron-right | chevron-down | plus | minus | trash | cart | user | menu | check | truck | calendar | location | grid | photo | sparkles | shield | clock | tag | building | party | ring | mic | cap | cake | arrow-right | info | alert | edit | eye | download | upload | list | home | box | chart | users | settings | logout | bell | message`
- `size`: px, default 20.

## `<ui-photo [src]="url" [alt]="text" [ratio]="'4/3'" [label]="name">`
An image with a designed fallback. With no `src`, or when the image fails to load, it shows a Soft Cloud panel with a photo icon and the first letter of `label`, never a blank grey box.
- `ratio`: CSS aspect-ratio string, default `'4/3'`. `'auto'` fills the parent.
- `rounded`: boolean, default true (`--radius-lg`).

## `<ui-listing-card>`
An Airbnb photo-first card. The whole card is one link.
```
┌──────────────┐
│   photo 4:3  │  badge top-left (optional)
└──────────────┘
Title ............ ★ 4.8
Subtitle (company · city)
Meta line (optional, muted)
**Price** / day · Buy 17 JOD
```
Inputs:
- `link`: router commands array, for example `['/products', id]` (required).
- `image`: string | null.
- `title`: string (required).
- `subtitle`, `meta`: optional strings.
- `rating`: number | null.
- `badge`: string, optional.
- `price`: preformatted string, for example `p.salePrice | money`.
- `priceSuffix`: for example `'/ day'`.
- `priceNote`: for example `'Buy 17 JOD'`.
- `unavailable`: boolean (shows a muted "Unavailable right now" line).

## `<ui-category-rail [items]="items" [active]="key" (select)="...">`
The sticky horizontal icon rail under the header (Airbnb category bar). Each item shows an icon above its label, with an active 2px ink underline. It scrolls horizontally, and arrow buttons appear when it overflows.
- `items`: `{ key: string; label: string; icon: IconName; link?: any[] }[]`. With `link`, an item is a routerLink. Without one, it emits `select(key)`.
- `active`: the key of the active item.

## `<ui-section [title]="..." [subtitle]="..." [actionLabel]="..." [actionLink]="[...]">`
A section heading row: title (22px/600) and subtitle on the left, an optional "Show all ›" link on the right. Content is projected below.

## `<ui-scroller>`
A horizontal row of projected children with snap scrolling and circular prev/next buttons on desktop. Used for curated rows ("Venues in Amman"). Children set their own width (cards in a scroller get `inline-size: 280px` from the component).

## `<ui-photo-mosaic [images]="urls" [label]="title">`
For detail pages: one large photo and up to four small ones in a 2×2 grid on the right (Airbnb). With one image, a single wide photo. With none, a designed placeholder. Rounded outer corners only (`--radius-xl`). On mobile, one photo with a "1 / n" counter.

## `<ui-reserve-card>`
The sticky right-rail booking or buy panel (the `--elev-raised` shadow, `--radius-xl`).
- Slots:
  - `[reservePrice]`: the price header, for example **2.3 JOD** / day.
  - Default content: the fields (offer switch, dates, quantity).
  - `[reserveBreakdown]`: the breakdown rows.
  - `[reserveActions]`: the buttons.
- Input `note`: the small line under the actions, for example "You won't be charged yet".
- On mobile (< 1024px) the card stays inline in the page flow. Pair it with `<ui-sticky-bar>` for the bottom bar.

## `<ui-sticky-bar>`
A mobile-only bar fixed to the bottom (hidden ≥ 1024px). Left slot `[barInfo]` for the price, and projected actions on the right. It adds bottom padding to the page so content isn't covered.

## `<ui-sheet [open]="bool" [title]="..." (closed)="...">`
A modal: centred dialog on desktop, bottom sheet on mobile. Header with a close button and the title. Default slot is the body, `[sheetFoot]` the sticky footer. Esc and the backdrop close it. Body scroll locks while it's open.
- `size`: `'md' | 'lg'`, default `'md'`.

## `<ui-empty-state [icon]="..." [title]="..." [text]="...">`
Centred: a large icon in a soft circle, the title, the text, and projected actions.

## `<ui-skeleton-grid [count]="8" [variant]="'card' | 'row'">`
Loading placeholders: cards (4:3 photo + 2 lines) in `.grid-listings`, or table-style rows.

## `<ui-highlights [items]="[{icon, title, text}]">`
A row or list of icon + title + one-line text (Airbnb "highlights" under the title on detail pages). Show only real facts the page already knows.

## `<ui-rating-summary [average]="4.8" [count]="12" [bars]="[5,4,3,2,1 counts]">`
A big average with star and count, plus five bars. Use it only where the page already has reviews.

## `<ui-page-header [title]="..." [description]="...">`
For dashboards and app pages: title (28px/700), a one-line description, and projected actions on the right (primary action). Use `[headerMeta]` for a breadcrumb or back link above the title.

## `<ui-stat [label]="..." [value]="..." [hint]="..." [icon]="...">`
A KPI tile for dashboards.

## `<ui-steps [steps]="['Cart','Details','Payment']" [current]="1">`
Checkout or booking progress: numbered dots and labels, done steps get a check.

---

## Page shell conventions (CSS in `ui.css`)
- `.page` (max 1280px, gutters) for most pages. `.page-wide` (max 1760px) for browse grids.
- `.detail-layout`: two columns, content `1fr` and rail `380px`, with a 96px gap at ≥ 1024px. The rail is `position: sticky; top: calc(var(--header-h) + 24px)`.
- `.grid-listings`: 1 → 2 → 3 → 4 → 5 columns at 0 / 560 / 900 / 1200 / 1600px.
- Sections on detail pages: `.detail-section` (32px padding-block, hairline top border).
- Lists of label/value: `.kv`. Tables: `.table-wrap > table.table`.
