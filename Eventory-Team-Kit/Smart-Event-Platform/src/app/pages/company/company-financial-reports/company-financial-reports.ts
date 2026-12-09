import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { isValidDateRange } from '../../../utils/date-range';
import { P6CompanyContext, type CompanyContextResult } from '../../../services/p6-company-context';
import { P6CompanyActivityApi, type P6CompanyActivity, type SourceResult } from '../../../services/p6-company-activity';
import { buildFinancialRows, type P6FinancialRow } from '../../../services/p6-page-logic';
import type { Company } from '../../../models/company';

@Component({
  selector: 'app-company-financial-reports',
  imports: [FormsModule, RouterLink, DecimalPipe],
  templateUrl: './company-financial-reports.html',
  styleUrl: './company-financial-reports.css',
})
export class CompanyFinancialReports {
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
  protected readonly selectedPeriod = signal('');
  protected readonly periodError = signal('');
  protected readonly loading = signal(true);
  protected readonly loadingData = signal(false);
  protected readonly contextError = signal('');

  constructor() {
    void this.loadContext();
  }

  protected async selectCompany(id: string): Promise<void> {
    const company = this.companies().find((candidate) => candidate.id === id && candidate.userId === this.uid);
    this.selectedCompanyId.set(company?.id ?? '');
    this.selectedCompanyName.set(company?.name ?? '');
    this.activity.set(null);
    this.selectedPeriod.set('');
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

  protected totals(): { sales: string; rentals: string; bookings: string } {
    const data = this.activity();
    if (!data || !this.selectedPeriod()) return { sales: '—', rentals: '—', bookings: '—' };
    const rows = this.reportRows();
    return {
      sales: this.totalLabel(data.orders, rows.totals.sales),
      rentals: this.totalLabel(data.rentals, rows.totals.rentals),
      bookings: this.totalLabel(data.bookings, rows.totals.bookings),
    };
  }

  protected reportRows(): ReturnType<typeof buildFinancialRows> {
    const data = this.activity();
    if (!data || !this.selectedPeriod()) return buildFinancialRows('', '', '', { orders: [], rentals: [], bookings: [] });
    return buildFinancialRows(this.selectedCompanyId(), this.startDate(), this.endDate(), {
      orders: data.orders.state === 'loaded' ? data.orders.records : [],
      rentals: data.rentals.state === 'loaded' ? data.rentals.records : [],
      bookings: data.bookings.state === 'loaded' ? data.bookings.records : [],
    });
  }

  protected sourceErrors(): string[] {
    const data = this.activity();
    if (!data) return [];
    return Object.entries({ orders: data.orders, rentals: data.rentals, bookings: data.bookings })
      .filter(([, result]) => result.state === 'error')
      .map(([name, result]) => `${name}: ${result.state === 'error' ? result.message : ''}`);
  }

  protected isEmpty(): boolean {
    const data = this.activity();
    return Boolean(data && this.selectedPeriod() && !this.sourceErrors().length && !this.reportRows().rows.length);
  }

  protected kindLabel(kind: P6FinancialRow['kind']): string {
    return kind === 'order' ? 'بيع' : kind === 'rental' ? 'تأجير' : 'حجز';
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

  private totalLabel<T>(source: SourceResult<T>, amount: number): string {
    if (source.state === 'error') return 'غير متاح';
    return new Intl.NumberFormat('ar-JO', { style: 'currency', currency: 'JOD', maximumFractionDigits: 3 }).format(amount);
  }
}
