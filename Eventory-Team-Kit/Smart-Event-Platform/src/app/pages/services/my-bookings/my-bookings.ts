import { Component, computed, inject, type OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Booking, BookingType } from '../../../models/booking';
import { AuthService } from '../../../services/auth';
import { BookingCatalog } from '../../../services/booking-catalog';
import { BookingsApi } from '../../../services/bookings-api';
import { BookingSummary } from '../../booking-flow/booking-summary';

import { UiEmptyState, UiSkeletonGrid } from '../../../shared/ui';

@Component({
  selector: 'app-my-bookings',
  imports: [RouterLink, BookingSummary, UiEmptyState, UiSkeletonGrid],
  templateUrl: './my-bookings.html',
  styleUrls: ['./my-bookings.css'],
  styles: '.sk-booking { min-block-size: 140px; border-radius: var(--radius-md); } .chips { margin-block-end: var(--space-2); }',
})
export class MyBookings implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly bookings = inject(BookingsApi);
  private readonly catalog = inject(BookingCatalog);
  protected readonly rows = signal<Booking[]>([]);
  protected readonly names = signal<Record<string, string>>({});
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly filter = signal<BookingType | ''>('');
  protected readonly types: { value: BookingType | ''; label: string }[] = [
    { value: '', label: 'All' },
    { value: 'service', label: 'Services' },
    { value: 'venue', label: 'Venues' },
    { value: 'catering', label: 'Catering' },
  ];
  protected readonly visibleRows = computed(() => this.rows().filter((booking) =>
    !this.filter() || booking.bookingType === this.filter(),
  ));

  ngOnInit(): void { void this.reload(); }

  protected async reload(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const user = await this.auth.ready();
      if (!user) throw new Error('Log in to view your bookings.');
      const rows = await this.bookings.list({ customerId: user.uid });
      this.rows.set([...rows].sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)));
      this.names.set(await this.catalog.labels(rows));
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not load your bookings.');
    } finally {
      this.loading.set(false);
    }
  }
}
