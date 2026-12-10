import { UiEmptyState, UiIcon, UiPageHeader } from '../../../shared/ui';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, firstValueFrom, forkJoin, from, map, of, switchMap } from 'rxjs';
import { Rental } from '../../../models/rental';
import { AiError } from '../../../services/ai-api';
import { AiApiA, type AvailabilityAnswer } from '../../../services/ai-api.a';
import { RentalsApi } from '../../../services/rentals-api';
import {
  BLOCKING_STATUSES,
  parseIsoDate,
  toIsoDate,
  todayIso,
} from '../../../services/rental-rules';
import { MoneyPipe } from '../../../shared/i18n/locale';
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
  /** Label for the selector (equipment adds " (N in stock)"). */
  name: string;
  /** The raw product or listing name, sent to the availability assistant (#8). */
  productName: string;
  /** Equipment only: units in stock. */
  quantity: number;
  /** Services, venues and catering only. */
  availableDates: string[];
}

interface DayInfo {
  state: DayState;
  /** Equipment: "3/4" free units; other items: empty. */
  free: string;
  /** Equipment: free units as a number (used by the #8 local check). */
  units?: number;
  pending: number;
  text: string;
}

interface CalendarDay extends DayInfo {
  iso: string;
  day: number;
  past: boolean;
  today: boolean;
  /** Inside the dates of the last availability question (#8). */
  asked: boolean;
  label: string;
}

/** Inclusive day range of the last availability answer, highlighted on the calendar. */
interface AskedRange {
  start: string;
  end: string;
}

/** Longest range checked day by day for the local "N of M free" line. */
const MAX_LOCAL_DAYS = 366;

const ANSWER_LABEL: Record<AvailabilityAnswer['status'], string> = {
  available: 'Available',
  split: 'Available if split',
  partial: 'Partly available',
  unavailable: 'Not available',
};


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
  imports: [RouterLink, StatusBadge, MoneyPipe, UiPageHeader, UiIcon, UiEmptyState],
  templateUrl: './company-availability-calendar.html',
  styleUrls: ['../dashboard.css', './company-availability-calendar.css'],
})
export class CompanyAvailabilityCalendar {
  private readonly rentalsApi = inject(RentalsApi);
  private readonly rentalProducts = inject(RentalProducts);
  private readonly sources = inject(CalendarSources);
  private readonly companies = inject(RentalCompanies);
  private readonly ai = inject(AiApiA);
  private readonly today = todayIso();

  // #8 Availability Assistant, inline. Equipment items send their product name, so the
  // question only needs the quantity and dates.
  protected readonly askText = signal('');
  protected readonly askBusy = signal(false);
  protected readonly askError = signal('');
  protected readonly askInvalid = signal('');
  protected readonly answer = signal<AvailabilityAnswer | null>(null);
  protected readonly asked = signal<AskedRange | null>(null);
  protected readonly answerLabel = ANSWER_LABEL;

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
    const range = this.asked();

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toIsoDate(new Date(Date.UTC(year, month, d)));
      const info =
        item.kind === 'equipment' ? this.equipmentDay(item, iso) : this.listingDay(item, iso);
      const pendingText = info.pending
        ? `, ${info.pending} pending ${info.pending === 1 ? 'request' : 'requests'}`
        : '';
      const asked = !!range && range.start <= iso && iso <= range.end;
      cells.push({
        ...info,
        iso,
        day: d,
        past: iso < this.today,
        today: iso === this.today,
        asked,
        label: `${fullDate.format(new Date(`${iso}T00:00:00Z`))}: ${info.text}${pendingText}${asked ? ', in your question' : ''}`,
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

  /**
   * When the answer is about the selected equipment: the fewest units free on any asked day,
   * from this page's own rentals and stock (same rule as the calendar cells).
   */
  protected readonly localFree = computed(() => {
    const answer = this.answer();
    const range = this.asked();
    const item = this.item();
    if (!answer || !range || item?.kind !== 'equipment') return null;
    if (!sameItem(answer.request.item, item.productName)) return null;
    let free = item.quantity;
    let days = 0;
    for (
      let day = parseIsoDate(range.start)!;
      toIsoDate(day) <= range.end && days < MAX_LOCAL_DAYS;
      day = new Date(day.getTime() + 86_400_000), days++
    ) {
      free = Math.min(free, this.equipmentDay(item, toIsoDate(day)).units ?? 0);
    }
    return { free, total: item.quantity, name: item.productName };
  });

  /**
   * #8 on the company calendar: the answer for the company's own selected item. The AI server
   * only reads the request (quantity and dates); it searches every company's products, so its
   * verdict can name another company's stock. The decision comes from this calendar's numbers.
   */
  protected readonly ownAnswer = computed(() => {
    const local = this.localFree();
    const answer = this.answer();
    if (!local || !answer) return null;
    const wanted = answer.request.quantity;
    const status: AvailabilityAnswer['status'] =
      local.free >= wanted ? 'available' : local.free > 0 ? 'partial' : 'unavailable';
    const text =
      status === 'available'
        ? `Yes: ${local.free} of ${local.total} ${local.name} are free on every asked day, enough for ${wanted}.`
        : status === 'partial'
          ? `Not enough: only ${local.free} of ${local.total} ${local.name} are free on every asked day, and ${wanted} were asked for (${wanted - local.free} short).`
          : `No: all ${local.total} ${local.name} are booked on at least one of the asked days.`;
    return { status, text };
  });

  constructor() {
    this.load();
  }

  /** #8: ask the AI availability assistant, then show the asked dates on the calendar. */
  protected async ask(event: Event): Promise<void> {
    event.preventDefault();
    const text = this.askText().trim();
    if (!text) {
      this.askInvalid.set('Describe what you need, for example the quantity and dates.');
      return;
    }
    this.askInvalid.set('');
    this.askError.set('');
    this.askBusy.set(true);
    const item = this.item();
    try {
      const answer = await firstValueFrom(
        this.ai.checkAvailability({
          request: text,
          item: item?.kind === 'equipment' ? item.productName : undefined,
        }),
      );
      this.answer.set(answer);
      const start = answer.request?.startDate;
      const end = answer.request?.endDate || start;
      if (parseIsoDate(start) && parseIsoDate(end) && start <= end) {
        this.asked.set({ start, end });
        this.showMonthOf(start);
      } else {
        this.asked.set(null);
      }
    } catch (err) {
      this.askError.set(err instanceof AiError ? err.message : 'The check failed. Try again.');
    } finally {
      this.askBusy.set(false);
    }
  }

  /** Removes the asked-dates highlight from the calendar. */
  protected clearAsked(): void {
    this.asked.set(null);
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
            productName: p.name,
            quantity: p.quantity,
            availableDates: [],
          })),
          ...listings.items.map((l) => ({
            key: `${l.kind}:${l.id}`,
            kind: l.kind,
            id: l.id,
            name: l.name,
            productName: l.name,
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

  /** Dates from the AI answer: formatted when valid, shown as sent otherwise. */
  protected answerDate(iso: string | undefined): string {
    return parseIsoDate(iso) ? shortDateLabel(iso!) : (iso ?? '');
  }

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
      units: free,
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

/** True when the AI's item name and the product name refer to the same item (case-insensitive). */
function sameItem(asked: string | undefined, productName: string): boolean {
  const a = (asked ?? '').trim().toLowerCase();
  const b = productName.trim().toLowerCase();
  return !!a && !!b && (a === b || a.includes(b) || b.includes(a));
}

function firstOfMonth(iso: string): Date {
  const [y, m] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1));
}
