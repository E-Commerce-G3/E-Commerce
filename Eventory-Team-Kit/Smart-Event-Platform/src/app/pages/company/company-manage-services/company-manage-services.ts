import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSheet, UiSkeletonGrid } from '../../../shared/ui';
import { DatePipe } from '@angular/common';
import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Catering } from '../../../models/catering';
import { Package } from '../../../models/package';
import { Service } from '../../../models/service';
import { Venue } from '../../../models/venue';
import { BookingsApi } from '../../../services/bookings-api';
import { CatalogResource, demoCompanyId } from '../../../services/catalog-resource';
import { CateringApi } from '../../../services/catering-api';
import { PackagesApi } from '../../../services/packages-api';
import { ServicesApi } from '../../../services/services-api';
import { VenuesApi } from '../../../services/venues-api';
import { CurrentCompany } from '../../../shared/current-company';
import { MarketplaceDirectory, categoriesOfType } from '../../marketplace/marketplace-directory';

type Kind = 'services' | 'venues' | 'catering' | 'packages';
type Entry = Service | Venue | Catering | Package;

const bookingTypes = { services: 'service', venues: 'venue', catering: 'catering' } as const;

const emptyDraft = () => ({
  name: '',
  price: null as number | null,
  location: '',
  category: '',
  scope: '',
  description: '',
  images: '',
  dates: [] as string[],
  capacity: null as number | null,
  amenities: '',
  terms: '',
  eventTypes: '',
  services: '',
  equipment: '',
  menu: '',
  items: '',
});

function lines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function displayLines(values: unknown): string {
  if (Array.isArray(values)) return values.map(String).join('\n');
  return '';
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = new Date(value + 'T00:00:00Z');
  return Number.isFinite(time.getTime()) && time.toISOString().slice(0, 10) === value;
}

