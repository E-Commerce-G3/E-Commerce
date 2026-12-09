import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { isValidDateRange } from '../../../utils/date-range';
import {
  CompanyMetrics,
  bookingTotal,
  inPeriod,
  rentalTotal,
  salesTotal,
  type CompanyData,
  type Period,
  type SourceResult,
} from '../company-metrics';

interface DashboardMetric {
  label: string;
  value: string | null;
  note: string;
}

/** Page 41 (P6 Amani). Live figures for the signed-in company only (see company-metrics.ts). */
@Component({
  selector: 'app-company-dashboard-home',
  imports: [FormsModule, RouterLink],
  templateUrl: './company-dashboard-home.html',
  styleUrl: './company-dashboard-home.css',
})
export class CompanyDashboardHome {
  private readonly metricsSource = inject(CompanyMetrics);

  protected readonly startDate = signal('');
  protected readonly endDate = signal('');
  protected readonly periodError = signal('');
  protected readonly period = signal<Period | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly noCompany = signal(false);
  protected readonly data = signal<CompanyData | null>(null);

  protected readonly metrics = computed<DashboardMetric[]>(() => {
    const data = this.data();
    if (!data) return [];
    const period = this.period();
    const value = <T>(source: SourceResult<T>, read: (records: T[]) => string) => (source.ok ? read(source.records) : null);
    const jod = (amount: number) => amount.toFixed(3).replace(/\.?0+$/, '') + ' JOD';
    return [
      { label: 'إجمالي المبيعات', value: value(data.orders, (o) => jod(salesTotal(o, period))), note: 'طلبات مؤكدة أو مشحونة أو مسلّمة' },
      { label: 'إيرادات التأجير', value: value(data.rentals, (r) => jod(rentalTotal(r, period))), note: 'تأجيرات معتمدة أو مسلّمة أو مرتجعة' },
      { label: 'المنتجات النشطة', value: value(data.products, (p) => String(p.filter((x) => (x.availability as { available?: boolean } | null)?.available !== false).length)), note: 'من أصل منتجات الشركة' },
      { label: 'العناصر المؤجرة حاليًا', value: value(data.rentals, (r) => String(r.filter((x) => x.status === 'delivered').reduce((s, x) => s + (Number(x.quantity) || 0), 0))), note: 'تأجيرات بحالة «تم التسليم»' },
      { label: 'الطلبات', value: value(data.orders, (o) => String(o.filter((x) => inPeriod(x.createdAt, period)).length)), note: 'كل الحالات' },
      { label: 'الحجوزات', value: value(data.bookings, (b) => String(b.filter((x) => inPeriod(x.date, period)).length)), note: 'كل الحالات' },
      { label: 'الخدمات', value: value(data.services, (s) => String(s.length)), note: 'خدمات منشورة' },
    ];
  });

  protected readonly partialFailure = computed(() => {
    const data = this.data();
    return !!data && [data.orders, data.rentals, data.bookings, data.products, data.services].some((s) => !s.ok);
  });

  protected readonly pendingWork = computed(() => {
    const data = this.data();
    if (!data) return [];
    const count = <T>(source: SourceResult<T>, match: (record: T) => boolean) => (source.ok ? source.records.filter(match).length : null);
    return [
      { label: 'طلبات بانتظار التأكيد', value: count(data.orders, (o) => o.status === 'pending'), route: '/company/orders' },
      { label: 'تأجيرات بانتظار الموافقة', value: count(data.rentals, (r) => r.status === 'pending'), route: '/company/rentals' },
      { label: 'حجوزات بانتظار الموافقة', value: count(data.bookings, (b) => b.status === 'pending'), route: '/company/bookings' },
    ];
  });

  protected readonly topProducts = computed(() => {
    const data = this.data();
    if (!data?.orders.ok) return [];
    const totals = new Map<string, { name: string; quantity: number }>();
    for (const order of data.orders.records) {
      if (!['confirmed', 'shipped', 'delivered'].includes(order.status) || !inPeriod(order.createdAt, this.period())) continue;
      for (const item of order.items) {
        if (item.companyId !== data.company.id) continue;
        const entry = totals.get(item.productId) ?? { name: item.productName, quantity: 0 };
        entry.quantity += Number(item.quantity) || 0;
        totals.set(item.productId, entry);
      }
    }
    return [...totals.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5);
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(false);
    try {
      const data = await this.metricsSource.load();
      this.noCompany.set(!data);
      this.data.set(data);
    } catch {
      this.loadError.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected applyPeriod(): void {
    const start = this.startDate();
    const end = this.endDate();
    if (!isValidDateRange(start, end)) {
      this.periodError.set('أدخل تاريخي بداية ونهاية صالحين، واجعل البداية قبل النهاية أو في اليوم نفسه.');
      return;
    }
    this.periodError.set('');
    this.period.set({ start, end });
  }

  protected clearPeriod(): void {
    this.startDate.set('');
    this.endDate.set('');
    this.periodError.set('');
    this.period.set(null);
  }
}
