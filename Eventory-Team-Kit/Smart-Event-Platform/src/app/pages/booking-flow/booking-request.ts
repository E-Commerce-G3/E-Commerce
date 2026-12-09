import { CurrencyPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, type OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { BookingType, NewBooking } from '../../models/booking';
import type { EventRecord } from '../../models/event';
import { AuthService } from '../../services/auth';
import { BOOKING_CATALOG, BookingCatalog, type CatalogItem } from '../../services/booking-catalog';
import { BookingsApi } from '../../services/bookings-api';
import { EventsApi } from '../../services/events-api';
import { availableOn, isBookableDate, locationLabel, menuLabels, upcomingDates } from './booking-rules';

/** Choices shown first on the venue and catering forms (booking flow image, 2026-12-09). */
export const VENUE_EVENT_TYPES = ['Wedding', 'Engagement', 'Conference', 'Birthday', 'Graduation', 'Corporate event', 'Other'];
export const CATERING_SERVICE_TYPES = ['Buffet', 'Plated meals', 'Sweets and desserts', 'Coffee and hospitality', 'Drinks', 'Other'];
/** The six steps of a booking; the form is step 3, a sent request waits at step 5. */
export const BOOKING_STEPS = ['Browse', 'Details', 'Fill in the form', 'Send the request', 'Provider review', 'Booking confirmed'];

import { UiEmptyState, UiIcon, UiSkeletonGrid, UiSteps } from '../../shared/ui';

@Component({
  selector: 'app-booking-request',
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe, UiEmptyState, UiIcon, UiSkeletonGrid, UiSteps],
  templateUrl: './booking-request.html',
  styleUrl: './booking-request.css',
})
export class BookingRequest implements OnInit {
  readonly kind = input.required<BookingType>();
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(BookingCatalog);
  private readonly bookings = inject(BookingsApi);
  private readonly events = inject(EventsApi);
  private version = 0;

