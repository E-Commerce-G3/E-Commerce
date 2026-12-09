import { Component, computed, signal } from '@angular/core';
import { catchError, firstValueFrom, of } from 'rxjs';
import type { Category } from '../../../models/category';
import { CategoryService } from '../../../services/categories-api';
import { CompaniesApi } from '../../../services/companies-api';
import { isDeliveryCategory } from '../../../services/delivery-partners';
import type { Company, CompanyVisibility } from '../../../models/company';
import {
  AuthService,
  type AccountRecord,
  type AccountStatus,
  type ListedAccount,
} from '../../../services/auth';

type AccountReadState = 'loaded' | 'missing' | 'error';

/**
 * One row per company owner. `company` is null when a company or service-provider account exists
 * in RTDB but registration did not finish creating its MockAPI listing.
 */
interface CompanyAccountRow {
  uid: string;
  company: Company | null;
  account: AccountRecord | null;
  accountState: AccountReadState;
  /** More than one listing uses this owner uid; report to Amani, never pick one. */
  duplicateListing: boolean;
}

interface StatusChangeRequest {
  row: CompanyAccountRow;
  nextStatus: AccountStatus;
}

interface VisibilityChangeRequest {
  row: CompanyAccountRow;
  company: Company;
  nextVisibility: CompanyVisibility;
}

const businessAccount = (account: AccountRecord | null | undefined) =>
  account?.accountType === 'company' || account?.accountType === 'serviceProvider';

/** Integration 2026-12-09: companies sell and rent; providers offer one service; delivery is one of them. */
type BusinessRole = 'company' | 'serviceProvider' | 'delivery' | 'unknown';

@Component({
  selector: 'app-admin-manage-companies',
  templateUrl: './admin-manage-companies.html',
  styleUrls: [
    './admin-manage-companies.css',
    './admin-manage-companies-data.css',
    './admin-manage-companies-dialog.css',
  ],
})
export class AdminManageCompanies {
  protected readonly rows = signal<CompanyAccountRow[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly loadError = signal('');
  protected readonly accountListError = signal('');
  protected readonly actionError = signal('');
  protected readonly notice = signal('');
  protected readonly search = signal('');
  protected readonly accountStatusFilter = signal('');
  protected readonly visibilityFilter = signal('');
  protected readonly roleFilter = signal('');
  private readonly categories = signal<Category[]>([]);
  protected readonly savingUid = signal('');
  protected readonly confirmation = signal<StatusChangeRequest | null>(null);
  protected readonly visibilityConfirmation = signal<VisibilityChangeRequest | null>(null);

  protected readonly statistics = computed(() => {
    const rows = this.rows();
    return [
      { label: 'Company profiles', value: rows.filter(({ company }) => company).length },
      { label: 'Pending accounts', value: rows.filter(({ account }) => account?.status === 'pending').length },
      { label: 'Active accounts', value: rows.filter(({ account }) => account?.status === 'active').length },
      { label: 'Suspended accounts', value: rows.filter(({ account }) => account?.status === 'suspended').length },
      { label: 'Rejected applications', value: rows.filter(({ account }) => account?.status === 'rejected').length },
    ];
  });

  protected readonly pendingRows = computed(() =>
    this.rows().filter(({ account }) => account?.status === 'pending'),
  );

  protected readonly filteredRows = computed(() => {
    const search = this.search().trim().toLocaleLowerCase();
    const accountStatus = this.accountStatusFilter();
    const visibility = this.visibilityFilter();
    const role = this.roleFilter();

    return this.rows()
      .filter((row) => !role || this.role(row) === role)
      .filter(({ company, account, accountState }) => {
        const searchable = [
          company?.name,
          company?.type,
          company?.location,
          company?.contactInfo.email,
          account?.fullName,
          account?.email,
          account?.companyName,
        ]
          .filter(Boolean)
          .join(' ')
          .toLocaleLowerCase();
        return (
          (!search || searchable.includes(search)) &&
          (!accountStatus ||
            (accountStatus === 'missing' ? accountState === 'missing' : account?.status === accountStatus)) &&
          (!visibility || (visibility === 'none' ? !company : company?.status === visibility))
        );
      })
      .sort((left, right) => Number(right.account?.status === 'pending') - Number(left.account?.status === 'pending'));
  });

  constructor(
    private readonly companiesApi: CompaniesApi,
    private readonly authService: AuthService,
    private readonly categoriesApi: CategoryService,
  ) {
    void this.loadCompanies();
  }

  protected async loadCompanies(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set('');
    this.accountListError.set('');
    this.actionError.set('');
    try {
      const [companies, accounts, categories] = await Promise.all([
        firstValueFrom(this.companiesApi.getCompanies()),
        this.authService.listAccounts().catch(() => null),
        // Only labels the provider category; the list still loads without it.
        firstValueFrom(this.categoriesApi.getCategories().pipe(catchError(() => of([] as Category[])))),
      ]);
      this.categories.set(categories);
      this.rows.set(accounts ? this.joinAccounts(companies, accounts) : await this.readEachAccount(companies));
      if (!accounts) {
        this.accountListError.set(
          'The Firebase account list could not be read. Accounts without a company listing are not shown.',
        );
      }
    } catch {
      this.rows.set([]);
      this.loadError.set('Could not load company records. Check the API connection and retry.');
    } finally {
      this.isLoading.set(false);
    }
  }

  protected setSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected setAccountStatusFilter(event: Event): void {
    this.accountStatusFilter.set((event.target as HTMLSelectElement).value);
  }

  protected setVisibilityFilter(event: Event): void {
    this.visibilityFilter.set((event.target as HTMLSelectElement).value);
  }

  protected setRoleFilter(event: Event): void {
    this.roleFilter.set((event.target as HTMLSelectElement).value);
  }

  protected resetFilters(): void {
    this.roleFilter.set('');
    this.search.set('');
    this.accountStatusFilter.set('');
    this.visibilityFilter.set('');
  }

  protected rowKey(row: CompanyAccountRow): string {
    return row.company ? 'company-' + row.company.id : 'account-' + row.uid;
  }

  protected rowName(row: CompanyAccountRow): string {
    return row.company?.name || row.account?.companyName || 'Unnamed company';
  }

  protected accountStatus(row: CompanyAccountRow): string {
    if (row.accountState === 'error') return 'Unavailable';
    return row.account?.status ?? 'No RTDB account';
  }

  protected role(row: CompanyAccountRow): BusinessRole {
    if (row.account?.accountType === 'company') return 'company';
    if (row.account?.accountType !== 'serviceProvider') return 'unknown';
    const category = this.categories().find((c) => c.id === row.company?.categoryId);
    return category && isDeliveryCategory(category) ? 'delivery' : 'serviceProvider';
  }

  protected accountType(row: CompanyAccountRow): string {
    if (row.accountState !== 'loaded' || !row.account) return 'Unavailable';
    switch (this.role(row)) {
      case 'company':
        return 'Company (sell & rent)';
      case 'delivery':
        return 'Delivery provider';
      default: {
        const category = this.categories().find((c) => c.id === row.company?.categoryId);
        return category ? `Service provider · ${category.name}` : 'Service provider';
      }
    }
  }

  protected ownerName(row: CompanyAccountRow): string {
    return row.account?.fullName || row.account?.email || row.company?.contactInfo.email || 'Unavailable';
  }

  protected registrationDate(row: CompanyAccountRow): string {
    const createdAt = row.account?.createdAt;
    return typeof createdAt === 'number' && Number.isFinite(createdAt) && createdAt > 0
      ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(createdAt))
      : '—';
  }

