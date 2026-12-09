import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { CompaniesApi } from '../../../services/companies-api';
import { P6CompanyDataApi, type P6ProductRecord, type P6ReviewRecord, type P6ServiceRecord } from '../../../services/p6-company-data';
import { filterRecordsByCompanyId } from '../../../services/p6-company-data-utils';
import type { Company } from '../../../models/company';

import { UiEmptyState, UiIcon, UiLoadMore, UiPhoto, UiSkeletonGrid, growingList } from '../../../shared/ui';

@Component({
  selector: 'app-companies-listing',
  imports: [RouterLink, UiEmptyState, UiIcon, UiLoadMore, UiPhoto, UiSkeletonGrid],
  templateUrl: './companies-listing.html',
  styleUrl: './companies-listing.css',
})
export class CompaniesListing {
  private readonly companiesApi = inject(CompaniesApi);
  private readonly teamDataApi = inject(P6CompanyDataApi);
  protected readonly companies = signal<Company[]>([]);
  protected readonly products = signal<P6ProductRecord[] | null | undefined>(undefined);
  protected readonly services = signal<P6ServiceRecord[] | null | undefined>(undefined);
  protected readonly reviews = signal<P6ReviewRecord[] | null | undefined>(undefined);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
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
  /** First 9 companies (three rows), then 9 more per "Show more" (resets when the search changes). */
  protected readonly shownCompanies = growingList(this.filteredCompanies, 9);

  constructor() {
    this.companiesApi.getCompanies({ status: 'visible' }).pipe(takeUntilDestroyed()).subscribe({
      next: (companies) => {
        this.companies.set(companies);
        this.loading.set(false);
      },
      error: () => {
        this.loadError.set(true);
        this.loading.set(false);
      },
    });

    forkJoin({
      products: this.teamDataApi.getProducts().pipe(catchError(() => of(null))),
      services: this.teamDataApi.getServices().pipe(catchError(() => of(null))),
      reviews: this.teamDataApi.getReviews().pipe(catchError(() => of(null))),
    }).pipe(takeUntilDestroyed()).subscribe(({ products, services, reviews }) => {
      this.products.set(products);
      this.services.set(services);
      this.reviews.set(reviews);
    });
  }

  protected productCount(companyId: string): string | number {
    const records = this.products();
    if (records === undefined) return '…';
    if (records === null) return '–';
    return filterRecordsByCompanyId(records, companyId).length;
  }

  protected serviceCount(companyId: string): string | number {
    const records = this.services();
    if (records === undefined) return '…';
    if (records === null) return '–';
    return filterRecordsByCompanyId(records, companyId).length;
  }

  protected ratingSummary(): string {
    const records = this.reviews();
    if (records === undefined) return '…';
    if (records === null) return '–';
    if (!records.length) return 'No reviews yet';
    return 'Not rated yet';
  }
}
