import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { isValidDateRange } from '../../../utils/date-range';
import { P6CompanyContext, type CompanyContextResult } from '../../../services/p6-company-context';
import { P6CompanyActivityApi, type P6CompanyActivity, type SourceResult } from '../../../services/p6-company-activity';
import { buildFinancialRows, calendarDate, isExcludedStatus } from '../../../services/p6-page-logic';
import type { Company } from '../../../models/company';
import type { Order } from '../../../models/order';

interface DashboardMetric {
  id: string;
  label: string;
  source: string;
}

@Component({
  selector: 'app-company-dashboard-home',
  imports: [FormsModule, RouterLink, DecimalPipe],
  templateUrl: './company-dashboard-home.html',
  styleUrl: './company-dashboard-home.css',
})
export class CompanyDashboardHome {
  private readonly context = inject(P6CompanyContext);
  private readonly activityApi = inject(P6CompanyActivityApi);
  private uid = '';

  protected readonly contextState = signal<CompanyContextResult | null>(null);
  protected readonly companies = signal<Company[]>([]);
  protected readonly selectedCompanyId = signal('');
  protected readonly selectedCompanyName = signal('');
  protected readonly activity = signal<P6CompanyActivity | null>(null);
  protected readonly startDate = signal('');
  protected readonly endDate = signal('');
  protected readonly periodError = signal('');
  protected readonly selectedPeriod = signal('');
  protected readonly loading = signal(true);
  protected readonly loadingData = signal(false);
  protected readonly contextError = signal('');

  protected readonly metrics: DashboardMetric[] = [
    { id: 'sales', label: 'مبيعات بنود الشركة', source: 'Orders API — P1' },
    { id: 'rental-revenue', label: 'إيرادات التأجير', source: 'Rentals API — P2' },
    { id: 'products', label: 'المنتجات', source: 'Products API — P4' },
    { id: 'rented-items', label: 'عناصر قيد التأجير', source: 'Rentals API — P2' },
    { id: 'orders', label: 'الطلبات', source: 'Orders API — P1' },
    { id: 'bookings', label: 'الحجوزات', source: 'Bookings API — P3' },
    { id: 'catalog', label: 'عناصر الكتالوج', source: 'P5 Services / Packages / Venues / Catering' },
  ];

  constructor() {
    void this.loadContext();
  }

  protected async selectCompany(id: string): Promise<void> {
    const company = this.companies().find((candidate) => candidate.id === id && candidate.userId === this.uid);
    this.activity.set(null);
    this.selectedCompanyId.set(company?.id ?? '');
    this.selectedCompanyName.set(company?.name ?? '');
    if (!company) return;

    this.loadingData.set(true);
    try {
      this.activity.set(await this.activityApi.loadCompany(company.id));
    } finally {
      this.loadingData.set(false);
    }
  }

  protected applyPeriod(): void {
    const start = this.startDate();
    const end = this.endDate();
    if (!isValidDateRange(start, end)) {
      this.periodError.set('أدخل تاريخي بداية ونهاية صالحين، واجعل البداية قبل النهاية أو في اليوم نفسه.');
      this.selectedPeriod.set('');
      return;
    }

    this.periodError.set('');
    this.selectedPeriod.set(`${start} — ${end}`);
  }

  protected metricValue(id: string): string {
    const data = this.activity();
    if (!data) return '—';
    const rows = this.financialRows();
    switch (id) {
      case 'sales': return data.orders.state === 'loaded' && !this.periodError() ? this.money(rows.totals.sales) : '—';
      case 'rental-revenue': return data.rentals.state === 'loaded' && !this.periodError() ? this.money(rows.totals.rentals) : '—';
      case 'products': return this.count(data.products);
      case 'rented-items': return data.rentals.state === 'loaded'
        ? String(data.rentals.records.filter((rental) => rental.status === 'delivered').reduce((sum, rental) => sum + rental.quantity, 0))
        : '—';
      case 'orders': return data.orders.state === 'loaded' && !this.periodError() ? String(this.periodOrders().length) : '—';
      case 'bookings': return data.bookings.state === 'loaded' && !this.periodError() ? String(this.periodBookings().length) : '—';
      case 'catalog': return this.catalogCount();
      default: return '—';
    }
  }

  protected metricState(id: string): string {
    const data = this.activity();
    if (!data) return 'اختر شركة مملوكة للحساب';
    const state = id === 'sales' || id === 'orders' ? data.orders
      : id === 'rental-revenue' || id === 'rented-items' ? data.rentals
        : id === 'products' ? data.products
          : id === 'bookings' ? data.bookings
            : null;
    if (state?.state === 'error') return 'تعذر الاتصال بالمصدر؛ الرقم غير متاح';
    if (id === 'catalog' && [data.services, data.packages, data.venues, data.catering].some((item) => item.state === 'error')) {
      return 'بعض مصادر الكتالوج غير متاحة';
    }
    return 'بيانات مرتبطة بالشركة المختارة';
  }

