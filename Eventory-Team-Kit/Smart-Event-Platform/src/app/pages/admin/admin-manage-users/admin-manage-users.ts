import { UiEmptyState, UiIcon, UiPageHeader, UiSheet, UiSkeletonGrid, UiStat } from '../../../shared/ui';
import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Company } from '../../../models/company';
import type { UserProfile } from '../../../models/user-profile';
import {
  AuthService,
  type AccountStatus,
  type AccountType,
  type ListedAccount,
} from '../../../services/auth';
import { CompaniesApi } from '../../../services/companies-api';
import { UsersApi } from '../../../services/users-api';
import { RouterLink } from '@angular/router';

type LinkState<T> =
  | { state: 'loading' }
  | { state: 'found'; value: T }
  | { state: 'missing' }
  | { state: 'error'; message: string };

interface AccountDetails {
  account: ListedAccount;
  profile: LinkState<UserProfile>;
  companies: LinkState<Company[]> | null;
}

interface StatusChangeRequest {
  account: ListedAccount;
  nextStatus: AccountStatus;
}

const accountTypeLabels: Record<AccountType, string> = {
  customer: 'Customer',
  company: 'Company',
  serviceProvider: 'Service provider',
};

/**
 * Page 52 (P7 Ruaa). Accounts come from Firebase RTDB through Abdallah's AuthService.listAccounts();
 * the MockAPI profile and company listing are read by exact Firebase uid when details open.
 * Status changes go through AuthService.updateAccountStatus() and are re-read before display.
 */
@Component({
  selector: 'app-admin-manage-users',
  imports: [RouterLink, UiPageHeader, UiIcon, UiStat, UiSheet, UiEmptyState, UiSkeletonGrid],
  templateUrl: './admin-manage-users.html',
  styleUrls: ['../../company/dashboard.css', '../admin-page.css', '../admin-dialog.css', './admin-manage-users.css'],
})
export class AdminManageUsers {
  private readonly authService = inject(AuthService);
  private readonly usersApi = inject(UsersApi);
  private readonly companiesApi = inject(CompaniesApi);

  protected readonly accountTypes = [
    { value: 'customer', label: 'Customer' },
    { value: 'company', label: 'Company' },
    { value: 'serviceProvider', label: 'Service provider' },
  ] as const;

  protected readonly accountStatuses = [
    { value: 'active', label: 'Active' },
    { value: 'pending', label: 'Pending' },
    { value: 'suspended', label: 'Suspended' },
    { value: 'rejected', label: 'Rejected' },
  ] as const;

