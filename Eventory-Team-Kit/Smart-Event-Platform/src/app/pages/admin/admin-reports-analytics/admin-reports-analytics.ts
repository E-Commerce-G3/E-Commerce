import { Component } from '@angular/core';

@Component({
  selector: 'app-admin-reports-analytics',
  templateUrl: './admin-reports-analytics.html',
  styleUrl: './admin-reports-analytics.css',
})
export class AdminReportsAnalytics {
  protected readonly reportSections = [
    {
      title: 'Users and account status',
      source: 'Auth API /users + Firebase RTDB users/{uid}',
      limitation: 'The profile model/service and Firebase account service are not integrated in this branch. Account type and status must come from RTDB.',
    },
    {
      title: 'Companies and providers',
      source: 'Companies API /companies',
      limitation: 'The Companies API URL is configured, but a full company model/list service and Firebase account service are not integrated in this branch.',
    },
    {
      title: 'Products and categories',
      source: 'Products API /products + Administration API /categories',
      limitation: 'The product model/service is not integrated. Current category records are experimental and are excluded from business reports.',
    },
    {
      title: 'Services, venues, and catering',
      source: 'Services API /services; Venues & Catering API /venues and /catering',
      limitation: 'The catalog URLs are configured, but Lujain’s models and services are not integrated in this branch.',
    },
    {
      title: 'Orders and sales activity',
      source: 'Commerce API /orders',
      limitation: 'The order service is not integrated. A sample response has createdAt, but the documented model omits it and payment/revenue rules are unresolved.',
    },
    {
      title: 'Rentals',
      source: 'Rental API /rentals',
      limitation: 'The rental model/service is missing from available branches. Rental dates are not creation dates; status and deposit rules are unconfirmed.',
    },
    {
      title: 'Bookings',
      source: 'Booking & Events API /booking-events?recordType=booking',
      limitation: 'The booking service is not integrated in this branch. Type and status values are unapproved; date is the scheduled booking date.',
    },
  ] as const;

  protected readonly chartSections = [
    {
      title: 'Marketplace activity over time',
      limitation: 'No common transaction creation date is documented across orders, rentals, and bookings.',
    },
    {
      title: 'Status and category breakdowns',
      limitation: 'Business status values and approved category records are not available.',
    },
    {
      title: 'Financial trends',
      limitation: 'Paid/completed rules, refunds, deposits, and revenue definitions are not approved.',
    },
  ] as const;
}