  protected nextAction(row: CompanyAccountRow): { label: string; status: AccountStatus } | null {
    if (!businessAccount(row.account)) return null;
    switch (row.account?.status) {
      case 'pending':
        return { label: 'Approve', status: 'active' };
      case 'active':
        return { label: 'Suspend', status: 'suspended' };
      case 'suspended':
        return { label: 'Reactivate', status: 'active' };
      case 'rejected':
        return { label: 'Approve', status: 'active' };
      default:
        return null;
    }
  }

  /** Only a pending application can be rejected; an approved account is suspended instead. */
  protected canReject(row: CompanyAccountRow): boolean {
    return businessAccount(row.account) && row.account?.status === 'pending';
  }

  protected isSelf(row: CompanyAccountRow): boolean {
    return Boolean(this.authService.currentUid() && this.authService.currentUid() === row.uid);
  }

  /** Only an approved (active) account's listing can be shown publicly; hiding is always allowed. */
  protected visibilityAction(
    row: CompanyAccountRow,
  ): { label: string; status: CompanyVisibility; allowed: boolean } | null {
    if (!row.company || row.duplicateListing) return null;
    return row.company.status === 'visible'
      ? { label: 'Hide listing', status: 'hidden', allowed: true }
      : { label: 'Show listing', status: 'visible', allowed: row.account?.status === 'active' };
  }

  protected requestStatusChange(row: CompanyAccountRow, status?: AccountStatus): void {
    const next = status ?? this.nextAction(row)?.status;
    if (!next || row.accountState !== 'loaded' || this.isSelf(row)) return;
    if (next === 'rejected' && !this.canReject(row)) return;
    this.actionError.set('');
    this.notice.set('');
    this.confirmation.set({ row, nextStatus: next });
  }

  protected cancelStatusChange(): void {
    this.confirmation.set(null);
  }

