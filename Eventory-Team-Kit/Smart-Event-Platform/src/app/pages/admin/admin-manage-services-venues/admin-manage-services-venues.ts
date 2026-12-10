import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSheet, UiSkeletonGrid } from '../../../shared/ui';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, type Observable } from 'rxjs';
import { Catering } from '../../../models/catering';
import type { Category } from '../../../models/category';
import type { Company } from '../../../models/company';
import { Service } from '../../../models/service';
import { Venue } from '../../../models/venue';
import { CateringApi } from '../../../services/catering-api';
import { CategoryService } from '../../../services/categories-api';
import { CompaniesApi } from '../../../services/companies-api';
import { ServicesApi } from '../../../services/services-api';
import { VenuesApi } from '../../../services/venues-api';
import { BookingsApi } from '../../../services/bookings-api';

type ListingType = 'services' | 'venues' | 'catering';
type Listing = Service | Venue | Catering;
type LoadState = 'loading' | 'ready' | 'error' | 'unavailable';
type ListingAction = { mode: 'edit' | 'delete'; type: ListingType; item: Listing };
const bookingTypes = { services: 'service', venues: 'venue', catering: 'catering' } as const;

@Component({
  selector: 'app-admin-manage-services-venues',
  imports: [FormsModule, UiPageHeader, UiIcon, UiSheet, UiEmptyState, UiSkeletonGrid, UiPager],
  templateUrl: './admin-manage-services-venues.html',
  styleUrls: ['../../company/dashboard.css', '../admin-page.css', '../admin-dialog.css', './admin-manage-services-venues.css'],
})
export class AdminManageServicesVenues {
  // Records whose company/provider/category no longer exists share one "Unknown" filter option.
  private providerKey(id: string): string { return this.companies().some((c) => c.id === id) ? id : 'unknown'; }
  private categoryKey(id: string): string { return this.categories().some((c) => c.id === id) ? id : 'unknown'; }
  private readonly servicesApi = inject(ServicesApi);
  private readonly venuesApi = inject(VenuesApi);
  private readonly cateringApi = inject(CateringApi);
  // Names for providers and categories (shared, cached catalog data).
  private readonly companies = signal<Company[]>([]);
  private readonly categories = signal<Category[]>([]);
  private readonly bookingsApi = inject(BookingsApi);
  private readonly apis = { services: this.servicesApi, venues: this.venuesApi, catering: this.cateringApi };
  protected readonly action = signal<ListingAction | null>(null);
  protected readonly actionError = signal('');
  protected readonly actionMessage = signal('');
  protected readonly busy = signal(false);
  protected readonly deletionBlocked = signal(false);
  protected draft = {
    name: '',
    description: '',
    location: '',
    price: null as number | null,
    size: null as number | null,
  };

