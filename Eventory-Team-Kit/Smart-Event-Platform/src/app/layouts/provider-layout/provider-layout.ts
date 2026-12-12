import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Logo } from '../../shared/logo/logo';
import { DashboardLayout, SidebarGroup } from '../dashboard-layout';

// Wraps the service provider dashboard (pages 41, 45, 46, 49, 50): providers manage only their own
// service and its bookings. Delivery providers have their own layout. Integration 2026-12-09.
// Owner: Ghaith (P2), shared UI.
@Component({
  selector: 'app-provider-layout',
  imports: [Logo, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: '../dashboard-layout.html',
  styleUrl: '../dashboard-layout.css',
})
export class ProviderLayout extends DashboardLayout {
  readonly title = 'Service provider';
  readonly groups: SidebarGroup[] = [
    { links: [{ label: 'Dashboard', link: '/provider/dashboard', icon: 'dashboard' }] },
    {
      title: 'Service',
      links: [
        { label: 'My services', link: '/provider/services', icon: 'briefcase' },
        { label: 'Bookings', link: '/provider/bookings', icon: 'calendarCheck' },
        { label: 'Quote requests', link: '/provider/rfqs', icon: 'inbox' },
      ],
    },
    {
      title: 'Business',
      links: [
        { label: 'Portfolio & reviews', link: '/provider/portfolio', icon: 'layers' },
        { label: 'Financial reports', link: '/provider/reports', icon: 'chart' },
        { label: 'Provider profile', link: '/provider/profile', icon: 'building' },
      ],
    },
  ];
}
