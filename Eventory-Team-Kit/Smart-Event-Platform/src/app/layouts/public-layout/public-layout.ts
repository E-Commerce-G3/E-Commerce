import { Component, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AiLauncher } from '../../shared/ai/ai-launcher';
import { Logo } from '../../shared/logo/logo';
import { LocaleSwitcher } from '../../shared/i18n/locale';
import { Session } from '../../shared/session';

interface NavLink {
  label: string;
  link: string;
}

// Wraps public, marketplace, customer account and transaction pages (01–40).
// Owner: Ghaith (P2), shared UI. Brief page 01: logo, section links, Login and Register buttons and
// global search. Signed-in state comes from Abdallah's auth service (shared/session.ts): guests see
// Login/Register; customers get their account links; companies and admins get their dashboard.
@Component({
  selector: 'app-public-layout',
  imports: [AiLauncher, LocaleSwitcher, Logo, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './public-layout.html',
  styleUrl: './public-layout.css',
  host: { '(document:keydown.escape)': 'closeAll()', '(document:click)': 'onDocumentClick($event)' },
})
export class PublicLayout {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(Router);
  protected readonly session = inject(Session);

  protected readonly mainLinks: NavLink[] = [
    { label: 'Products', link: '/products' },
    { label: 'Services', link: '/services' },
    { label: 'Venues', link: '/venues' },
    { label: 'Catering', link: '/catering' },
    { label: 'Companies', link: '/companies' },
    { label: 'AI', link: '/ai' },
  ];

  protected readonly accountLinks: NavLink[] = [
    { label: 'My events', link: '/events' },
    { label: 'My orders', link: '/account/orders' },
    { label: 'My rentals', link: '/account/rentals' },
    { label: 'My bookings', link: '/account/bookings' },
    { label: 'Wishlist', link: '/wishlist' },
    { label: 'My reviews', link: '/account/reviews' },
    { label: 'Profile', link: '/account/profile' },
  ];

  protected readonly footerColumns: { title: string; links: NavLink[] }[] = [
    {
      title: 'Explore',
      links: [...this.mainLinks, { label: 'Advanced search', link: '/search' }],
    },
    {
      title: 'Plan',
      links: [
        { label: 'Create an event', link: '/events/create' },
        { label: 'My events', link: '/events' },
        { label: 'Cart', link: '/cart' },
      ],
    },
    {
      title: 'Eventory',
      links: [
        { label: 'About us', link: '/about' },
        { label: 'Contact us', link: '/contact' },
      ],
    },
    {
      title: 'For businesses',
      links: [
        { label: 'Company dashboard', link: '/company' },
        { label: 'Service provider dashboard', link: '/provider' },
      ],
    },
  ];

  protected readonly year = new Date().getFullYear();
  protected readonly menuOpen = signal(false);
  protected readonly accountOpen = signal(false);

  constructor() {
    this.router.events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeAll());
  }

  /** Global search: opens Advanced Search (page 10) with the text as ?q= (contract to confirm with Saif). */
  protected search(event: Event, input: HTMLInputElement): void {
    event.preventDefault();
    const q = input.value.trim();
    this.closeAll();
    this.router.navigate(['/search'], { queryParams: q ? { q } : {} });
  }

  protected toggleMenu(): void {
    this.accountOpen.set(false);
    this.menuOpen.update((open) => !open);
  }

  protected toggleAccount(): void {
    this.accountOpen.update((open) => !open);
  }

  protected signOut(): void {
    this.closeAll();
    void this.session.signOut();
  }

  protected closeAll(): void {
    this.menuOpen.set(false);
    this.accountOpen.set(false);
  }

  protected onDocumentClick(event: MouseEvent): void {
    const header = this.host.nativeElement.querySelector('.site-header');
    if (header && !header.contains(event.target as Node)) this.closeAll();
  }
}