  protected readonly listingTypes = [
    { key: 'services', label: 'Services', description: 'Service listings offered by event providers.' },
    { key: 'venues', label: 'Venues', description: 'Venue listings with location and capacity details.' },
    { key: 'catering', label: 'Catering', description: 'Catering listings with menu and guest pricing details.' },
  ] as const;
  protected readonly activeType = signal<ListingType>('services');
  protected readonly search = signal('');
  protected readonly providerFilter = signal('');
  protected readonly categoryFilter = signal('');
  protected readonly states = signal<Record<ListingType, LoadState>>({
    services: this.servicesApi.isDemo ? 'unavailable' : 'loading',
    venues: this.venuesApi.isDemo ? 'unavailable' : 'loading',
    catering: this.cateringApi.isDemo ? 'unavailable' : 'loading',
  });
  protected readonly records = signal<Record<ListingType, Listing[]>>({ services: [], venues: [], catering: [] });
  protected readonly selectedListing = signal<Listing | null>(null);
  protected readonly activeListing = computed(
    () => this.listingTypes.find((type) => type.key === this.activeType()) ?? this.listingTypes[0],
  );
  protected readonly visibleRecords = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.records()[this.activeType()].filter((record) => {
      const nameMatch = !query || record.name.toLowerCase().includes(query) || record.id.toLowerCase().includes(query);
      const providerMatch = !this.providerFilter() || this.providerKey(record.companyId) === this.providerFilter();
      const categoryMatch = this.activeType() !== 'services' || !this.categoryFilter() ||
        this.categoryKey((record as Service).categoryId) === this.categoryFilter();
      return nameMatch && providerMatch && categoryMatch;
    });
  });
  /** Table paging (2026-12-09): shared pager, back to page 1 when the list changes. */
  protected readonly pagedRecords = pagedList(this.visibleRecords, 10);
  protected readonly providerOptions = computed(() =>
    [...new Set(this.records()[this.activeType()].map((record) => this.providerKey(record.companyId)))].sort(),
  );
  protected readonly categoryOptions = computed(() => this.activeType() === 'services'
    ? [...new Set(this.records().services.map((record) => this.categoryKey((record as Service).categoryId)))].sort()
    : [],
  );

  constructor() {
    inject(CompaniesApi).getCompanies().subscribe({ next: (list) => this.companies.set(list), error: () => undefined });
    inject(CategoryService).getCategories().subscribe({ next: (list) => this.categories.set(list), error: () => undefined });
    this.load('services');
    this.load('venues');
    this.load('catering');
  }

  protected selectType(type: ListingType): void {
    this.activeType.set(type);
    this.search.set('');
    this.providerFilter.set('');
    this.categoryFilter.set('');
  }

  protected load(type: ListingType): void {
    const api = type === 'services' ? this.servicesApi : type === 'venues' ? this.venuesApi : this.cateringApi;
    if (api.isDemo) {
      this.setState(type, 'unavailable');
      return;
    }
    this.setState(type, 'loading');
    const onError = () => this.setState(type, 'error');
    if (type === 'services') {
      this.servicesApi.list().subscribe({ next: (items) => this.setRecords(type, items), error: onError });
    } else if (type === 'venues') {
      this.venuesApi.list().subscribe({ next: (items) => this.setRecords(type, items), error: onError });
    } else {
      this.cateringApi.list().subscribe({ next: (items) => this.setRecords(type, items), error: onError });
    }
  }

  protected resetFilters(): void {
    this.search.set('');
    this.providerFilter.set('');
    this.categoryFilter.set('');
  }

  protected providerName(id: string): string {
    return this.companies().find((company) => company.id === id)?.name || 'Unknown provider';
  }

  protected categoryName(id: string): string {
    return this.categories().find((category) => category.id === id)?.name || 'Uncategorised';
  }

  protected count(type: ListingType): string {
    return this.states()[type] === 'ready' ? String(this.records()[type].length) : '—';
  }

  protected showDetails(item: Listing): void { this.selectedListing.set(item); }
  protected closeDetails(): void { this.selectedListing.set(null); }
  protected state(type: ListingType): LoadState { return this.states()[type]; }

  protected openAction(mode: ListingAction['mode'], item: Listing): void {
    this.action.set({ mode, type: this.activeType(), item });
    this.actionError.set('');
    this.actionMessage.set('');
    this.deletionBlocked.set(false);
    this.draft = {
      name: item.name,
      description: 'description' in item ? item.description ?? '' : '',
      location: 'location' in item && typeof item.location === 'string' ? item.location : '',
      price: 'pricePerPerson' in item ? item.pricePerPerson : item.price,
      size: 'capacity' in item ? item.capacity : 'minimumOrder' in item ? item.minimumOrder : null,
    };
  }

  protected closeAction(): void {
    if (this.busy()) return;
    this.action.set(null);
  }

  protected canEditLocation(item: Listing): boolean {
    return 'location' in item && typeof item.location === 'string';
  }

  protected async saveListing(): Promise<void> {
    const action = this.action();
    if (action?.mode !== 'edit' || this.busy()) return;
    const { item, type } = action;
    const { price } = this.draft;
    const size = this.draft.size ?? 0;
    const name = this.draft.name.trim();
    if (!name || price === null || !Number.isFinite(price) || price < 0 ||
        (type !== 'services' && (!Number.isSafeInteger(size) || size < 1))) {
      this.actionError.set('Enter a name, a non-negative price, and a positive whole number for capacity or minimum order where required.');
      return;
    }

    const details = {
      name, price, description: this.draft.description.trim(),
      ...(this.canEditLocation(item) ? { location: this.draft.location.trim() } : {}),
    };
    const update: Observable<Listing> = type === 'services'
      ? this.servicesApi.update(item.id, details)
      : type === 'venues'
        ? this.venuesApi.update(item.id, { ...details, capacity: size })
        : this.cateringApi.update(item.id, { name, pricePerPerson: price, minimumOrder: size });
    this.busy.set(true);
    this.actionError.set('');
    try {
      const updated = await firstValueFrom(update);
      this.setRecords(type, this.records()[type].map((record) => record.id === updated.id ? updated : record));
      this.actionMessage.set(`Saved changes to ${updated.name}.`);
    } catch {
      this.actionError.set('The listing could not be saved. Try again.');
      return;
    } finally {
      this.busy.set(false);
    }
    this.closeAction();
  }

  protected async deleteListing(): Promise<void> {
    const action = this.action();
    if (action?.mode !== 'delete' || this.busy() || this.deletionBlocked()) return;
    const { item, type } = action;
    this.busy.set(true);
    this.actionError.set('');
    try {
      const bookings = await this.bookingsApi.list({ itemId: item.id });
      if (bookings.some((booking) => booking.bookingType === bookingTypes[type])) {
        this.actionError.set('This listing is linked to a booking and cannot be deleted.');
        this.deletionBlocked.set(true);
        return;
      }
    } catch {
      this.actionError.set('Bookings could not be checked. Try again.');
      return;
    } finally {
      this.busy.set(false);
    }
    this.busy.set(true);
    try {
      await firstValueFrom(this.apis[type].remove(item.id));
      this.setRecords(type, this.records()[type].filter((record) => record.id !== item.id));
      this.actionMessage.set(`${item.name} was deleted.`);
    } catch {
      this.actionError.set('Deletion could not be confirmed. Try again.');
      return;
    } finally {
      this.busy.set(false);
    }
    this.closeAction();
  }

  protected primaryValue(item: Listing): string {
    if ('pricePerPerson' in item) return `${item.pricePerPerson} JOD / person`;
    return `${item.price} JOD`;
  }

  protected secondaryValue(item: Listing): string {
    if ('location' in item) {
      if (Array.isArray(item.location)) return item.location.join(', ');
      return typeof item.location === 'string' ? item.location : JSON.stringify(item.location);
    }
    return '—';
  }

  protected dimensionValue(item: Listing): string {
    if ('capacity' in item) return String(item.capacity);
    if ('minimumOrder' in item) return String(item.minimumOrder);
    return '—';
  }

  protected contextValue(item: Listing): string {
    if ('categoryId' in item) return this.categoryName(item.categoryId);
    if ('location' in item) return this.secondaryValue(item);
    if ('menu' in item) return Array.isArray(item.menu) ? item.menu.join(', ') : JSON.stringify(item.menu);
    return '—';
  }

  protected detailLines(item: Listing): string[] {
    const lines = [`Provider: ${this.providerName(item.companyId)}`];
    if ('categoryId' in item) lines.push(`Category: ${this.categoryName(item.categoryId)}`);
    if ('capacity' in item) lines.push(`Capacity: ${item.capacity}`);
    if ('minimumOrder' in item) lines.push(`Minimum order: ${item.minimumOrder}`);
    if ('pricePerPerson' in item) lines.push(`Price per person: ${item.pricePerPerson} JOD`);
    if ('price' in item) lines.push(`Price: ${item.price} JOD`);
    if ('location' in item) lines.push(`Location: ${Array.isArray(item.location) ? item.location.join(', ') : typeof item.location === 'string' ? item.location : JSON.stringify(item.location)}`);
    if ('description' in item && item.description) lines.push(`Description: ${item.description}`);
    if ('availableDates' in item) lines.push(`Available dates: ${item.availableDates.join(', ') || 'None recorded'}`);
    return lines;
  }

  private setState(type: ListingType, state: LoadState): void {
    this.states.update((current) => ({ ...current, [type]: state }));
  }

  private setRecords(type: ListingType, items: Listing[]): void {
    this.records.update((current) => ({ ...current, [type]: items }));
    this.setState(type, 'ready');
  }
}
