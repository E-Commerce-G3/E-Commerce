import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSheet, UiSkeletonGrid } from '../../../shared/ui';
import { Component, computed, inject, signal } from '@angular/core';
import { Booking } from '../../../models/booking';
import type { Company } from '../../../models/company';
import { CompaniesApi } from '../../../services/companies-api';
import { BookingsApi } from '../../../services/bookings-api';
import { formatDay } from '../../../services/product-availability';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
/** A raw status or type value for people: "returnedEarly" → "Returned early". */
const readable = (value: string) => (value ?? '').replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, (c) => c.toUpperCase());


type LoadState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-admin-manage-bookings',
  imports: [StatusBadge, UiPageHeader, UiIcon, UiSheet, UiEmptyState, UiSkeletonGrid, UiPager],
  templateUrl: './admin-manage-bookings.html',
  styleUrls: ['../../company/dashboard.css', '../admin-page.css', '../admin-dialog.css', './admin-manage-bookings.css'],
})
export class AdminManageBookings {
  // Records whose company/provider/category no longer exists share one "Unknown" filter option.
  private providerKey(id: string): string { return this.companies().some((c) => c.id === id) ? id : 'unknown'; }
  private readonly bookingsApi = inject(BookingsApi);
  // Provider names instead of raw IDs (shared catalog data).
  private readonly companies = signal<Company[]>([]);
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly state = signal<LoadState>('loading');
  protected readonly search = signal('');
  protected readonly typeFilter = signal('');
  protected readonly statusFilter = signal('');
  protected readonly providerFilter = signal('');
  protected readonly dateFilter = signal('');
  protected readonly selectedBooking = signal<Booking | null>(null);
  protected readonly types = computed(() => [...new Set(this.bookings().map((booking) => String(booking.bookingType)))].sort());
  protected readonly statuses = computed(() => [...new Set(this.bookings().map((booking) => String(booking.status)))].sort());
  protected readonly providers = computed(() => [...new Set(this.bookings().map((booking) => this.providerKey(booking.providerId)))].sort());
  protected readonly filteredBookings = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.bookings().filter((booking) =>
      (!query || [booking.id, booking.customerId, booking.itemId, booking.providerId].some((value) => value.toLowerCase().includes(query))) &&
      (!this.typeFilter() || String(booking.bookingType) === this.typeFilter()) &&
      (!this.statusFilter() || String(booking.status) === this.statusFilter()) &&
      (!this.providerFilter() || this.providerKey(booking.providerId) === this.providerFilter()) &&
      (!this.dateFilter() || booking.date === this.dateFilter()),
    );
  });
  /** Table paging (2026-12-09): shared pager, back to page 1 when the list changes. */
  protected readonly pagedBookings = pagedList(this.filteredBookings, 10);

  constructor() {
    inject(CompaniesApi).getCompanies().subscribe({ next: (list) => this.companies.set(list), error: () => undefined });
    this.load();
  }

  protected providerName(id: string): string {
    return this.companies().find((company) => company.id === id)?.name || 'Unknown provider';
  }

  protected statusCount(status: string): number {
    return this.bookings().filter((booking) => String(booking.status) === status).length;
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    try {
      // BookingsApi queries the shared /auth/booking-events resource with recordType=booking.
      this.bookings.set(await this.bookingsApi.list());
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }

  protected resetFilters(): void {
    this.search.set(''); this.typeFilter.set(''); this.statusFilter.set(''); this.providerFilter.set(''); this.dateFilter.set('');
  }

  protected showDetails(booking: Booking): void { this.selectedBooking.set(booking); }
  protected closeDetails(): void { this.selectedBooking.set(null); }
  protected scheduledAt(booking: Booking): string { return [formatDay(booking.date), booking.time].filter(Boolean).join(', '); }
  protected readonly readable = readable;
  protected details(booking: Booking): string[] {
    return [
      `Type: ${booking.bookingType}`, `Status: ${booking.status}`,
      `Provider: ${this.providerName(booking.providerId)}`,
      `Date: ${booking.date}`, `Time: ${booking.time}`, `Guests: ${booking.guests}`, `Amount: ${booking.price} JOD`,
      ...(booking.details?.location ? [`Location: ${booking.details.location}`] : []),
      ...(booking.details?.notes ? [`Notes: ${booking.details.notes}`] : []),
    ];
  }
}