  protected async confirmStatusChange(): Promise<void> {
    const request = this.confirmation();
    if (!request || request.row.accountState !== 'loaded' || !request.row.account) return;

    const { uid } = request.row;
    this.savingUid.set(uid);
    this.actionError.set('');
    try {
      // Re-read first so a change by another admin is not overwritten silently.
      const latest = await this.authService.readAccount(uid);
      if (!latest || latest.status !== request.row.account.status) {
        this.updateOwner(uid, { account: latest, accountState: latest ? 'loaded' : 'missing' });
        this.actionError.set('This account changed since the list loaded. Review its current status and try again.');
        this.confirmation.set(null);
        return;
      }
      const result = await this.authService.updateAccountStatus(uid, request.nextStatus);
      const saved = await this.authService.readAccount(uid);
      this.updateOwner(uid, { account: saved, accountState: saved ? 'loaded' : 'missing' });
      this.confirmation.set(null);
      this.notice.set(
        saved?.status === request.nextStatus
          ? `${this.rowName(request.row)} is now ${request.nextStatus}.`
          : 'The status change could not be confirmed. Reload the list to check the saved status.',
      );
      await this.loadCompanies();
      if (result.listingIssue) this.actionError.set(result.listingIssue);
    } catch {
      this.confirmation.set(null);
      this.actionError.set('The account status was not changed. Check admin access and retry.');
    } finally {
      this.savingUid.set('');
    }
  }

  protected requestVisibilityChange(row: CompanyAccountRow): void {
    const action = this.visibilityAction(row);
    if (!action?.allowed || !row.company) return;
    this.actionError.set('');
    this.notice.set('');
    this.visibilityConfirmation.set({ row, company: row.company, nextVisibility: action.status });
  }

  protected cancelVisibilityChange(): void {
    if (this.savingUid()) return;
    this.visibilityConfirmation.set(null);
  }

  protected async confirmVisibilityChange(): Promise<void> {
    const request = this.visibilityConfirmation();
    if (!request) return;
    const { company } = request;
    this.savingUid.set(request.row.uid);
    this.actionError.set('');
    try {
      const [latest, account] = await Promise.all([
        firstValueFrom(this.companiesApi.getCompanyById(company.id)),
        this.authService.readAccount(company.userId),
      ]);
      if (!latest || latest.userId !== company.userId || latest.status !== company.status) {
        this.actionError.set('This company listing changed or was removed. Reload the list and try again.');
        this.visibilityConfirmation.set(null);
        return;
      }
      if (request.nextVisibility === 'visible' && account?.status !== 'active') {
        this.actionError.set('Approve the account before showing its listing.');
        this.visibilityConfirmation.set(null);
        return;
      }
      const saved = await firstValueFrom(this.companiesApi.setVisibility(company.id, request.nextVisibility));
      this.rows.update((rows) => rows.map((row) => (row.company?.id === saved.id ? { ...row, company: saved } : row)));
      this.visibilityConfirmation.set(null);
      this.notice.set(`${saved.name || 'The listing'} is now ${saved.status}. Account status did not change.`);
    } catch {
      this.visibilityConfirmation.set(null);
      this.actionError.set('The listing visibility was not changed. Check the Companies API and retry.');
    } finally {
      this.savingUid.set('');
    }
  }

  private joinAccounts(companies: Company[], accounts: ListedAccount[]): CompanyAccountRow[] {
    const accountByUid = new Map(accounts.map((account) => [account.uid, account]));
    const ownerCounts = countOwners(companies);
    const rows: CompanyAccountRow[] = companies.map((company) => {
      const account = accountByUid.get(company.userId) ?? null;
      return {
        uid: company.userId,
        company,
        account,
        accountState: account ? 'loaded' : 'missing',
        duplicateListing: (ownerCounts.get(company.userId) ?? 0) > 1,
      };
    });
    // Company and provider accounts whose registration did not create a listing yet.
    for (const account of accounts) {
      if (businessAccount(account) && !ownerCounts.has(account.uid)) {
        rows.push({ uid: account.uid, company: null, account, accountState: 'loaded', duplicateListing: false });
      }
    }
    return rows;
  }

  private async readEachAccount(companies: Company[]): Promise<CompanyAccountRow[]> {
    const ownerCounts = countOwners(companies);
    return Promise.all(
      companies.map(async (company): Promise<CompanyAccountRow> => {
        const duplicateListing = (ownerCounts.get(company.userId) ?? 0) > 1;
        try {
          const account = await this.authService.readAccount(company.userId);
          return { uid: company.userId, company, account, accountState: account ? 'loaded' : 'missing', duplicateListing };
        } catch {
          return { uid: company.userId, company, account: null, accountState: 'error', duplicateListing };
        }
      }),
    );
  }

  private updateOwner(uid: string, change: Pick<CompanyAccountRow, 'account' | 'accountState'>): void {
    this.rows.update((rows) => rows.map((row) => (row.uid === uid ? { ...row, ...change } : row)));
  }
}

function countOwners(companies: readonly Company[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const company of companies) counts.set(company.userId, (counts.get(company.userId) ?? 0) + 1);
  return counts;
}
