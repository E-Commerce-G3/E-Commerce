import { Component } from '@angular/core';
import { PagePlaceholder, type PageAssignment } from '../../../shared/page-placeholder/page-placeholder';

// Page 37 — Register. Owner: P3 — Abdallah. Task(s): ABD-03 in tasks/abdallah.md.
// TODO(P3 Abdallah): replace the placeholder with the real page. Delete `assignment` when it is no longer shown.
@Component({
  selector: 'app-register',
  imports: [PagePlaceholder],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register {
  protected readonly assignment: PageAssignment = {
    number: '37',
    title: 'Register',
    owner: 'P3 — Abdallah',
    area: 'Booking, Events & Authentication',
    briefSection: 'Customer Account (brief pages 36–40)',
    intendedUser: 'Visitor (new customer, company or service provider)',
    route: '/register',
    responsibilities: [
      'Register as a customer, company or service provider.',
      'Flow: create the Firebase Auth account → write RTDB users/{uid} (accountType, status, fullName, email, optional phone/companyName, createdAt) → create the MockAPI users profile with firebaseUid.',
      'Customers start active; companies and service providers start pending until an admin approves them.',
      'Companies and providers also get a companies record (coordinate with Amani).',
      'Validate email, phone and password; never store passwords in MockAPI.',
    ],
    ownResources: 'users (Auth API — Abdallah) plus Firebase Auth and RTDB',
    sharedResources: 'companies (Amani)',
    relatedPages: 'Login (Abdallah), Manage Companies (Ruaa), Company Profile Management (Amani)',
    tasks: 'ABD-03',
    taskFile: 'tasks/abdallah.md',
  };
}
