import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 52 — Manage Users. Owner: P7 — Ruaa. Task(s): RUA-04 in tasks/ruaa.md.
// TODO(P7 Ruaa): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-admin-manage-users',
  imports: [PagePlaceholder],
  templateUrl: './admin-manage-users.html',
  styleUrl: './admin-manage-users.css',
})
export class AdminManageUsers {
  protected readonly assignment: PageAssignment = {
    number: '52',
    title: 'Manage Users',
    owner: 'P7 — Ruaa',
    area: 'Admin Dashboard',
    briefSection: 'Admin Dashboard (brief pages 51–59)',
    intendedUser: 'Admin',
    route: '/admin/users',
    responsibilities: [
      'View and manage customer accounts using Abdallah\'s users profiles.',
      'Account type and status come from Firebase RTDB users/{uid}.',
      'Suspend or reactivate accounts by changing the RTDB status (only admins listed in admins/{uid} can); coordinate with Abdallah.',
    ],
    ownResources: 'None of your own — users (Abdallah) and Firebase RTDB',
    sharedResources: 'users and Firebase account status (Abdallah)',
    relatedPages: 'Manage Companies (Ruaa), Login and Register (Abdallah)',
    tasks: 'RUA-04',
    taskFile: 'tasks/ruaa.md',
  };
}
