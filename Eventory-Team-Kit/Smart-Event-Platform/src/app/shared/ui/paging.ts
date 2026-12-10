// Shared ways to show long lists (owner: Ghaith, P2; added 2026-12-09). One pattern per context:
//  - Public grids (products, services, venues, catering, companies, search): show a first batch,
//    then a "Show more" button that adds the next batch under it. <ui-load-more> + growingList().
//  - Portal tables (company, provider, delivery, admin): fixed pages with arrow buttons and
//    "1–10 of 42". <ui-pager> + pagedList().
// Both go back to the start when the list itself changes (a filter, tab or search changed).
import { ChangeDetectionStrategy, Component, Signal, computed, input, linkedSignal, output } from '@angular/core';
import { UiIcon } from './icon';

export interface GrowingList<T> {
  /** Items to render now. */
  readonly items: Signal<readonly T[]>;
  readonly shown: Signal<number>;
  readonly total: Signal<number>;
  readonly hasMore: Signal<boolean>;
  more(): void;
}

/** A list that shows `step` items and grows by `step` each time `more()` runs. */
export function growingList<T>(source: Signal<readonly T[]>, step = 12): GrowingList<T> {
  const limit = linkedSignal({ source, computation: () => step });
  const total = computed(() => source().length);
  return {
    items: computed(() => source().slice(0, limit())),
    shown: computed(() => Math.min(limit(), total())),
    total,
    hasMore: computed(() => limit() < total()),
    more: () => limit.update((n) => n + step),
  };
}

export interface PagedList<T> {
  readonly items: Signal<readonly T[]>;
  readonly page: Signal<number>;
  readonly pageCount: Signal<number>;
  readonly from: Signal<number>;
  readonly to: Signal<number>;
  readonly total: Signal<number>;
  go(page: number): void;
}

/** A list cut into pages of `size` rows. */
export function pagedList<T>(source: Signal<readonly T[]>, size = 10): PagedList<T> {
  const page = linkedSignal({ source, computation: () => 1 });
  const total = computed(() => source().length);
  const pageCount = computed(() => Math.max(1, Math.ceil(total() / size)));
  const current = computed(() => Math.min(page(), pageCount()));
  return {
    items: computed(() => source().slice((current() - 1) * size, current() * size)),
    page: current,
    pageCount,
    from: computed(() => (total() ? (current() - 1) * size + 1 : 0)),
    to: computed(() => Math.min(current() * size, total())),
    total,
    go: (p: number) => page.set(Math.min(Math.max(1, p), pageCount())),
  };
}

/** "Showing 12 of 40" with a progress line and a Show more button (public grids). */
@Component({
  selector: 'ui-load-more',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiIcon],
  host: { class: 'ui-load-more' },
  template: `
    @if (list().total() > 0) {
      <p class="count" aria-live="polite">Showing {{ list().shown() }} of {{ list().total() }} {{ noun() }}</p>
      <span class="bar" aria-hidden="true"><span [style.inline-size.%]="(list().shown() / list().total()) * 100"></span></span>
      @if (list().hasMore()) {
        <button type="button" class="btn btn-outline" (click)="list().more(); more.emit()">
          Show more <ui-icon name="chevron-down" [size]="18" />
        </button>
      }
    }
  `,
  styles: [`
    :host { display: grid; justify-items: center; gap: var(--space-3); margin-block-start: var(--space-10, 40px); }
    .count { margin: 0; color: var(--muted); font-size: var(--text-sm); }
    .bar { inline-size: min(240px, 100%); block-size: 3px; border-radius: 2px; background: var(--border); overflow: hidden; }
    .bar span { display: block; block-size: 100%; background: var(--accent); transition: inline-size var(--motion-base) var(--ease-standard); }
    .btn { min-block-size: 44px; padding-inline: var(--space-6); gap: var(--space-2); }
    @media (prefers-reduced-motion: reduce) { .bar span { transition: none; } }
  `],
})
export class UiLoadMore {
  readonly list = input.required<GrowingList<unknown>>();
  /** Plural word after the count: "products", "venues"... */
  readonly noun = input('items');
  readonly more = output<void>();
}

/** "1–10 of 42" with previous and next arrow buttons (portal tables). Hidden when one page is enough. */
@Component({
  selector: 'ui-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiIcon],
  host: { class: 'ui-pager' },
  template: `
    @if (list().pageCount() > 1) {
      <nav [attr.aria-label]="label()">
        <p class="range" aria-live="polite">{{ list().from() }}–{{ list().to() }} of {{ list().total() }}</p>
        <button type="button" class="btn-icon" aria-label="Previous page" [disabled]="list().page() === 1" (click)="list().go(list().page() - 1)">
          <ui-icon name="chevron-left" [size]="18" />
        </button>
        <span class="page">Page {{ list().page() }} of {{ list().pageCount() }}</span>
        <button type="button" class="btn-icon" aria-label="Next page" [disabled]="list().page() === list().pageCount()" (click)="list().go(list().page() + 1)">
          <ui-icon name="chevron-right" [size]="18" />
        </button>
      </nav>
    }
  `,
  styles: [`
    :host { display: block; }
    :host:empty { display: none; }
    nav { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--space-2); padding-block-start: var(--space-4); }
    .range { margin: 0 auto 0 0; color: var(--muted); font-size: var(--text-sm); }
    .page { min-inline-size: 96px; color: var(--fg); font-size: var(--text-sm); font-weight: 600; text-align: center; }
    .btn-icon { display: grid; place-items: center; inline-size: 44px; block-size: 44px; padding: 0; border: 1px solid var(--border); border-radius: 50%; background: var(--bg); color: var(--fg); cursor: pointer; }
    .btn-icon:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
    .btn-icon:disabled { opacity: 0.4; cursor: not-allowed; }
    .btn-icon:focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; }
    .btn-icon ui-icon:dir(rtl) { transform: scaleX(-1); }
  `],
})
export class UiPager {
  readonly list = input.required<PagedList<unknown>>();
  readonly label = input('Pages');
}