function validImage(value: string): boolean {
  if (/^\/images\/catalog-demo\/[a-z-]+\.jpg$/.test(value)) return true;
  try {
    return ['https:', 'http:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

@Component({
  selector: 'app-company-manage-services',
  imports: [DatePipe, FormsModule, RouterLink, UiPageHeader, UiIcon, UiSheet, UiEmptyState, UiSkeletonGrid, UiPager],
  templateUrl: './company-manage-services.html',
  styleUrls: ['../dashboard.css', './company-manage-services.css', './listing-form.css'],
})
export class CompanyManageServices {
  private readonly resources = {
    services: inject(ServicesApi),
    venues: inject(VenuesApi),
    catering: inject(CateringApi),
    packages: inject(PackagesApi),
  };
  protected readonly tabs: { id: Kind; label: string }[] = [
    { id: 'services', label: 'Services' },
    { id: 'venues', label: 'Venues' },
    { id: 'catering', label: 'Catering' },
    { id: 'packages', label: 'Packages' },
  ];
  protected readonly kind = signal<Kind>('services');
  /** Form title per listing type (from the integrate branch's listing form). */
  protected readonly formNoun = computed(() => ({
    services: 'service listing', venues: 'venue listing', catering: 'catering listing', packages: 'package',
  })[this.kind()]);
  protected readonly api = computed(() => this.resources[this.kind()] as CatalogResource<Entry>);
  private readonly currentCompany = inject(CurrentCompany);
  private readonly directory = inject(MarketplaceDirectory);
  private readonly bookingsApi = inject(BookingsApi);
  private readonly allCategories = toSignal(this.directory.freshCategories$, { initialValue: null });
  /**
   * Ruaa's service categories (P7). Services store the category's MockAPI id.
   * Integration 2026-12-09: a provider who chose a category at signup offers only that service.
   */
  private readonly providerCategoryId = signal('');
  protected readonly serviceCategories = computed(() => {
    const categories = categoriesOfType(this.allCategories() ?? [], 'service');
    const own = this.providerCategoryId();
    return own && categories.some((c) => c.id === own) ? categories.filter((c) => c.id === own) : categories;
  });
  protected readonly categoriesFailed = this.directory.categoriesFailed;
  /** The signed-in provider's company id (Amani's `companies.userId` = Firebase uid), live API only. */
  protected readonly providerId = signal<string | null>(null);
  /** Demo mode edits the browser catalog; the live API needs a linked company. */
  protected readonly editable = computed(() => this.api().isDemo || !!this.providerId());
  private ownerId(): string {
    return this.api().isDemo ? demoCompanyId : (this.providerId() ?? '');
  }
  protected readonly rows = signal<Entry[]>([]);
  /** Listings in name order (rework 2026-12-09). */
  protected readonly sortedRows = computed(() => [...this.rows()].sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? ''))));
  /** Table paging (2026-12-09): shared pager, back to page 1 when the list changes. */
  protected readonly pagedServices = pagedList(this.sortedRows, 10);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly loadError = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly editing = signal(false);
  protected readonly pendingDelete = signal<Entry | null>(null);
  protected editingId: string | undefined;
  protected draft = emptyDraft();
  protected readonly validDate = validDate;
  protected readonly dateError = signal('');
  private readonly dateInput = viewChild<ElementRef<HTMLInputElement>>('dateInput');
  private loadSequence = 0;

  constructor() {
    void this.load();
  }

  protected choose(kind: Kind): void {
    if (kind === this.kind() || this.saving()) return;
    this.close();
    this.message.set('');
    this.pendingDelete.set(null);
    this.kind.set(kind);
    void this.load();
  }

  protected async load(): Promise<void> {
    const sequence = ++this.loadSequence;
    const api = this.api();
    this.rows.set([]);
    this.loadError.set(false);
    this.loading.set(true);
    try {
      if (!api.isDemo) {
        const company = await this.currentCompany.company();
        this.providerId.set(company?.id ?? null);
        this.providerCategoryId.set(company?.categoryId ?? '');
      }
      if (!this.editable()) return;
      const rows = await firstValueFrom(api.list({ companyId: this.ownerId() }));
      if (sequence === this.loadSequence) this.rows.set(rows);
    } catch {
      if (sequence === this.loadSequence) this.loadError.set(true);
    } finally {
      if (sequence === this.loadSequence) this.loading.set(false);
    }
  }

  protected price(entry: Entry): number {
    return 'pricePerPerson' in entry ? entry.pricePerPerson : entry.price;
  }

  protected open(entry?: Entry): void {
    this.draft = emptyDraft();
    this.dateError.set('');
    this.error.set('');
    this.message.set('');
    this.pendingDelete.set(null);
    this.editingId = entry?.id;
    if (entry) {
      this.draft.name = entry.name;
      this.draft.price = this.price(entry);
      if ('description' in entry) this.draft.description = entry.description ?? '';
      if ('images' in entry) this.draft.images = displayLines(entry.images);
      if ('availableDates' in entry) {
        this.draft.dates = [...new Set(lines(displayLines(entry.availableDates)))].sort();
      }
      if ('location' in entry) {
        this.draft.location =
          typeof entry.location === 'string'
            ? entry.location
            : Object.values(entry.location ?? {}).join(', ');
      }
      if ('categoryId' in entry) this.draft.category = entry.categoryId ?? '';
      if ('scope' in entry) this.draft.scope = entry.scope ?? '';
      if ('capacity' in entry) {
        this.draft.capacity = entry.capacity;
        this.draft.amenities = displayLines(entry.amenities);
        this.draft.eventTypes = displayLines(entry.eventTypes);
        this.draft.services = displayLines(entry.services);
        this.draft.equipment = displayLines(entry.equipment);
        this.draft.terms = entry.terms;
      }
      if ('menu' in entry) {
        this.draft.menu = displayLines(entry.menu);
        this.draft.capacity = entry.minimumOrder;
      }
      if ('items' in entry) this.draft.items = displayLines(entry.items);
    }
    this.editing.set(true);
  }

  protected close(): void {
    this.editing.set(false);
    this.error.set('');
  }

  protected addDate(): boolean {
    const input = this.dateInput()?.nativeElement;
    if (!input) return true;
    if (input.validity.badInput || (input.value && !validDate(input.value))) {
      this.dateError.set('Choose a valid calendar date.');
      input.focus();
      return false;
    }
    if (input.value) {
      this.draft.dates = [...new Set([...this.draft.dates, input.value])].sort();
      input.value = '';
    }
    this.dateError.set('');
    return true;
  }

  protected removeDate(date: string): void {
    this.draft.dates = this.draft.dates.filter((value) => value !== date);
    this.dateError.set('');
  }

  protected async save(form: NgForm): Promise<void> {
    if (!this.editable() || this.saving()) return;
    const draft = this.draft;
    const name = draft.name.trim();
    const price = draft.price;
    const images = lines(draft.images);
    const items = lines(draft.items);
    const kind = this.kind();
    const capacity = draft.capacity;
    if (form.invalid || !name || price === null || !Number.isFinite(price) || price < 0) {
      this.error.set('Enter a name and a valid non-negative price. Check any highlighted fields.');
      return;
    }
    if (!this.addDate()) return;
    if (!draft.dates.every(validDate)) {
      this.dateError.set('Remove any invalid saved dates and choose replacements from the calendar.');
      return;
    }
    if (!images.every(validImage)) {
      this.error.set('Enter full HTTP or HTTPS image URLs, one per line.');
      return;
    }
    if (
      (kind === 'venues' || kind === 'catering') &&
      (capacity === null || !Number.isSafeInteger(capacity) || capacity < 1)
    ) {
      this.error.set('Enter a positive whole guest count.');
      return;
    }
    if (
      kind === 'services' &&
      !this.serviceCategories().some((category) => category.id === draft.category)
    ) {
      this.error.set(
        this.categoriesFailed()
          ? 'Service categories could not be loaded. Try again later.'
          : 'Choose a service category.',
      );
      return;
    }
    if (kind === 'packages' && !items.length) {
      this.error.set('Add at least one package item.');
      return;
    }
    const common = { name, companyId: this.ownerId() };
    const availability = { images, availableDates: draft.dates };
    const value = {
      services: {
        ...common,
        ...availability,
        price,
        description: draft.description.trim(),
        location: draft.location.trim(),
        categoryId: draft.category.trim(),
        scope: draft.scope.trim(),
      },
      venues: {
        ...common,
        ...availability,
        price,
        description: draft.description.trim(),
        location: draft.location.trim(),
        capacity: capacity ?? 0,
        amenities: lines(draft.amenities),
        terms: draft.terms.trim(),
        eventTypes: lines(draft.eventTypes),
        services: lines(draft.services),
        equipment: lines(draft.equipment),
      },
      catering: {
        ...common,
        ...availability,
        menu: lines(draft.menu),
        pricePerPerson: price,
        minimumOrder: capacity ?? 0,
        location: draft.location.trim(),
      },
      packages: { ...common, price, items, description: draft.description.trim() },
    }[kind];
    this.saving.set(true);
    this.error.set('');
    try {
      const request = this.editingId
        ? this.api().update(this.editingId, value)
        : this.api().create(value);
      await firstValueFrom(request);
      this.close();
      this.message.set('Listing saved.');
      await this.load();
    } catch {
      this.error.set('The listing could not be saved. Try again.');
    } finally {
      this.saving.set(false);
    }
  }

  protected async remove(entry: Entry): Promise<void> {
    if (!this.editable() || entry.companyId !== this.ownerId() || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.message.set('');
    try {
      // Bookings keep only the listing id, so removing a booked listing would break their history.
      if (!this.api().isDemo) {
        const kind = this.kind();
        const bookings =
          kind === 'packages'
            ? (await this.bookingsApi.list({ providerId: entry.companyId })).filter((b) => b.packageId === entry.id)
            : (await this.bookingsApi.list({ itemId: entry.id })).filter(
                (b) => b.itemId === entry.id && b.bookingType === bookingTypes[kind],
              );
        if (bookings.length) {
          this.pendingDelete.set(null);
          this.error.set(
            `This listing has ${bookings.length} booking${bookings.length === 1 ? '' : 's'} and cannot be deleted. Edit it or remove its available dates instead.`,
          );
          return;
        }
      }
      await firstValueFrom(this.api().remove(entry.id));
      this.pendingDelete.set(null);
      this.message.set('Listing deleted.');
      await this.load();
    } catch {
      this.error.set('The listing could not be deleted. Try again.');
    } finally {
      this.saving.set(false);
    }
  }
}
