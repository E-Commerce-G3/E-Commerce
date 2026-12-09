import { Component, inject, type OnInit, signal } from '@angular/core';
import type { Booking } from '../../../models/booking';
import { AuthService } from '../../../services/auth';
import { BookingCatalog } from '../../../services/booking-catalog';
import { BookingsApi } from '../../../services/bookings-api';
import { BookingSummary } from '../../booking-flow/booking-summary';

@Component({
  selector: 'app-company-manage-bookings',
  imports: [BookingSummary],
  templateUrl: './company-manage-bookings.html',
  styleUrl: '../../booking-flow/eventory-flow.css',
})
export class CompanyManageBookings implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly bookings = inject(BookingsApi);
  private readonly catalog = inject(BookingCatalog);
  private providerId = '';

  protected readonly rows = signal<Booking[]>([]);
  protected readonly names = signal<Record<string, string>>({});
  protected readonly loading = signal(true);
  protected readonly busyId = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly changed = signal('');

  ngOnInit(): void { void this.reload(); }

  protected async reload(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.providerId = '';
    this.rows.set([]);
    try {
      const access = await this.auth.sessionAccess();
      const role = access?.account?.accountType;
      if (!access || (role !== 'company' && role !== 'serviceProvider')) {
        throw new Error('Log in with an active company or service provider account.');
      }
      const provider = await this.catalog.provider(access.user.uid);
      if (!provider) {
        throw new Error('A company profile must be linked to this account before booking requests appear.');
      }
      this.providerId = provider.id;
      const rows = await this.bookings.list({ providerId: provider.id });
      this.rows.set([...rows].sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending') ||
        `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)));
      this.names.set(await this.catalog.labels(rows));
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not load booking requests.');
    } finally {
      this.loading.set(false);
    }
  }

  protected async changeStatus(booking: Booking, status: 'approved' | 'rejected' | 'completed' | 'cancelled'): Promise<void> {
    if (this.busyId() || booking.providerId !== this.providerId || !this.providerId) {
      return;
    }
    this.busyId.set(booking.id);
    this.error.set('');
    this.changed.set('');
    try {
      const access = await this.auth.sessionAccess();
      const role = access?.account?.accountType;
      const provider = access && (role === 'company' || role === 'serviceProvider')
        ? await this.catalog.provider(access.user.uid)
        : null;
      if (!provider || provider.id !== this.providerId) {
        throw new Error('This booking is not part of your company.');
      }
      const current = await this.bookings.find(booking.id);
      if (!current || current.providerId !== provider.id || current.status !== booking.status) {
        throw new Error('This request has already changed. Reload your booking requests.');
      }

      const updated = await this.bookings.updateStatus(current.id, status);
      this.rows.update((rows) => rows.map((row) => row.id === updated.id ? updated : row));
      this.changed.set(`Booking #${updated.id} ${status}.`);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not update the request.');
    } finally {
      this.busyId.set(null);
    }
  }
}
