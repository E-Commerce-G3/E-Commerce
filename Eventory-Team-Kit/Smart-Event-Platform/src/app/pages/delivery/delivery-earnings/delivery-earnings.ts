import { pagedList, UiEmptyState, UiIcon, UiPager } from '../../../shared/ui';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DELIVERY_SHARE_RATE } from '../../../services/delivery-pricing';
import {
  type DeliveryRow,
  DeliveryWorkspace,
  doneAt,
  earningOrders,
  earningRentals,
  type PartnerWork,
  rowsOf,
} from '../delivery-workspace';

type State = 'loading' | 'error' | 'no-provider' | 'ready';

const fils = (jod: number) => Math.round((Number(jod) || 0) * 1000);

// Delivery provider · Earnings: the delivery fee on each completed partner order and rental.
// Integration 2026-12-09 (Ahmad, P1). Rework 2026-12-10: a summary banner (total, this month, last
// month, completed deliveries), what each partner brought in, and a statement of every paid delivery.
@Component({
  selector: 'app-delivery-earnings',
  imports: [DatePipe, DecimalPipe, RouterLink, UiIcon, UiEmptyState, UiPager],
  templateUrl: './delivery-earnings.html',
  styleUrls: ['../../company/dashboard.css', '../../company/dashboard-kit.css', '../delivery.css', './delivery-earnings.css'],
})
export class DeliveryEarnings {
  private readonly workspace = inject(DeliveryWorkspace);

  protected readonly percent = Math.round(DELIVERY_SHARE_RATE * 100);
  protected readonly state = signal<State>('loading');
  protected readonly work = signal<PartnerWork[]>([]);
  protected readonly doneAt = doneAt;

  private readonly now = new Date();
  private readonly thisMonth = this.now.toISOString().slice(0, 7);
  private readonly lastMonth = new Date(Date.UTC(this.now.getUTCFullYear(), this.now.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);

  /** Every delivery that earned, newest first (same rule as partnerEarnings). */
  protected readonly statement = computed<DeliveryRow[]>(() =>
    this.work()
      .flatMap((w) => {
        const earning = new Set([
          ...earningOrders(w).map((o) => 'order-' + o.id),
          ...earningRentals(w).map((r) => 'rental-' + r.id),
        ]);
        return rowsOf(w).filter((row) => earning.has(row.key));
      })
      .sort((a, b) => doneAt(b).localeCompare(doneAt(a))),
  );
  protected readonly pagedStatement = pagedList(this.statement, 10);

  private sum(rows: readonly DeliveryRow[]): number {
    return rows.reduce((total, row) => total + fils(row.delivery.fee), 0) / 1000;
  }

  protected readonly total = computed(() => this.sum(this.statement()));
  protected readonly figures = computed(() => {
    const inMonth = (month: string) => this.statement().filter((r) => doneAt(r).startsWith(month));
    const count = this.statement().length;
    return [
      { label: 'This month', value: formatJod(this.sum(inMonth(this.thisMonth))), unit: 'JOD', note: `${inMonth(this.thisMonth).length} deliveries` },
      { label: 'Last month', value: formatJod(this.sum(inMonth(this.lastMonth))), unit: 'JOD', note: `${inMonth(this.lastMonth).length} deliveries` },
      { label: 'Deliveries paid', value: String(count), unit: '', note: 'Delivered or receipt confirmed' },
      { label: 'Average per delivery', value: formatJod(count ? Math.round((this.total() * 1000) / count) / 1000 : 0), unit: 'JOD', note: `Your ${this.percent}% fee` },
    ];
  });

  /** What each partner brought in, largest first, with its share of the total for the bar. */
  protected readonly byCompany = computed(() => {
    const total = fils(this.total());
    const groups = new Map<string, { name: string; count: number; fils: number }>();
    for (const row of this.statement()) {
      const group = groups.get(row.company) ?? { name: row.company, count: 0, fils: 0 };
      group.count++;
      group.fils += fils(row.delivery.fee);
      groups.set(row.company, group);
    }
    return [...groups.values()]
      .sort((a, b) => b.fils - a.fils)
      .map((g) => ({ name: g.name, count: g.count, amount: g.fils / 1000, share: total ? Math.round((g.fils / total) * 100) : 0 }));
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    try {
      const data = await this.workspace.load();
      if (!data) {
        this.state.set('no-provider');
        return;
      }
      this.work.set(await this.workspace.work(data));
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }
}

function formatJod(value: number): string {
  return value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 3 });
}
