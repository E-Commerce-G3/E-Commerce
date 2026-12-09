import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-admin-manage-users',
  imports: [RouterLink],
  templateUrl: './admin-manage-users.html',
  styleUrls: ['./admin-manage-users.css', './admin-manage-users-data.css', './admin-manage-users-ai.css'],
})
export class AdminManageUsers {
  protected readonly accountTypes = [
    { value: 'customer', label: 'Customer' },
    { value: 'company', label: 'Company' },
    { value: 'serviceProvider', label: 'Service provider' },
  ] as const;

  protected readonly accountStatuses = [
    { value: 'active', label: 'Active' },
    { value: 'pending', label: 'Pending' },
    { value: 'suspended', label: 'Suspended' },
  ] as const;

  protected readonly statistics = [
    { label: 'Total users', initials: 'US' },
    { label: 'Active users', initials: 'AC' },
    { label: 'Pending users', initials: 'PE' },
    { label: 'Suspended users', initials: 'SU' },
  ] as const;
}
