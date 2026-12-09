import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSheet, UiSkeletonGrid } from '../../../shared/ui';
import { Component, computed, inject, signal } from '@angular/core';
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

type ListingType = 'services' | 'venues' | 'catering';
type Listing = Service | Venue | Catering;
type LoadState = 'loading' | 'ready' | 'error' | 'unavailable';

@Component({
  selector: 'app-admin-manage-services-venues',
  imports: [UiPageHeader, UiIcon, UiSheet, UiEmptyState, UiSkeletonGrid, UiPager],
  templateUrl: './admin-manage-services-venues.html',
  styleUrls: ['../../company/dashboard.css', '../admin-page.css', '../admin-dialog.css', './admin-manage-services-venues.css'],
})
export class AdminManageServicesVenues {
  private readonly servicesApi = inject(ServicesApi);
  private readonly venuesApi = inject(VenuesApi);
  private readonly cateringApi = inject(CateringApi);
  // Names for providers and categories (shared, cached catalog data).
  private readonly companies = signal<Company[]>([]);
  private readonly categories = signal<Category[]>([]);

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
      const providerMatch = !this.providerFilter() || record.companyId === this.providerFilter();
      const categoryMatch = this.activeType() !== 'services' || !this.categoryFilter() ||
        (record as Service).categoryId === this.categoryFilter();
      return nameMatch && providerMatch && categoryMatch;
    });
  });
  /** Table paging (2026-12-09): shared pager, back to page 1 when the list changes. */
  protected readonly pagedRecords = pagedList(this.visibleRecords, 10);
  protected readonly providerOptions = computed(() =>
    [...new Set(this.records()[this.activeType()].map((record) => record.companyId).filter(Boolean))].sort(),
  );
  protected readonly categoryOptions = computed(() => this.activeType() === 'services'
    ? [...new Set(this.records().services.map((record) => (record as Service).categoryId).filter(Boolean))].sort()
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
