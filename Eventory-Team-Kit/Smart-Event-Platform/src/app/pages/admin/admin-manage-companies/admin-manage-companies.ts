import { Component, computed, signal } from '@angular/core';
import { CompaniesApi } from '../../../services/companies-api';
import type { Company } from '../../../models/company';
import { AuthService, type AccountRecord, type AccountStatus } from '../../../services/auth';

type AccountReadState = 'loaded' | 'missing' | 'error';

interface CompanyAccountRow {
  company: Company;
  account: AccountRecord | null;
  accountState: AccountReadState;
}

interface StatusChangeRequest {
  row: CompanyAccountRow;
  nextStatus: AccountStatus;
}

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
  protected readonly actionError = signal('');
  protected readonly search = signal('');
  protected readonly accountStatusFilter = signal('');
  protected readonly visibilityFilter = signal('');
  protected readonly savingUid = signal('');
  protected readonly confirmation = signal<StatusChangeRequest | null>(null);

  protected readonly statistics = computed(() => {
    const rows = this.rows();
    return [
      { label: 'Company profiles', value: rows.length },
      { label: 'Pending accounts', value: rows.filter(({ account }) => account?.status === 'pending').length },
      { label: 'Active accounts', value: rows.filter(({ account }) => account?.status === 'active').length },
      { label: 'Suspended accounts', value: rows.filter(({ account }) => account?.status === 'suspended').length },
    ];
  });

  protected readonly pendingRows = computed(() =>
    this.rows().filter(({ account }) => account?.status === 'pending'),
  );

  protected readonly filteredRows = computed(() => {
    const search = this.search().trim().toLocaleLowerCase();
    const accountStatus = this.accountStatusFilter();
    const visibility = this.visibilityFilter();

    return this.rows()
      .filter(({ company, account, accountState }) => {
        const searchable = [
          company.name,
          company.type,
          company.location,
          company.contactInfo.email,
          account?.fullName,
          account?.email,
        ]
          .filter(Boolean)
          .join(' ')
          .toLocaleLowerCase();
        return (
          (!search || searchable.includes(search)) &&
          (!accountStatus ||
            (accountStatus === 'missing' ? accountState === 'missing' : account?.status === accountStatus)) &&
          (!visibility || company.status === visibility)
        );
      })
      .sort((left, right) => Number(right.account?.status === 'pending') - Number(left.account?.status === 'pending'));
  });

  constructor(
    private readonly companiesApi: CompaniesApi,
    private readonly authService: AuthService,
  ) {
    this.loadCompanies();
  }

  protected loadCompanies(): void {
    this.isLoading.set(true);
    this.loadError.set('');
    this.actionError.set('');
    this.companiesApi.getCompanies().subscribe({
      next: (companies) => void this.loadAccounts(companies),
      error: () => {
        this.loadError.set('Could not load company records. Check the API connection and retry.');
        this.isLoading.set(false);
      },
    });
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

  protected resetFilters(): void {
    this.search.set('');
    this.accountStatusFilter.set('');
    this.visibilityFilter.set('');
  }

  protected accountStatus(row: CompanyAccountRow): string {
    if (row.accountState === 'error') return 'Unavailable';
    return row.account?.status ?? 'No RTDB account';
  }

  protected accountType(row: CompanyAccountRow): string {
    if (row.accountState !== 'loaded' || !row.account) return 'Unavailable';
    return row.account.accountType;
  }

  protected ownerName(row: CompanyAccountRow): string {
    return row.account?.fullName || row.account?.email || row.company.contactInfo.email || 'Unavailable';
  }

  protected registrationDate(row: CompanyAccountRow): string {
    const createdAt = row.account?.createdAt;
    return typeof createdAt === 'number' && Number.isFinite(createdAt) && createdAt > 0
      ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(createdAt))
      : '—';
  }

  protected nextAction(row: CompanyAccountRow): { label: string; status: AccountStatus } | null {
    if (row.account?.accountType !== 'company' && row.account?.accountType !== 'serviceProvider') return null;
    switch (row.account?.status) {
      case 'pending':
        return { label: 'Approve', status: 'active' };
      case 'active':
        return { label: 'Suspend', status: 'suspended' };
      case 'suspended':
        return { label: 'Reactivate', status: 'active' };
      default:
        return null;
    }
  }

  protected isSelf(row: CompanyAccountRow): boolean {
    return Boolean(this.authService.currentUid() && this.authService.currentUid() === row.company.userId);
  }

  protected requestStatusChange(row: CompanyAccountRow): void {
    const next = this.nextAction(row);
    if (!next || row.accountState !== 'loaded' || this.isSelf(row)) return;
    this.actionError.set('');
    this.confirmation.set({ row, nextStatus: next.status });
  }

  protected cancelStatusChange(): void {
    this.confirmation.set(null);
  }

  protected async confirmStatusChange(): Promise<void> {
    const request = this.confirmation();
    if (!request || request.row.accountState !== 'loaded' || !request.row.account) return;

    const uid = request.row.company.userId;
    this.savingUid.set(uid);
    this.actionError.set('');
    try {
      await this.authService.updateAccountStatus(uid, request.nextStatus);
      this.rows.update((rows) =>
        rows.map((row) =>
          row.company.userId === uid && row.account
            ? { ...row, account: { ...row.account, status: request.nextStatus } }
            : row,
        ),
      );
      this.confirmation.set(null);
    } catch {
      this.actionError.set('The account status was not changed. Check admin access and retry.');
    } finally {
      this.savingUid.set('');
    }
  }

  private async loadAccounts(companies: Company[]): Promise<void> {
    const rows = await Promise.all(
      companies.map(async (company): Promise<CompanyAccountRow> => {
        try {
          const account = await this.authService.readAccount(company.userId);
          return { company, account, accountState: account ? 'loaded' : 'missing' };
        } catch {
          return { company, account: null, accountState: 'error' };
        }
      }),
    );
    this.rows.set(rows);
    this.isLoading.set(false);
  }
}
