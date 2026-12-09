import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, firstValueFrom, forkJoin, of } from 'rxjs';
import { aiErrorMessage, type AiCard } from '../../../services/ai-api';
import { AiApiA, type PlannerEvent } from '../../../services/ai-api.a';
import { CompaniesApi } from '../../../services/companies-api';
import { companyApiErrorKind } from '../../../services/company-api-dto';
import { P6CompanyDataApi, type P6ProductRecord, type P6ReviewRecord, type P6ServiceRecord } from '../../../services/p6-company-data';
import { filterRecordsByCompanyId } from '../../../services/p6-company-data-utils';
import type { Company } from '../../../models/company';
import type { Venue } from '../../../models/venue';
import type { Catering } from '../../../models/catering';
import { AiCards } from '../../../shared/ai/ai-cards';

interface SustainabilityAdvice {
  score: number;
  summary: string;
  actions: { area: string; action: string; impact: string; costEffect: string }[];
  avoid: string[];
  cards: AiCard[];
}

@Component({
  selector: 'app-companies-listing',
  imports: [RouterLink, FormsModule, AiCards],
  templateUrl: './companies-listing.html',
  styleUrl: './companies-listing.css',
})
export class CompaniesListing {
  private readonly companiesApi = inject(CompaniesApi);
  private readonly teamDataApi = inject(P6CompanyDataApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sustainabilityApi = inject(AiApiA);
  protected readonly sustainabilityEvent: PlannerEvent = { type: '', guests: 50 };
  protected readonly sustainabilityErrors = signal<Record<string, string>>({});
  protected readonly sustainabilityBusy = signal(false);
  protected readonly sustainabilityError = signal('');
  protected readonly sustainabilityAdvice = signal<SustainabilityAdvice | null>(null);
  protected readonly companies = signal<Company[]>([]);
  protected readonly products = signal<P6ProductRecord[] | null | undefined>(undefined);
  protected readonly services = signal<P6ServiceRecord[] | null | undefined>(undefined);
  protected readonly reviews = signal<P6ReviewRecord[] | null | undefined>(undefined);
  protected readonly venues = signal<Venue[] | null | undefined>(undefined);
  protected readonly catering = signal<Catering[] | null | undefined>(undefined);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly loadErrorMessage = signal('');
  protected readonly typeFilter = signal('');
  protected readonly locationFilter = signal('');
  protected readonly searchTerm = signal('');
  protected readonly companyTypes = computed(() => [...new Set(this.companies().map((company) => company.type))]);
  protected readonly companyLocations = computed(() => [...new Set(this.companies().map((company) => company.location).filter(Boolean))]);
  protected readonly filteredCompanies = computed(() => {
    const term = this.searchTerm().trim().toLocaleLowerCase();
    return this.companies().filter((company) =>
      (!this.typeFilter() || company.type === this.typeFilter()) &&
      (!this.locationFilter() || company.location === this.locationFilter()) &&
      (!term || `${company.name} ${company.location} ${company.description}`.toLocaleLowerCase().includes(term)),
    );
  });

  constructor() {
    this.loadCompanies();

    forkJoin({
      products: this.teamDataApi.getProducts().pipe(catchError(() => of(null))),
      services: this.teamDataApi.getServices().pipe(catchError(() => of(null))),
      reviews: this.teamDataApi.getReviews().pipe(catchError(() => of(null))),
      venues: this.teamDataApi.getVenues().pipe(catchError(() => of(null))),
      catering: this.teamDataApi.getCatering().pipe(catchError(() => of(null))),
    }).pipe(takeUntilDestroyed()).subscribe(({ products, services, reviews, venues, catering }) => {
      this.products.set(products);
      this.services.set(services);
      this.reviews.set(reviews);
      this.venues.set(venues);
      this.catering.set(catering);
    });
  }

  protected retryCompaniesLoad(): void {
    this.loadCompanies();
  }

  private loadCompanies(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.loadErrorMessage.set('');
    this.companiesApi.getCompanies({ status: 'visible' }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (companies) => {
        this.companies.set(companies);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loadError.set(true);
        this.loadErrorMessage.set(this.companiesErrorMessage(error));
        this.loading.set(false);
      },
    });
  }

  private companiesErrorMessage(error: unknown): string {
    switch (companyApiErrorKind(error)) {
      case 'not-found': return 'Companies API لم يعثر على المورد المطلوب (404).';
      case 'network': return 'تعذر الاتصال بـ Companies API. تحقق من الاتصال ثم أعد المحاولة.';
      case 'server': return 'Companies API يواجه خطأ في الخادم. أعد المحاولة لاحقًا.';
      default: return 'تعذر تحميل الشركات بسبب طلب غير صالح.';
    }
  }

  protected productCount(companyId: string): string | number {
    const records = this.products();
    if (records === undefined) return 'جار التحميل';
    if (records === null) return 'غير متاح';
    return filterRecordsByCompanyId(records, companyId).length;
  }

  protected serviceCount(companyId: string): string | number {
    const records = this.services();
    if (records === undefined) return 'جار التحميل';
    if (records === null) return 'غير متاح';
    return filterRecordsByCompanyId(records, companyId).length;
  }

  protected ratingSummary(): string {
    const records = this.reviews();
    if (records === undefined) return 'جار التحميل';
    if (records === null) return 'غير متاح';
    if (!records.length) return 'لا توجد مراجعات';
    return 'بانتظار اعتماد targetType';
  }

  protected venueCount(companyId: string): string | number {
    const records = this.venues();
    if (records === undefined) return 'جار التحميل';
    if (records === null) return 'غير متاح';
    return filterRecordsByCompanyId(records, companyId).length;
  }

  protected cateringCount(companyId: string): string | number {
    const records = this.catering();
    if (records === undefined) return 'جار التحميل';
    if (records === null) return 'غير متاح';
    return filterRecordsByCompanyId(records, companyId).length;
  }

  protected async runSustainability(): Promise<void> {
    const errors: Record<string, string> = {};
    if (!this.sustainabilityEvent.type.trim()) errors['type'] = 'أدخل نوع المناسبة.';
    if (!Number.isInteger(Number(this.sustainabilityEvent.guests)) || Number(this.sustainabilityEvent.guests) < 1 || Number(this.sustainabilityEvent.guests) > 100000) errors['guests'] = 'أدخل عدد ضيوف صحيحًا بين 1 و100000.';
    if (this.sustainabilityEvent.budget !== undefined && (!Number.isFinite(Number(this.sustainabilityEvent.budget)) || Number(this.sustainabilityEvent.budget) < 0)) errors['budget'] = 'أدخل ميزانية صالحة أو اتركها فارغة.';
    this.sustainabilityErrors.set(errors);
    if (Object.keys(errors).length) return;

    this.sustainabilityBusy.set(true);
    this.sustainabilityError.set('');
    this.sustainabilityAdvice.set(null);
    try {
      const event: PlannerEvent = { ...this.sustainabilityEvent, type: this.sustainabilityEvent.type.trim(), guests: Number(this.sustainabilityEvent.guests) };
      if (event.budget == null || !Number.isFinite(Number(event.budget))) delete event.budget;
      if (!event.date) delete event.date;
      if (!event.location?.trim()) delete event.location;
      if (!event.needs?.trim()) delete event.needs;
      this.sustainabilityAdvice.set(await firstValueFrom(this.sustainabilityApi.plan<SustainabilityAdvice>('sustainability', event)));
    } catch (error) {
      this.sustainabilityError.set(aiErrorMessage(error));
    } finally {
      this.sustainabilityBusy.set(false);
    }
  }
}
