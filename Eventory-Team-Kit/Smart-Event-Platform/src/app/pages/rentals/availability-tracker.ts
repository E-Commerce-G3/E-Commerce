import { Component, computed, input, output, signal } from '@angular/core';
import { dailyRentalAvailability, type InventoryBalance } from '../../services/inventory-stock';
import { UiIcon } from '../../shared/ui';

type DayState = 'ok' | 'short' | 'full' | 'off';

interface TrackerDay {
  date: string;
  weekday: string;
  day: string;
  month: string;
  free: number | null;
  state: DayState;
  selected: boolean;
  label: string;
}

const PAGE = 14;
const DAY_MS = 86_400_000;

function addDays(iso: string, days: number): string {
  return new Date(Date.parse(iso + 'T00:00:00Z') + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Rental availability tracker (2026-12-10): units left on each day, two weeks at a time.
 * Uses the same inventory rule as the request check (approved and delivered rentals and
 * committed sales hold stock), so a day that shows "Full" can't be requested. Clicking a free
 * day picks it as a date. Text carries the state, colour only reinforces it.
 */
@Component({
  selector: 'app-availability-tracker',
  imports: [UiIcon],
  template: `
    <div class="tracker">
      <div class="tracker-head">
        <p class="body-meta" aria-live="polite">{{ rangeLabel() }}</p>
        <div class="tracker-nav">
          <button type="button" class="btn-icon" aria-label="Previous two weeks" [disabled]="page() === 0" (click)="page.set(page() - 1)">
            <ui-icon name="chevron-left" [size]="16" />
          </button>
          <button type="button" class="btn-icon" aria-label="Next two weeks" [disabled]="!hasNext()" (click)="page.set(page() + 1)">
            <ui-icon name="chevron-right" [size]="16" />
          </button>
        </div>
      </div>
      <ol class="days">
        @for (d of days(); track d.date) {
          <li>
            <button
              type="button"
              [class]="'day ' + d.state"
              [class.selected]="d.selected"
              [disabled]="d.state === 'off' || d.state === 'full'"
              [attr.aria-pressed]="d.selected"
              [attr.aria-label]="d.label"
              (click)="pick.emit(d.date)"
            >
              <span class="wd">{{ d.weekday }}</span>
              <span class="num">{{ d.day }}</span>
              <span class="mo">{{ d.month }}</span>
              <span class="left">
                @switch (d.state) {
                  @case ('off') { — }
                  @case ('full') { Full }
                  @default { {{ d.free }} left }
                }
              </span>
            </button>
          </li>
        }
      </ol>
      <ul class="legend" aria-label="Legend">
        <li><span class="swatch ok"></span> Enough for your quantity</li>
        <li><span class="swatch short"></span> Fewer left than you want</li>
        <li><span class="swatch full"></span> Fully booked</li>
      </ul>
    </div>
  `,
  styles: `
    .tracker { display: grid; gap: var(--space-3); }
    .tracker-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
    .tracker-head p { margin: 0; }
    .tracker-nav { display: flex; gap: var(--space-2); }
    .days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
    .day {
      display: grid; justify-items: center; gap: 2px; inline-size: 100%; min-block-size: 88px;
      padding: var(--space-2) var(--space-1); border: 1px solid var(--border); border-radius: var(--radius-md);
      background: var(--bg); color: var(--fg); font: inherit; cursor: pointer;
      transition: border-color 150ms ease, background-color 150ms ease;
    }
    .day:hover:not(:disabled) { border-color: var(--fg); }
    .day:disabled { cursor: not-allowed; }
    .wd, .mo { font-size: var(--text-xs); color: var(--muted); }
    .num { font-family: var(--font-display); font-size: var(--text-lg); font-weight: 600; line-height: 1.1; }
    .left { margin-block-start: 2px; font-size: var(--text-xs); font-weight: 600; }
    .ok .left { color: var(--success); }
    .short { background: color-mix(in oklab, var(--warn), transparent 90%); }
    .short .left { color: color-mix(in oklab, var(--warn), black 30%); }
    .full { background: color-mix(in oklab, var(--danger), transparent 92%); }
    .full .left { color: var(--danger); }
    .off { background: var(--surface); color: var(--muted); }
    .day.selected { border: 2px solid var(--accent); }
    .legend { display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-4); margin: 0; padding: 0; list-style: none; font-size: var(--text-xs); color: var(--muted); }
    .legend li { display: inline-flex; align-items: center; gap: var(--space-1); }
    .swatch { inline-size: 12px; block-size: 12px; border-radius: var(--radius-sm); border: 1px solid var(--border); }
    .swatch.ok { background: var(--bg); border-color: var(--success); }
    .swatch.short { background: color-mix(in oklab, var(--warn), transparent 70%); }
    .swatch.full { background: color-mix(in oklab, var(--danger), transparent 70%); }
    @media (max-width: 479px) { .day { min-block-size: 76px; } .num { font-size: var(--text-base); } }
    @media (prefers-reduced-motion: reduce) { .day { transition: none; } }
  `,
})
export class AvailabilityTracker {
  readonly balance = input.required<InventoryBalance>();
  /** First day that can be rented (today, or the product's first available day). */
  readonly from = input.required<string>();
  /** Last day that can be rented, or null when open-ended. */
  readonly until = input<string | null>(null);
  readonly startDate = input('');
  readonly endDate = input('');
  readonly quantity = input(1);
  readonly pick = output<string>();

  protected readonly page = signal(0);

  private readonly pageStart = computed(() => addDays(this.from(), this.page() * PAGE));
  protected readonly hasNext = computed(() => {
    const until = this.until();
    return !until || addDays(this.pageStart(), PAGE) <= until;
  });

  protected readonly days = computed<TrackerDay[]>(() => {
    const until = this.until();
    const wanted = Math.max(1, Number.isFinite(this.quantity()) ? this.quantity() : 1);
    const start = this.startDate();
    const end = this.endDate() || start;
    return dailyRentalAvailability(this.balance(), this.pageStart(), PAGE).map(({ date, free }) => {
      const outside = free === null || (!!until && date > until);
      const state: DayState = outside ? 'off' : free === 0 ? 'full' : free! < wanted ? 'short' : 'ok';
      const when = new Date(date + 'T00:00:00Z');
      const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, { ...o, timeZone: 'UTC' }).format(when);
      const status = state === 'off' ? 'not available' : state === 'full' ? 'fully booked' : `${free} left`;
      return {
        date,
        weekday: fmt({ weekday: 'short' }),
        day: fmt({ day: 'numeric' }),
        month: fmt({ month: 'short' }),
        free,
        state,
        selected: !!start && date >= start && date <= end,
        label: `${fmt({ weekday: 'long', day: 'numeric', month: 'long' })}: ${status}`,
      };
    });
  });

  protected readonly rangeLabel = computed(() => {
    const days = this.days();
    if (!days.length) return '';
    const fmt = (iso: string) =>
      new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z'));
    return `${fmt(days[0].date)} – ${fmt(days[days.length - 1].date)} · units left each day`;
  });
}
