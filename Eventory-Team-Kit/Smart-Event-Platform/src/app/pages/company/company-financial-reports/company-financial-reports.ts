import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { aiErrorMessage, type AiCard } from '../../../services/ai-api';
import { AiApiA, type PlannerEvent } from '../../../services/ai-api.a';
import { AiApiB, type PricingAdvice } from '../../../services/ai-api.b';
import { AdvancedSession } from '../../ai/b/advanced/advanced-session';
import { AiCards } from '../../../shared/ai/ai-cards';
import { isValidDateRange } from '../../../utils/date-range';
import {
  CompanyMetrics,
  bookingTotal,
  rentalTotal,
  salesTotal,
  type CompanyData,
  type Period,
} from '../company-metrics';

interface MonthRow {
  month: string;
  sales: number;
  rentals: number;
  bookings: number;
  total: number;
}

interface BudgetAdvice {
  budget: number;
  allocation: { category: string; amount: number; percent: number; notes: string }[];
  estimatedNeed: number;
  overBudget: boolean;
  savings: { idea: string; saves: number }[];
  warnings: string[];
  summary: string;
  cards: AiCard[];
}

/** Page 49 (P6 Amani). Revenue of the signed-in company only; definitions in company-metrics.ts. */
@Component({
  selector: 'app-company-financial-reports',
  imports: [FormsModule, RouterLink, AiCards],
  templateUrl: './company-financial-reports.html',
  styleUrl: './company-financial-reports.css',
})
export class CompanyFinancialReports {
  private readonly metricsSource = inject(CompanyMetrics);
  /** Page 49 serves /company (sales, rentals) and /provider (bookings), integration 2026-12-09. */
  protected readonly base = inject(Router).url.startsWith('/provider') ? '/provider' : '/company';
  protected readonly isProvider = this.base === '/provider';
  private readonly budgetApi = inject(AiApiA);
  private readonly pricingApi = inject(AiApiB);
  private readonly companySession = inject(AdvancedSession);

  protected readonly budgetEvent: PlannerEvent = { type: '', guests: 50, budget: undefined };
  protected readonly budgetErrors = signal<Record<string, string>>({});
  protected readonly budgetBusy = signal(false);
  protected readonly budgetError = signal('');
  protected readonly budgetAdvice = signal<BudgetAdvice | null>(null);
  protected readonly pricingBusy = signal(false);
  protected readonly pricingError = signal('');
  protected readonly pricingAdvice = signal<PricingAdvice | null>(null);

  protected readonly startDate = signal('');
  protected readonly endDate = signal('');
  protected readonly period = signal<Period | null>(null);
  protected readonly periodError = signal('');
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly noCompany = signal(false);
  protected readonly data = signal<CompanyData | null>(null);

  protected readonly totals = computed(() => {
    const data = this.data();
    const period = this.period();
    if (!data) return null;
    // Each account type counts only its own business; the other sources are 0.
    const sales = this.isProvider ? 0 : data.orders.ok ? salesTotal(data.orders.records, period) : null;
    const rentals = this.isProvider ? 0 : data.rentals.ok ? rentalTotal(data.rentals.records, period) : null;
    const bookings = !this.isProvider ? 0 : data.bookings.ok ? bookingTotal(data.bookings.records, period) : null;
    const total = sales === null || rentals === null || bookings === null ? null : round(sales + rentals + bookings);
    return { sales, rentals, bookings, total };
  });

  protected readonly months = computed<MonthRow[]>(() => {
    const data = this.data();
    if (!data) return [];
    const period = this.period();
    const keys = new Set<string>();
    const add = (date: string | undefined) => date && /^\d{4}-\d{2}/.test(date) && keys.add(date.slice(0, 7));
    if (data.orders.ok) data.orders.records.forEach((o) => add(o.createdAt));
    if (data.rentals.ok) data.rentals.records.forEach((r) => add(r.startDate));
    if (data.bookings.ok) data.bookings.records.forEach((b) => add(b.date));
    return [...keys]
      .sort()
      .map((month) => {
        const range = monthRange(month, period);
        if (!range) return null;
        const sales = !this.isProvider && data.orders.ok ? salesTotal(data.orders.records, range) : 0;
        const rentals = !this.isProvider && data.rentals.ok ? rentalTotal(data.rentals.records, range) : 0;
        const bookings = this.isProvider && data.bookings.ok ? bookingTotal(data.bookings.records, range) : 0;
        return { month, sales, rentals, bookings, total: round(sales + rentals + bookings) };
      })
      .filter((row): row is MonthRow => !!row && row.total > 0);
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

  protected async runBudget(): Promise<void> {
    const errors: Record<string, string> = {};
    if (!this.budgetEvent.type.trim()) errors['type'] = 'أدخل نوع المناسبة.';
    if (!Number.isInteger(Number(this.budgetEvent.guests)) || Number(this.budgetEvent.guests) < 1 || Number(this.budgetEvent.guests) > 100000) errors['guests'] = 'أدخل عدد ضيوف صحيحًا بين 1 و100000.';
    if (!Number.isFinite(Number(this.budgetEvent.budget)) || Number(this.budgetEvent.budget) <= 0) errors['budget'] = 'أدخل ميزانية مناسبة أكبر من صفر بالدينار الأردني.';
    this.budgetErrors.set(errors);
    if (Object.keys(errors).length) return;

    this.budgetBusy.set(true);
    this.budgetError.set('');
    this.budgetAdvice.set(null);
    try {
      this.budgetAdvice.set(await firstValueFrom(this.budgetApi.plan<BudgetAdvice>('budget', {
        ...this.budgetEvent,
        type: this.budgetEvent.type.trim(),
        guests: Number(this.budgetEvent.guests),
        budget: Number(this.budgetEvent.budget),
      })));
    } catch (error) {
      this.budgetError.set(aiErrorMessage(error));
    } finally {
      this.budgetBusy.set(false);
    }
  }

  protected async runPricing(): Promise<void> {
    this.pricingBusy.set(true);
    this.pricingError.set('');
    this.pricingAdvice.set(null);
    try {
      const companyId = await this.companySession.companyId();
      if (!companyId) throw new Error('لا يوجد معرّف شركة موثّق مرتبط بالحساب الحالي.');
      this.pricingAdvice.set(await firstValueFrom(this.pricingApi.pricingAdvisor({ companyId })));
    } catch (error) {
      this.pricingError.set(error instanceof Error ? error.message : aiErrorMessage(error));
    } finally {
      this.pricingBusy.set(false);
    }
  }

  protected priceChange(current: number, suggested: number | null): string {
    if (suggested === null || !current) return '';
    const percent = Math.round(((suggested - current) / current) * 100);
    return percent === 0 ? 'دون تغيير' : `${percent > 0 ? '+' : '−'}${Math.abs(percent)}%`;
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
    this.period.set(null);
    this.periodError.set('');
  }

  protected money(value: number | null): string {
    return value === null ? '—' : value.toFixed(3).replace(/\.?0+$/, '');
  }
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** The month's days, clipped to the selected period; null when they do not overlap. */
function monthRange(month: string, period: Period | null): Period | null {
  const start = month + '-01';
  const end = month + '-31';
  if (!period) return { start, end };
  const clipped = { start: start > period.start ? start : period.start, end: end < period.end ? end : period.end };
  return clipped.start <= clipped.end ? clipped : null;
}
