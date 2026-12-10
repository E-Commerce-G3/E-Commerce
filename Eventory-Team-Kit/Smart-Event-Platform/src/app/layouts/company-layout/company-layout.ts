import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Logo } from '../../shared/logo/logo';
import { DashboardLayout, SidebarGroup } from '../dashboard-layout';

// Wraps the company dashboard: companies sell and rent equipment (pages 41–44, 47–50) and choose a
// delivery partner. Service providers have their own layouts (integration 2026-12-09).
// Owner: Ghaith (P2), shared UI.
@Component({
  selector: 'app-company-layout',
  imports: [Logo, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: '../dashboard-layout.html',
  styleUrl: '../dashboard-layout.css',
})
export class CompanyLayout extends DashboardLayout {
  readonly title = 'Company';
  readonly groups: SidebarGroup[] = [
    { links: [{ label: 'Dashboard', link: '/company/dashboard', icon: 'dashboard' }] },
    {
      title: 'Catalog',
      links: [
        { label: 'Equipment & Products', link: '/company/products', icon: 'box' },
        { label: 'Inventory', link: '/company/inventory', icon: 'layers' },
        { label: 'Pricing advisor', link: '/company/ai/pricing-advisor', icon: 'tag' },
      ],
    },
    {
      title: 'Requests',
      links: [
        { label: 'Orders', link: '/company/orders', icon: 'bag' },
        { label: 'Rentals', link: '/company/rentals', icon: 'cycle' },
        { label: 'Availability', link: '/company/availability', icon: 'calendar' },
      ],
    },
    {
      title: 'Business',
      links: [
        { label: 'Delivery partners', link: '/company/delivery-partner', icon: 'truck' },
        { label: 'Financial reports', link: '/company/reports', icon: 'chart' },
        { label: 'Portfolio & reviews', link: '/company/portfolio', icon: 'layers' },
        { label: 'Company profile', link: '/company/profile', icon: 'building' },
      ],
    },
  ];
}