  protected readonly accounts = signal<ListedAccount[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly loadError = signal('');
  protected readonly actionError = signal('');
  protected readonly notice = signal('');
  protected readonly search = signal('');
  protected readonly typeFilter = signal('');
  protected readonly statusFilter = signal('');
  protected readonly savingUid = signal('');
  protected readonly confirmation = signal<StatusChangeRequest | null>(null);
  protected readonly details = signal<AccountDetails | null>(null);

  protected readonly statistics = computed(() => {
    const accounts = this.accounts();
    return [
      { label: 'Total users', initials: 'US', value: accounts.length },
      { label: 'Active users', initials: 'AC', value: accounts.filter((a) => a.status === 'active').length },
      { label: 'Pending users', initials: 'PE', value: accounts.filter((a) => a.status === 'pending').length },
      { label: 'Suspended users', initials: 'SU', value: accounts.filter((a) => a.status === 'suspended').length },
    ];
  });

  protected readonly filteredAccounts = computed(() => {
    const search = this.search().trim().toLocaleLowerCase();
    const type = this.typeFilter();
    const status = this.statusFilter();
    return this.accounts()
      .filter((account) => {
        const searchable = [account.fullName, account.email, account.companyName, account.phone]
          .filter(Boolean)
          .join(' ')
          .toLocaleLowerCase();
        return (
          (!search || searchable.includes(search)) &&
          (!type || account.accountType === type) &&
          (!status || account.status === status)
        );
      })
      .sort((left, right) => (right.createdAt ?? 0) - (left.createdAt ?? 0));
  });

  constructor() {
    void this.loadAccounts();
  }

  protected async loadAccounts(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set('');
    try {
      this.accounts.set(await this.authService.listAccounts());
    } catch (error) {
      this.accounts.set([]);
      this.loadError.set(
        error instanceof Error && error.message.startsWith('Only an administrator')
          ? error.message
          : 'Could not load accounts from Firebase. Check your admin access and connection, then retry.',
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  protected setSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected setTypeFilter(event: Event): void {
    this.typeFilter.set((event.target as HTMLSelectElement).value);
  }

  protected setStatusFilter(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value);
  }

  protected resetFilters(): void {
    this.search.set('');
    this.typeFilter.set('');
    this.statusFilter.set('');
  }

  protected typeLabel(type: AccountType | undefined): string {
    return type ? (accountTypeLabels[type] ?? type) : 'Unknown';
  }

  protected registrationDate(createdAt: number | undefined): string {
    return typeof createdAt === 'number' && Number.isFinite(createdAt) && createdAt > 0
      ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(createdAt))
      : '—';
  }

  protected isSelf(account: ListedAccount): boolean {
    return this.authService.currentUid() === account.uid;
  }

  protected nextAction(account: ListedAccount): { label: string; status: AccountStatus } | null {
    switch (account.status) {
      case 'pending':
        return account.accountType === 'customer' ? null : { label: 'Approve', status: 'active' };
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

  /** A pending company or service-provider application can be turned down. */
  protected canReject(account: ListedAccount): boolean {
    return account.status === 'pending' && account.accountType !== 'customer';
  }

  protected requestStatusChange(account: ListedAccount, status?: AccountStatus): void {
    const next = status ?? this.nextAction(account)?.status;
    if (!next || this.isSelf(account)) return;
    if (next === 'rejected' && !this.canReject(account)) return;
    this.actionError.set('');
    this.notice.set('');
    this.confirmation.set({ account, nextStatus: next });
  }

  protected cancelStatusChange(): void {
    if (this.savingUid()) return;
    this.confirmation.set(null);
  }

  protected async confirmStatusChange(): Promise<void> {
    const request = this.confirmation();
    if (!request || this.isSelf(request.account)) return;
    const { uid } = request.account;
    this.savingUid.set(uid);
    this.actionError.set('');
    try {
      // Re-read first: another admin may already have changed this account.
      const latest = await this.authService.readAccount(uid);
      if (!latest || latest.status !== request.account.status) {
        this.replaceAccount(uid, latest);
        this.actionError.set('This account changed since the list loaded. Review its current status and try again.');
        this.confirmation.set(null);
        return;
      }
      await this.authService.updateAccountStatus(uid, request.nextStatus);
      const saved = await this.authService.readAccount(uid);
      this.replaceAccount(uid, saved);
      this.confirmation.set(null);
      this.notice.set(
        saved?.status === request.nextStatus
          ? `${request.account.fullName || request.account.email} is now ${request.nextStatus}.`
          : 'The status change could not be confirmed. Reload the list to check the saved status.',
      );
    } catch {
      this.confirmation.set(null);
      this.actionError.set('The account status was not changed. Check admin access and retry.');
    } finally {
      this.savingUid.set('');
    }
  }

  protected async openDetails(account: ListedAccount): Promise<void> {
    const needsCompany = account.accountType !== 'customer';
    this.details.set({
      account,
      profile: { state: 'loading' },
      companies: needsCompany ? { state: 'loading' } : null,
    });

    const [profile, companies] = await Promise.all([
      this.readProfile(account.uid),
      needsCompany ? this.readCompanies(account.uid) : Promise.resolve(null),
    ]);
    if (this.details()?.account.uid === account.uid) {
      this.details.set({ account, profile, companies });
    }
  }

  protected closeDetails(): void {
    this.details.set(null);
  }

  private async readProfile(uid: string): Promise<LinkState<UserProfile>> {
    try {
      const profile = await this.usersApi.findByFirebaseUid(uid);
      return profile ? { state: 'found', value: profile } : { state: 'missing' };
    } catch (error) {
      return { state: 'error', message: error instanceof Error ? error.message : 'The profile could not be read.' };
    }
  }

  private async readCompanies(uid: string): Promise<LinkState<Company[]>> {
    try {
      // Exact match only: never fall back to another company record.
      const companies = (await firstValueFrom(this.companiesApi.getCompaniesByUserId(uid))).filter(
        (company) => company.userId === uid,
      );
      return companies.length ? { state: 'found', value: companies } : { state: 'missing' };
    } catch {
      return { state: 'error', message: 'The company listing could not be read.' };
    }
  }

  private replaceAccount(uid: string, account: ListedAccount | Omit<ListedAccount, 'uid'> | null): void {
    this.accounts.update((accounts) =>
      account
        ? accounts.map((entry) => (entry.uid === uid ? { ...account, uid } : entry))
        : accounts.filter((entry) => entry.uid !== uid),
    );
  }
}
