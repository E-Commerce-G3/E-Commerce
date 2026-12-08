import { Component } from '@angular/core';

@Component({
  selector: 'app-admin-manage-companies',
  templateUrl: './admin-manage-companies.html',
  styleUrl: './admin-manage-companies.css',
})
export class AdminManageCompanies {
  protected readonly accountStatuses = [
    { value: 'active', label: 'Active' },
    { value: 'pending', label: 'Pending' },
    { value: 'suspended', label: 'Suspended' },
  ] as const;

  protected readonly listingStatuses = [
    { value: 'visible', label: 'Visible' },
    { value: 'hidden', label: 'Hidden' },
  ] as const;

  protected readonly statistics = [
    { label: 'Total companies' },
    { label: 'Pending applications' },
    { label: 'Active accounts' },
    { label: 'Suspended accounts' },
  ] as const;
}
