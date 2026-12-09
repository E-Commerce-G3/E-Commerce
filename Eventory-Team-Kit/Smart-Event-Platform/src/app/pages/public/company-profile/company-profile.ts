import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, firstValueFrom, forkJoin, map, of, switchMap } from 'rxjs';
import { CompaniesApi } from '../../../services/companies-api';
import { companyApiErrorKind } from '../../../services/company-api-dto';
import { aiErrorMessage } from '../../../services/ai-api';
import { AiApiA } from '../../../services/ai-api.a';
import {
  P6CompanyDataApi,
  type P6PackageRecord,
  type P6ProductRecord,
  type P6ReviewRecord,
  type P6ServiceRecord,
} from '../../../services/p6-company-data';
import { filterRecordsByCompanyId } from '../../../services/p6-company-data-utils';
import type { Company } from '../../../models/company';
import type { Venue } from '../../../models/venue';
import type { Catering } from '../../../models/catering';

interface CompanyProfileLoad {
  company: Company | undefined;
  products: P6ProductRecord[] | null;
  services: P6ServiceRecord[] | null;
  packages: P6PackageRecord[] | null;
  reviews: P6ReviewRecord[] | null;
  venues: Venue[] | null;
  catering: Catering[] | null;
  companyError: boolean;
}

interface SupplierScore {
  id: string;
  name: string;
  inCompanies: boolean;
  score: number | null;
  confidence: 'none' | 'low' | 'medium' | 'high';
  parts: { label: string; score: number; weight: number; basis: string }[];
  summary: string;
  strengths: string[];
  improvements: string[];
}

@Component({
  selector: 'app-company-profile',
  imports: [RouterLink],
  templateUrl: './company-profile.html',
  styleUrl: './company-profile.css',
})
export class CompanyProfile {
  private readonly route = inject(ActivatedRoute);
  private readonly companiesApi = inject(CompaniesApi);
  private readonly teamDataApi = inject(P6CompanyDataApi);
  private readonly supplierApi = inject(AiApiA);
  protected readonly company = signal<Company | undefined>(undefined);
  protected readonly products = signal<P6ProductRecord[] | null>(null);
  protected readonly services = signal<P6ServiceRecord[] | null>(null);
  protected readonly packages = signal<P6PackageRecord[] | null>(null);
  protected readonly reviews = signal<P6ReviewRecord[] | null>(null);
  protected readonly venues = signal<Venue[] | null>(null);
  protected readonly catering = signal<Catering[] | null>(null);
  protected readonly supplierScore = signal<SupplierScore | null>(null);
  protected readonly supplierScoreLoading = signal(false);
  protected readonly supplierScoreError = signal('');
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly loadErrorMessage = signal('');
  protected readonly gallery = computed(() => this.company()?.gallery ?? []);
  protected readonly companyProducts = computed(() => {
    const profile = this.company();
    return profile ? filterRecordsByCompanyId(this.products() ?? [], profile.id) : [];
  });
  protected readonly companyServices = computed(() => {
    const profile = this.company();
    return profile ? filterRecordsByCompanyId(this.services() ?? [], profile.id) : [];
  });
  protected readonly companyPackages = computed(() => {
    const profile = this.company();
    return profile ? filterRecordsByCompanyId(this.packages() ?? [], profile.id) : [];
  });
  protected readonly companyVenues = computed(() => {
    const profile = this.company();
    return profile ? filterRecordsByCompanyId(this.venues() ?? [], profile.id) : [];
  });
  protected readonly companyCatering = computed(() => {
    const profile = this.company();
    return profile ? filterRecordsByCompanyId(this.catering() ?? [], profile.id) : [];
  });

  constructor() {
    this.route.paramMap.pipe(
      map((params) => params.get('id')),
      switchMap((id) => {
        this.loading.set(true);
        this.loadError.set(false);
        this.loadErrorMessage.set('');
        if (!id) return of<CompanyProfileLoad>({ company: undefined, products: null, services: null, packages: null, reviews: null, venues: null, catering: null, companyError: false });

        return this.companiesApi.getCompanyById(id).pipe(
          switchMap((company) => {
            const visibleCompany = company?.status === 'visible' ? company : undefined;
            if (!visibleCompany) {
              return of<CompanyProfileLoad>({ company: undefined, products: null, services: null, packages: null, reviews: null, venues: null, catering: null, companyError: false });
            }

            return forkJoin({
              products: this.teamDataApi.getProducts().pipe(catchError(() => of(null))),
              services: this.teamDataApi.getServices().pipe(catchError(() => of(null))),
              packages: this.teamDataApi.getPackages().pipe(catchError(() => of(null))),
              reviews: this.teamDataApi.getReviews().pipe(catchError(() => of(null))),
              venues: this.teamDataApi.getVenues().pipe(catchError(() => of(null))),
              catering: this.teamDataApi.getCatering().pipe(catchError(() => of(null))),
            }).pipe(map((related) => ({ company: visibleCompany, ...related, companyError: false })));
          }),
          catchError((error: unknown) => {
            this.loadErrorMessage.set(this.companiesErrorMessage(error));
            return of<CompanyProfileLoad>({ company: undefined, products: null, services: null, packages: null, reviews: null, venues: null, catering: null, companyError: true });
          }),
        );
      }),
      takeUntilDestroyed(),
    ).subscribe((data) => {
        this.company.set(data.company);
        this.products.set(data.products);
        this.services.set(data.services);
        this.packages.set(data.packages);
        this.reviews.set(data.reviews);
        this.venues.set(data.venues);
        this.catering.set(data.catering);
        this.loadError.set(data.companyError);
        this.loading.set(false);
        this.supplierScore.set(null);
        this.supplierScoreError.set('');
        if (data.company) void this.loadSupplierScore(data.company.id);
    });
  }

  private async loadSupplierScore(companyId: string): Promise<void> {
    this.supplierScoreLoading.set(true);
    try {
      const result = await firstValueFrom(this.supplierApi.supplierScore<{ selected: SupplierScore | null }>(companyId));
      const score = result.selected;
      if (this.company()?.id !== companyId) return;
      this.supplierScore.set(score && score.id === companyId && score.inCompanies ? score : null);
    } catch (error) {
      if (this.company()?.id === companyId) this.supplierScoreError.set(aiErrorMessage(error));
    } finally {
      if (this.company()?.id === companyId) this.supplierScoreLoading.set(false);
    }
  }

  protected retrySupplierScore(): void {
    const companyId = this.company()?.id;
    if (companyId) void this.loadSupplierScore(companyId);
  }

  protected reviewsSummary(): string {
    const records = this.reviews();
    if (records === null) return 'تعذر تحميل المراجعات';
    if (!records.length) return 'لا توجد مراجعات مسجلة حاليًا.';
    return 'تعذر إسناد المراجعات للشركة قبل اعتماد قيم targetType.';
  }

  private companiesErrorMessage(error: unknown): string {
    switch (companyApiErrorKind(error)) {
      case 'network': return 'تعذر الاتصال بـ Companies API. تحقق من اتصال الشبكة ثم أعد المحاولة.';
      case 'server': return 'Companies API يواجه خطأ في الخادم. أعد المحاولة لاحقًا.';
      case 'not-found': return 'لم يتم العثور على الشركة (404).';
      default: return 'تعذر تحميل ملف الشركة بسبب طلب غير صالح.';
    }
  }
}
