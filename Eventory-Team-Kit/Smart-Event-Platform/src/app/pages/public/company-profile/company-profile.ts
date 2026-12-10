import { SupplierScoreCard } from '../../ai/a/supplier-score/supplier-score-card';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MoneyPipe } from '../../../shared/i18n/locale';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type Observable, catchError, forkJoin, from, map, of, switchMap } from 'rxjs';
import { AuthService } from '../../../services/auth';
import { CompaniesApi } from '../../../services/companies-api';
import {
  P6CompanyDataApi,
  type P6PackageRecord,
  type P6ProductRecord,
  type P6ReviewRecord,
  type P6ServiceRecord,
} from '../../../services/p6-company-data';
import { filterRecordsByCompanyId } from '../../../services/p6-company-data-utils';
import type { Company } from '../../../models/company';

interface CompanyProfileLoad {
  company: Company | undefined;
  products: P6ProductRecord[] | null;
  services: P6ServiceRecord[] | null;
  packages: P6PackageRecord[] | null;
  reviews: P6ReviewRecord[] | null;
  companyError: boolean;
  /** Set when a hidden listing is shown to its owner or an admin only. */
  preview: 'owner' | 'admin' | null;
}

import { UiEmptyState, UiIcon, UiListingCard, UiPhoto, UiPhotoMosaic, UiScroller, UiSkeletonGrid } from '../../../shared/ui';
import { ProductReviews } from '../../marketplace/product-details/product-reviews';

@Component({
  selector: 'app-company-profile',
  imports: [RouterLink, MoneyPipe, ProductReviews, SupplierScoreCard, UiEmptyState, UiIcon, UiListingCard, UiPhoto, UiPhotoMosaic, UiScroller, UiSkeletonGrid],
  templateUrl: './company-profile.html',
  styleUrl: './company-profile.css',
})
export class CompanyProfile {
  private readonly route = inject(ActivatedRoute);
  private readonly companiesApi = inject(CompaniesApi);
  private readonly teamDataApi = inject(P6CompanyDataApi);
  private readonly auth = inject(AuthService);
  /** A hidden listing is never public; its owner and admins still see it, with a note (2026-12-10). */
  protected readonly preview = signal<'owner' | 'admin' | null>(null);
  protected readonly company = signal<Company | undefined>(undefined);
  protected readonly products = signal<P6ProductRecord[] | null>(null);
  protected readonly services = signal<P6ServiceRecord[] | null>(null);
  protected readonly packages = signal<P6PackageRecord[] | null>(null);
  protected readonly reviews = signal<P6ReviewRecord[] | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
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

  constructor() {
    this.route.paramMap.pipe(
      map((params) => params.get('id')),
      switchMap((id) => {
        if (!id) return of<CompanyProfileLoad>({ company: undefined, products: null, services: null, packages: null, reviews: null, companyError: false, preview: null });

        return this.companiesApi.getCompanyById(id).pipe(
          switchMap((company) =>
            (company && company.status !== 'visible' ? this.previewAccess(company) : of(null)).pipe(
              map((preview) => ({ company, preview })),
            ),
          ),
          switchMap(({ company, preview }) => {
            const visibleCompany = company && (company.status === 'visible' || preview) ? company : undefined;
            if (!visibleCompany) {
              return of<CompanyProfileLoad>({ company: undefined, products: null, services: null, packages: null, reviews: null, companyError: false, preview: null });
            }

            return forkJoin({
              products: this.teamDataApi.getProducts().pipe(catchError(() => of(null))),
              services: this.teamDataApi.getServices().pipe(catchError(() => of(null))),
              packages: this.teamDataApi.getPackages().pipe(catchError(() => of(null))),
              reviews: this.teamDataApi.getReviews().pipe(catchError(() => of(null))),
            }).pipe(map((related) => ({ company: visibleCompany, ...related, companyError: false, preview })));
          }),
          catchError(() => of<CompanyProfileLoad>({ company: undefined, products: null, services: null, packages: null, reviews: null, companyError: true, preview: null })),
        );
      }),
      takeUntilDestroyed(),
    ).subscribe((data) => {
        this.company.set(data.company);
        this.products.set(data.products);
        this.services.set(data.services);
        this.packages.set(data.packages);
        this.reviews.set(data.reviews);
        this.loadError.set(data.companyError);
        this.preview.set(data.preview);
        this.loading.set(false);
    });
  }

  /** 'owner' or 'admin' when the signed-in user may see this hidden listing; null otherwise. */
  private previewAccess(company: Company): Observable<'owner' | 'admin' | null> {
    return from(this.auth.ready()).pipe(
      switchMap((user) => {
        if (!user) return of(null);
        if (user.uid === company.userId) return of('owner' as const);
        return from(this.auth.isAdmin(user.uid)).pipe(map((admin) => (admin ? ('admin' as const) : null)));
      }),
      catchError(() => of(null)),
    );
  }

  protected reviewsSummary(): string {
    const records = this.reviews();
    if (records === null) return 'Reviews could not be loaded.';
    if (!records.length) return 'No reviews yet.';
    return 'Company reviews will appear once the team agrees on review target types.';
  }
}
