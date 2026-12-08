import { Component, computed, inject, signal } from '@angular/core';
import { catchError, forkJoin, from, map, of, switchMap } from 'rxjs';
import { Rental } from '../../../models/rental';
import { RentalsApi } from '../../../services/rentals-api';
import { BLOCKING_STATUSES, toIsoDate, todayIso } from '../../../services/rental-rules';
import { StatusBadge } from '../../../shared/status-badge/status-badge';
import { shortDateLabel } from '../../rentals/rental-format';
import { RentalProduct, RentalProducts } from '../../rentals/rental-products';
import { RentalCompanies } from '../../rentals/rental-companies';
import { Booking, CalendarSources, ListingKind } from './calendar-sources';

// Page 47 — Availability Calendar (company). Owner: P2 — Ghaith. Task: GHA-09 in tasks/ghaith.md.
// Brief: view booked and available dates for equipment, services and venues.
//
// Equipment (Saif's products + rentals): units free per day. Only approved and delivered rentals
// hold stock (GHA-02); pending requests are a marker and don't reduce availability.
// Services, venues and catering (Lujain): a day is available when it is in `availableDates`,
// booked when a booking holds it (even if the date is no longer offered), otherwise not offered.
// Booking statuses are only proposed (AGENTS.md), so the rentals rule is assumed:
// approved and completed hold the date, pending is a marker, anything else is ignored.
// Each source loads on its own: if one teammate's API fails, the others still show.

type DayState = 'free' | 'partial' | 'full' | 'off';
type ItemKind = 'equipment' | ListingKind;
type Source = 'rentals' | 'listings' | 'bookings';

const BOOKING_HOLDS = ['approved', 'completed'];
const CLOSED = ['rejected', 'cancelled'];

interface CalendarItem {
  key: string;
  kind: ItemKind;
  id: string;
  name: string;
  /** Equipment only: units in stock. */
  quantity: number;
  /** Services, venues and catering only. */
  availableDates: string[];
}

interface DayInfo {
  state: DayState;
  /** Equipment: "3/4" free units; other items: empty. */
  free: string;
  pending: number;
  text: string;
}

interface CalendarDay extends DayInfo {
  iso: string;
  day: number;
  past: boolean;
  today: boolean;
  label: string;
}

/** One row of the month list: a rental (equipment) or a booking (other items). */
interface MonthEntry {
  id: string;
  dates: string;
  detail: string;
  status: string;
}

const KIND_LABEL: Record<ItemKind, string> = {
  equipment: 'Equipment',
  service: 'Services',
  venue: 'Venues',
  catering: 'Catering',
};

const SOURCE_LABEL: Record<Source, string> = {
  rentals: 'equipment and rentals',
  listings: 'services, venues and catering',
  bookings: 'bookings',
};

