import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { concat, forkJoin, toArray } from 'rxjs';
import { Product } from '../../../models/product';
import { WishlistItem } from '../../../models/wishlist';
import { ProductsApi } from '../../../services/products-api';
import { WishlistsApi } from '../../../services/wishlists-api';
import { Reveal } from '../../saif-reveal';
import {
  PRODUCT_ITEM_TYPE,
  TEST_CUSTOMER_ID,
} from '../../company/company-manage-products/product-options';

// TBD (team decision): Lujain's `itemType` values. Their names, photos and prices need Lujain's services.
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
  imports: [RouterLink, Reveal],
  templateUrl: './wishlist.html',
  styleUrls: ['../../saif-ui.css', '../../saif-motion.css', './wishlist.css'],
})
export class Wishlist {
  private readonly wishlistsApi = inject(WishlistsApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly destroyRef = inject(DestroyRef);

  // TBD: the signed-in uid comes from Abdallah's auth service.
  private readonly customerId = TEST_CUSTOMER_ID;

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

  protected load(): void {
    this.state.set('loading');
    forkJoin({
      items: this.wishlistsApi.listForCustomer(this.customerId),
      products: this.productsApi.list(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ items, products }) => {
          this.items.set(items);
          this.products.set(products);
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
    return {
      ...base,
      type: other?.label ?? 'Item',
      title: `Saved ${(other?.label ?? 'item').toLowerCase()}`,
      note: 'Open it to see the details.',
      link: other ? [other.path, itemId] : null,
    };
  }
}
