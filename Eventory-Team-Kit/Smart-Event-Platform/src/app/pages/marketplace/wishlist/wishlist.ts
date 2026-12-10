import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, catchError, concat, forkJoin, from, of, switchMap, toArray } from 'rxjs';
import { AuthService } from '../../../services/auth';
import { CateringApi } from '../../../services/catering-api';
import { ServicesApi } from '../../../services/services-api';
import { VenuesApi } from '../../../services/venues-api';
import { Product } from '../../../models/product';
import { WishlistItem } from '../../../models/wishlist';
import { ProductsApi } from '../../../services/products-api';
import { WishlistsApi } from '../../../services/wishlists-api';
import { UiEmptyState, UiIcon, UiPageHeader, UiPhoto, UiSkeletonGrid } from '../../../shared/ui';
import {
  PRODUCT_ITEM_TYPE,
} from '../../company/company-manage-products/product-options';

// TBD (team decision): Lujain's `itemType` values. Names, photos and prices come from her services.
const OTHER_TYPES: Record<string, { label: string; path: string }> = {
  service: { label: 'Service', path: '/services' },
  venue: { label: 'Venue', path: '/venues' },
  catering: { label: 'Catering', path: '/catering' },
};

interface SavedCard {
  key: string;
  records: WishlistItem[]; // more than one only if duplicates were written
  type: string;
  title: string;
  note: string;
  link: string[] | null;
  image: string;
}

// Page 09 — Wishlist. Owner: P4 — Saif. Task: SAI-07 in tasks/saif.md.
@Component({
  selector: 'app-wishlist',
  imports: [RouterLink, UiEmptyState, UiIcon, UiPageHeader, UiPhoto, UiSkeletonGrid],
  templateUrl: './wishlist.html',
  styleUrls: ['./wishlist.css'],
})
export class Wishlist {
  private readonly wishlistsApi = inject(WishlistsApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly destroyRef = inject(DestroyRef);

  private readonly auth = inject(AuthService);
  private readonly servicesApi = inject(ServicesApi);
  private readonly venuesApi = inject(VenuesApi);
  private readonly cateringApi = inject(CateringApi);
  /** Lujain's saved items by `itemType:itemId` (missing when deleted or unreadable). */
  private readonly others = signal<ReadonlyMap<string, { name: string; note: string; image: string }>>(
    new Map(),
  );

  protected readonly state = signal<'loading' | 'error' | 'ready'>('loading');
  private readonly items = signal<WishlistItem[]>([]);
  private readonly products = signal<Product[]>([]);
  protected readonly removing = signal('');
  protected readonly removeError = signal('');
  protected readonly brokenImages = signal<ReadonlySet<string>>(new Set());

  protected readonly cards = computed(() => {
    const groups = new Map<string, WishlistItem[]>();
    for (const item of this.items()) {
      const key = `${item.itemType}:${item.itemId}`;
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    return [...groups].map(([key, records]) => this.toCard(key, records));
  });

  constructor() {
    this.load();
  }

  /** Redesign v2 (view only): saved cards grouped by their type label, in first-seen order. */
  protected readonly groups = computed(() => {
    const map = new Map<string, SavedCard[]>();
    for (const card of this.cards()) map.set(card.type, [...(map.get(card.type) ?? []), card]);
    return [...map].map(([type, cards]) => ({ type, cards }));
  });

  protected load(): void {
    this.state.set('loading');
    forkJoin({
      // The route is customer-only, so Firebase has a signed-in uid once the session is restored.
      items: from(this.auth.ready()).pipe(
        switchMap((user) => (user ? this.wishlistsApi.listForCustomer(user.uid) : of([]))),
      ),
      products: this.productsApi.listForCustomers(),
    })
      .pipe(
        switchMap(({ items, products }) =>
          this.readOthers(items).pipe(switchMap((others) => of({ items, products, others }))),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ items, products, others }) => {
          this.items.set(items);
          this.products.set(products);
          this.others.set(others);
          this.state.set('ready');
        },
        error: () => this.state.set('error'),
      });
  }

  protected remove(card: SavedCard): void {
    if (this.removing()) return;
    this.removing.set(card.key);
    this.removeError.set('');
    // One at a time: MockAPI can lose a delete when two run together.
    concat(...card.records.map((r) => this.wishlistsApi.remove(r.id)))
      .pipe(toArray(), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.items.update((items) => items.filter((i) => !card.records.includes(i)));
          this.removing.set('');
        },
        error: () => {
          this.removeError.set('The item was not removed. Try again.');
          this.removing.set('');
        },
      });
  }

  protected imageFailed(url: string): void {
    this.brokenImages.update((urls) => new Set(urls).add(url));
  }

  /** Reads Lujain's saved services, venues and catering one by one; a failed read is skipped. */
  private readOthers(items: WishlistItem[]) {
    type Info = { name: string; note: string; image: string };
    const read = (item: WishlistItem): Observable<[string, Info] | null> => {
      const key = `${item.itemType}:${item.itemId}`;
      const pick = (record: { name: string; images: string[] } | undefined, note: string) =>
        record ? ([key, { name: record.name, note, image: record.images?.[0] ?? '' }] as [string, Info]) : null;
      switch (item.itemType) {
        case 'service':
          return this.servicesApi.get(item.itemId).pipe(switchMap((r) => of(pick(r, r ? `${r.price} JOD` : ''))));
        case 'venue':
          return this.venuesApi.get(item.itemId).pipe(switchMap((r) => of(pick(r, r ? `${r.price} JOD` : ''))));
        case 'catering':
          return this.cateringApi
            .get(item.itemId)
            .pipe(switchMap((r) => of(pick(r, r ? `${r.pricePerPerson} JOD / person` : ''))));
        default:
          return of(null);
      }
    };
    const unique = [...new Map(items.filter((i) => i.itemType in OTHER_TYPES).map((i) => [`${i.itemType}:${i.itemId}`, i])).values()];
    if (!unique.length) return of(new Map<string, Info>());
    return forkJoin(unique.map((i) => read(i).pipe(catchError(() => of(null))))).pipe(
      switchMap((entries) => of(new Map(entries.filter((e): e is [string, Info] => !!e)))),
    );
  }

  private toCard(key: string, records: WishlistItem[]): SavedCard {
    const { itemType, itemId } = records[0];
    const base = { key, records, image: '' };
    if (itemType === PRODUCT_ITEM_TYPE) {
      const product = this.products().find((p) => p.id === itemId);
      if (!product) {
        return {
          ...base,
          type: 'Product',
          title: 'No longer available',
          note: 'Its company removed this product.',
          link: null,
        };
      }
      return {
        ...base,
        type: 'Product',
        title: product.name,
        note:
          product.offerType === 'rent'
            ? `${product.dailyRentalPrice} JOD / day`
            : `${product.salePrice} JOD`,
        link: ['/products', product.id],
        image: product.images?.[0] ?? '',
      };
    }
    const other = OTHER_TYPES[itemType];
    const found = this.others().get(`${itemType}:${itemId}`);
    if (other && found) {
      return { ...base, type: other.label, title: found.name, note: found.note, link: [other.path, itemId], image: found.image };
    }
    return {
      ...base,
      type: other?.label ?? 'Item',
      title: `Saved ${(other?.label ?? 'item').toLowerCase()}`,
      note: 'Open it to see the details.',
      link: other ? [other.path, itemId] : null,
    };
  }
}