const monthTitle = new Intl.DateTimeFormat('en', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const fullDate = new Intl.DateTimeFormat('en', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

@Component({
  selector: 'app-company-availability-calendar',
  imports: [StatusBadge],
  templateUrl: './company-availability-calendar.html',
  styleUrl: './company-availability-calendar.css',
})
export class CompanyAvailabilityCalendar {
  private readonly rentalsApi = inject(RentalsApi);
  private readonly rentalProducts = inject(RentalProducts);
  private readonly sources = inject(CalendarSources);
  private readonly companies = inject(RentalCompanies);
  private readonly today = todayIso();

  protected readonly weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  protected readonly loading = signal(true);
  /** True when the signed-in account has no company profile. */
  protected readonly noCompany = signal(false);
  /** Sources that couldn't be loaded; the rest still show. */
  protected readonly failed = signal<Source[]>([]);
  protected readonly items = signal<CalendarItem[]>([]);
  private readonly rentals = signal<Rental[]>([]);
  private readonly bookings = signal<Booking[]>([]);
  protected readonly itemKey = signal('');
  /** First day of the shown month, UTC. */
  protected readonly month = signal(firstOfMonth(this.today));

  /** Items grouped for the selector, in a fixed order. */
  protected readonly groups = computed(() =>
    (Object.keys(KIND_LABEL) as ItemKind[])
      .map((kind) => ({
        label: KIND_LABEL[kind],
        items: this.items().filter((i) => i.kind === kind),
      }))
      .filter((g) => g.items.length),
  );

  protected readonly item = computed(
    () => this.items().find((i) => i.key === this.itemKey()) ?? null,
  );
  protected readonly isEquipment = computed(() => this.item()?.kind === 'equipment');
  protected readonly title = computed(() => monthTitle.format(this.month()));
  protected readonly failedText = computed(() =>
    this.failed()
      .map((s) => SOURCE_LABEL[s])
      .join(' and '),
  );

  private readonly itemRentals = computed(() => {
    const item = this.item();
    return item?.kind === 'equipment' ? this.rentals().filter((r) => r.productId === item.id) : [];
  });

  private readonly itemBookings = computed(() => {
    const item = this.item();
    return item && item.kind !== 'equipment'
      ? this.bookings().filter(
          (b) => b.itemId === item.id && (!b.bookingType || b.bookingType === item.kind),
        )
      : [];
  });

  /** Leading blanks, then one cell per day of the month. */
  protected readonly cells = computed<(CalendarDay | null)[]>(() => {
    const item = this.item();
    if (!item) return [];
    const start = this.month();
    const year = start.getUTCFullYear();
    const month = start.getUTCMonth();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const cells: (CalendarDay | null)[] = Array(start.getUTCDay()).fill(null);

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toIsoDate(new Date(Date.UTC(year, month, d)));
      const info =
        item.kind === 'equipment' ? this.equipmentDay(item, iso) : this.listingDay(item, iso);
      const pendingText = info.pending
        ? `, ${info.pending} pending ${info.pending === 1 ? 'request' : 'requests'}`
        : '';
      cells.push({
        ...info,
        iso,
        day: d,
        past: iso < this.today,
        today: iso === this.today,
        label: `${fullDate.format(new Date(`${iso}T00:00:00Z`))}: ${info.text}${pendingText}`,
      });
    }
    return cells;
  });

  /** Rentals or bookings in the shown month, by start date. */
  protected readonly monthEntries = computed<MonthEntry[]>(() => {
    const m = this.month();
    const start = toIsoDate(m);
    const end = toIsoDate(new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0)));
    if (this.isEquipment()) {
      return this.itemRentals()
        .filter((r) => r.startDate <= end && r.endDate >= start && !CLOSED.includes(r.status))
        .sort((a, b) => a.startDate.localeCompare(b.startDate))
        .map((r) => ({
          id: r.id,
          dates: `${shortDateLabel(r.startDate)} – ${shortDateLabel(r.endDate)}`,
          detail: `${r.quantity} units`,
          status: r.status,
        }));
    }
    return this.itemBookings()
      .filter((b) => b.date >= start && b.date <= end && !CLOSED.includes(b.status))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((b) => ({
        id: b.id,
        dates: shortDateLabel(b.date),
        detail: b.guests ? `${b.guests} guests` : '',
        status: b.status,
      }));
  });

  /** For services, venues and catering: the first offered date from today on. */
  protected readonly nextOffered = computed(
    () =>
      this.item()
        ?.availableDates.filter((d) => d >= this.today)
        .sort()[0] ?? null,
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    // The signed-in company's id (`companies.userId` = Firebase uid, see rental-companies.ts).
    from(this.companies.currentId())
      .pipe(switchMap((company) => (company ? this.loadFor(company) : of(null))))
      .subscribe((result) => {
        this.noCompany.set(!result);
        if (!result) {
          this.loading.set(false);
          return;
        }
        const { equipment, listings, bookings } = result;
        const items: CalendarItem[] = [
          ...equipment.products.map((p) => ({
            key: `equipment:${p.id}`,
            kind: 'equipment' as const,
            id: p.id,
            name: `${p.name} (${p.quantity} in stock)`,
            quantity: p.quantity,
            availableDates: [],
          })),
          ...listings.items.map((l) => ({
            key: `${l.kind}:${l.id}`,
            kind: l.kind,
            id: l.id,
            name: l.name,
            quantity: 0,
            availableDates: l.availableDates,
          })),
        ];
        this.items.set(items);
        this.rentals.set(equipment.rentals);
        this.bookings.set(bookings.items);
        const failed: Source[] = [];
        if (equipment.failed) failed.push('rentals');
        if (listings.failed) failed.push('listings');
        if (bookings.failed) failed.push('bookings');
        this.failed.set(failed);
        // Keep the chosen item after a reload if it still exists.
        if (!items.some((i) => i.key === this.itemKey())) this.itemKey.set(items[0]?.key ?? '');
        this.loading.set(false);
      });
  }

  /** Every source for one company; each one fails on its own. */
  private loadFor(company: string) {
    return forkJoin({
      equipment: forkJoin({
        rentals: this.rentalsApi.listByCompany(company),
        products: this.rentalProducts.rentableByCompany(company),
      }).pipe(
        map((r) => ({ ...r, failed: false })),
        catchError(() =>
          of({ rentals: [] as Rental[], products: [] as RentalProduct[], failed: true }),
        ),
      ),
      listings: this.sources.listings(company),
      bookings: this.sources.bookings(company),
    });
  }

  protected shiftMonth(step: number): void {
    const m = this.month();
    this.month.set(new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + step, 1)));
  }

  protected thisMonth(): void {
    this.month.set(firstOfMonth(this.today));
  }

  protected showMonthOf(iso: string): void {
    this.month.set(firstOfMonth(iso));
  }

  protected readonly dateLabel = shortDateLabel;

  private equipmentDay(item: CalendarItem, iso: string): DayInfo {
    const covering = this.itemRentals().filter((r) => r.startDate <= iso && iso <= r.endDate);
    const booked = covering
      .filter((r) => BLOCKING_STATUSES.includes(r.status))
      .reduce((sum, r) => sum + r.quantity, 0);
    const pending = covering.filter((r) => r.status === 'pending').length;
    const free = Math.max(0, item.quantity - booked);
    const state: DayState = booked === 0 ? 'free' : free === 0 ? 'full' : 'partial';
    return {
      state,
      free: `${free}/${item.quantity}`,
      pending,
      text: `${free} of ${item.quantity} free`,
    };
  }

  private listingDay(item: CalendarItem, iso: string): DayInfo {
    const onDay = this.itemBookings().filter((b) => b.date === iso);
    const held = onDay.some((b) => BOOKING_HOLDS.includes(b.status));
    const pending = onDay.filter((b) => b.status === 'pending').length;
    const offered = item.availableDates.includes(iso);
    const state: DayState = held ? 'full' : offered ? 'free' : 'off';
    return {
      state,
      free: '',
      pending,
      text: held ? 'booked' : offered ? 'available' : 'not offered',
    };
  }
}

function firstOfMonth(iso: string): Date {
  const [y, m] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1));
}