  protected readonly item = signal<CatalogItem | null>(null);
  protected readonly providerName = signal('');
  protected readonly packages = signal<CatalogItem[]>([]);
  protected readonly customerEvents = signal<EventRecord[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly success = signal('');
  protected readonly selectedMenu = signal<string[]>([]);
  protected readonly locationLabel = locationLabel;
  protected readonly venueEventTypes = VENUE_EVENT_TYPES;
  protected readonly cateringServiceTypes = CATERING_SERVICE_TYPES;
  protected readonly steps = BOOKING_STEPS;
  /** 1-based current step: filling in the form (3), or waiting for the provider (5). */
  protected readonly step = computed(() => (this.success() ? 5 : 3));
  /** Only the provider's listed dates can be booked, so the form offers exactly those. */
  protected readonly dates = computed(() => upcomingDates(this.item()?.availableDates));
  protected readonly dateLabel = (date: string) =>
    new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(date + 'T00:00:00Z'));
  protected readonly form = inject(FormBuilder).nonNullable.group({
    eventType: ['', Validators.maxLength(100)],
    serviceType: ['', Validators.maxLength(60)],
    budget: [null as number | null, Validators.min(0)],
    date: ['', Validators.required],
    time: ['', Validators.required],
    guests: [1, [Validators.required, Validators.min(1)]],
    location: ['', Validators.maxLength(180)],
    notes: ['', Validators.maxLength(500)],
    packageId: [''],
    eventId: [''],
  });
  protected readonly values = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly choices = computed(() => menuLabels(this.item()?.menu));
  protected readonly total = computed(() => {
    const item = this.item();
    return item ? this.price(item, this.packages(), this.values().packageId ?? '', this.values().guests ?? 0) : 0;
  });
  /** The estimate is above the customer's catering budget. */
  protected readonly overBudget = computed(() => {
    const budget = this.values().budget;
    return this.kind() === 'catering' && typeof budget === 'number' && budget > 0 && this.total() > budget;
  });
  protected readonly title = computed(() => ({
    service: 'Book a service',
    venue: 'Book a venue',
    catering: 'Book catering',
  })[this.kind()]);

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      void this.load(params.get('id') ?? '');
    });
  }

  protected retry(): void {
    void this.load(this.route.snapshot.paramMap.get('id') ?? '');
  }

  protected toggleMenu(label: string, checked: boolean): void {
    this.selectedMenu.update((items) => checked ? [...new Set([...items, label])] : items.filter((item) => item !== label));
  }

  protected async submit(): Promise<void> {
    const item = this.item();
    if (this.saving() || !item) {
      return;
    }
    this.error.set('');
    this.success.set('');
    this.form.markAllAsTouched();
    const values = this.form.getRawValue();
    if (this.kind() === 'catering' && item.minimumOrder && values.guests < item.minimumOrder) {
      this.error.set(`The catering minimum order is ${item.minimumOrder} guests.`);
      return;
    }
    if (this.form.invalid) {
      this.error.set('Check the highlighted booking fields.');
      return;
    }

    const requestVersion = this.version;
    const kind = this.kind();
    this.saving.set(true);
    try {
      const menuItems = this.selectedMenu();
      const user = await this.auth.ready();
      if (!user) {
        throw new Error('Log in to request a booking.');
      }
      const resource = BOOKING_CATALOG[kind];
      const fresh = await this.catalog.item(resource, item.id);
      if (!fresh) {
        throw new Error('This item is no longer available.');
      }
      this.checkRequest(fresh, values, menuItems);
      const packages = values.packageId ? await this.catalog.packages(fresh.companyId) : [];
      if (values.packageId && !packages.some((option) => option.id === values.packageId)) {
        throw new Error('The selected package is no longer available.');
      }
      if (values.eventId && !(await this.events.findForCustomer(values.eventId, user.uid))) {
        throw new Error('Choose an event that belongs to your account.');
      }

      const price = this.price(fresh, packages, values.packageId, values.guests);
      if (!Number.isFinite(price) || price < 0) {
        throw new Error('This listing does not have a valid price yet.');
      }

      const booking: NewBooking = {
        customerId: user.uid,
        providerId: fresh.companyId,
        itemId: fresh.id,
        bookingType: kind,
        date: values.date,
        time: values.time,
        guests: Number(values.guests),
        packageId: values.packageId || undefined,
        eventId: values.eventId || undefined,
        price,
        status: 'pending',
        details: {
          eventType: values.eventType.trim() || undefined,
          serviceType: values.serviceType.trim() || undefined,
          budget: typeof values.budget === 'number' && values.budget > 0 ? values.budget : undefined,
          location: values.location.trim() || undefined,
          notes: values.notes.trim() || undefined,
          menuItems: menuItems.length ? menuItems : undefined,
        },
      };
      if (this.version !== requestVersion || (await this.auth.ready())?.uid !== user.uid) {
        return;
      }
      const saved = await this.bookings.create(booking);
      if (this.version === requestVersion) {
        this.success.set(`Booking #${saved.id} requested. You can view its status in My bookings.`);
      }
    } catch (error) {
      if (this.version === requestVersion) {
        this.error.set(error instanceof Error ? error.message : 'Could not request a booking. Try again.');
      }
    } finally {
      if (this.version === requestVersion) {
        this.saving.set(false);
      }
    }
  }

  private async load(id: string): Promise<void> {
    const version = ++this.version;
    const kind = this.kind();
    const resource = BOOKING_CATALOG[kind];
    this.loading.set(true);
    this.saving.set(false);
    this.item.set(null);
    this.error.set('');
    this.success.set('');
    this.providerName.set('');
    this.packages.set([]);
    this.customerEvents.set([]);
    this.selectedMenu.set([]);
    this.form.reset({ guests: 1 });

    try {
      if (!this.catalog.configured(resource)) {
        throw new Error('The catalog for this booking type is not connected yet.');
      }

      const item = await this.catalog.item(resource, id);
      if (!item) {
        throw new Error('This item could not be found.');
      }
      if (version !== this.version) {
        return;
      }
      this.item.set(item);
      this.form.patchValue({ guests: kind === 'catering' ? item.minimumOrder ?? 1 : 1 });
      const user = await this.auth.ready();
      const [packages, company, events] = await Promise.allSettled([
        kind === 'service' ? this.catalog.packages(item.companyId) : Promise.resolve([]),
        this.catalog.company(item.companyId),
        user ? this.events.list(user.uid) : Promise.resolve([]),
      ]);
      if (version === this.version) {
        if (packages.status === 'fulfilled') this.packages.set(packages.value);
        if (company.status === 'fulfilled') this.providerName.set(company.value?.name ?? '');
        if (events.status === 'fulfilled') this.customerEvents.set(events.value);
      }
    } catch (error) {
      if (version === this.version) {
        this.error.set(error instanceof Error ? error.message : 'Could not load the booking form.');
      }
    } finally {
      if (version === this.version) {
        this.loading.set(false);
      }
    }
  }

  private checkRequest(
    item: CatalogItem,
    values: { date: string; guests: number; eventType: string; serviceType: string; budget: number | null; location: string },
    menuItems: string[],
  ): void {
    if (this.kind() === 'venue' && !VENUE_EVENT_TYPES.includes(values.eventType)) {
      throw new Error('Choose the event type.');
    }
    if (this.kind() === 'catering' && !CATERING_SERVICE_TYPES.includes(values.serviceType)) {
      throw new Error('Choose the catering service type.');
    }
    if (values.budget !== null && (!Number.isFinite(values.budget) || values.budget < 0)) {
      throw new Error('Enter a budget of 0 JOD or more, or leave it empty.');
    }
    if (!isBookableDate(values.date) || !availableOn(item.availableDates, values.date)) {
      throw new Error('That date is no longer available. Choose one of the listed dates.');
    }
    if (!Number.isInteger(values.guests) || values.guests < 1) {
      throw new Error('Enter a positive whole number of guests.');
    }
    if (this.kind() === 'venue' && (!item.capacity || values.guests > item.capacity)) {
      throw new Error('The guest count is above the venue’s available capacity.');
    }
    if (this.kind() === 'catering') {
      if (!item.minimumOrder || values.guests < item.minimumOrder) {
        throw new Error('The guest count must meet the catering minimum order.');
      }
      const labels = menuLabels(item.menu);
      if (labels.length && (!menuItems.length || menuItems.some((item) => !labels.includes(item)))) {
        throw new Error('Select an available menu item.');
      }
    }
    if (this.kind() === 'service' && !values.eventType.trim()) {
      throw new Error('Enter the event type.');
    }
    if (this.kind() !== 'venue' && !values.location.trim()) {
      throw new Error('Enter the event or delivery location.');
    }
  }

  private price(item: CatalogItem, packages: readonly CatalogItem[], packageId: string, guests: number): number {
    if (this.kind() === 'catering') {
      return Math.round(((item.pricePerPerson ?? Number.NaN) * guests) * 100) / 100;
    }
    return packageId
      ? packages.find((option) => option.id === packageId)?.price ?? Number.NaN
      : item.price ?? Number.NaN;
  }

}