  protected sourceCount<T>(source: SourceResult<T> | undefined): string {
    if (!source) return '—';
    return source.state === 'loaded' ? String(source.records.length) : '—';
  }

  protected sourceErrors(): string[] {
    const data = this.activity();
    if (!data) return [];
    return Object.entries(data)
      .filter(([, result]) => result.state === 'error')
      .map(([source, result]) => `${source}: ${result.state === 'error' ? result.message : ''}`);
  }

  protected topProducts(): { id: string; name: string; quantity: number }[] | null {
    const orders = this.activity()?.orders;
    if (!orders || orders.state === 'error') return null;
    if (this.periodError()) return [];
    const totals = new Map<string, { name: string; quantity: number }>();
    for (const order of this.periodOrders()) {
      if (isExcludedStatus(order.status)) continue;
      for (const item of order.items) {
        if (item.companyId !== this.selectedCompanyId() || !item.productId || !Number.isSafeInteger(item.quantity) || item.quantity < 1) continue;
        const row = totals.get(item.productId) ?? { name: item.productName, quantity: 0 };
        row.quantity += item.quantity;
        totals.set(item.productId, row);
      }
    }
    return [...totals.entries()].map(([id, row]) => ({ id, ...row })).sort((a, b) => b.quantity - a.quantity).slice(0, 5);
  }

  protected revenueByDate(): { date: string; sales: number; rentals: number; bookings: number }[] | null {
    const data = this.activity();
    if (!data || data.orders.state === 'error' || data.rentals.state === 'error' || data.bookings.state === 'error') return null;
    if (this.periodError()) return [];
    const rows = this.financialRows().rows;
    const byDate = new Map<string, { sales: number; rentals: number; bookings: number }>();
    for (const row of rows) {
      const totals = byDate.get(row.date) ?? { sales: 0, rentals: 0, bookings: 0 };
      if (row.kind === 'order') totals.sales += row.amount;
      if (row.kind === 'rental') totals.rentals += row.amount;
      if (row.kind === 'booking') totals.bookings += row.amount;
      byDate.set(row.date, totals);
    }
    return [...byDate.entries()].map(([date, totals]) => ({ date, ...totals }));
  }

  private async loadContext(): Promise<void> {
    this.loading.set(true);
    this.contextError.set('');
    try {
      const result = await this.context.load();
      this.contextState.set(result);
      if (result.kind === 'ready') {
        this.uid = result.uid;
        this.companies.set(result.companies);
        if (result.companies.length === 1) await this.selectCompany(result.companies[0].id);
      }
    } catch (error) {
      this.contextError.set(error instanceof Error ? error.message : 'تعذر التحقق من هوية الشركة.');
    } finally {
      this.loading.set(false);
    }
  }

  private periodOrders(): Order[] {
    const result = this.activity()?.orders;
    return result?.state === 'loaded' ? result.records.filter((order) => this.inPeriod(order.createdAt)) : [];
  }

  private periodRentals() {
    const result = this.activity()?.rentals;
    return result?.state === 'loaded' ? result.records.filter((rental) => this.inPeriod(rental.startDate)) : [];
  }

  private periodBookings() {
    const result = this.activity()?.bookings;
    return result?.state === 'loaded' ? result.records.filter((booking) => this.inPeriod(booking.date)) : [];
  }

  private financialRows() {
    const data = this.activity();
    if (!data) return buildFinancialRows('', '', '', { orders: [], rentals: [], bookings: [] });
    return buildFinancialRows(this.selectedCompanyId(), this.startDate(), this.endDate(), {
      orders: data.orders.state === 'loaded' ? data.orders.records : [],
      rentals: data.rentals.state === 'loaded' ? data.rentals.records : [],
      bookings: data.bookings.state === 'loaded' ? data.bookings.records : [],
    });
  }

  private inPeriod(value: string): boolean {
    const date = calendarDate(value);
    if (!date) return false;
    if (!this.startDate() && !this.endDate()) return true;
    if (!this.selectedPeriod()) return false;
    return date >= this.startDate() && date <= this.endDate();
  }

  private catalogCount(): string {
    const data = this.activity();
    if (!data) return '—';
    const collections = [data.services, data.packages, data.venues, data.catering];
    if (collections.some((collection) => collection.state === 'error')) return '—';
    return String(collections.reduce((total, collection) => total + (collection.state === 'loaded' ? collection.records.length : 0), 0));
  }

  private count<T>(result: SourceResult<T>): string {
    return result.state === 'loaded' ? String(result.records.length) : '—';
  }

  private money(value: number): string {
    return new Intl.NumberFormat('ar-JO', { style: 'currency', currency: 'JOD', maximumFractionDigits: 3 }).format(value);
  }
}
