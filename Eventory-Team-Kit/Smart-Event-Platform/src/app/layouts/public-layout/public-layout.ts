import { Component, ElementRef, computed, inject, signal } from '@angular/core';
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

interface CategoryLink extends NavLink {
  /** 24×24 outline icon path for the category bar. */
  icon: string;
}

// Wraps public, marketplace, customer account and transaction pages (01–40).
// Owner: Ghaith (P2), shared UI. Brief page 01: logo, section links, Login and Register buttons and
// global search. Signed-in state comes from Abdallah's auth service (shared/session.ts): guests see
// Login/Register; customers get their account links; companies and admins get their dashboard.
@Component({
  selector: 'app-public-layout',
  imports: [AiLauncher, LocaleSwitcher, Logo, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './public-layout.html',
  styleUrls: ['./public-layout.css', './public-layout-footer.css'],
  host: { '(document:keydown.escape)': 'closeAll()', '(document:click)': 'onDocumentClick($event)' },
})
export class PublicLayout {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(Router);
  protected readonly session = inject(Session);

  protected readonly mainLinks: CategoryLink[] = [
    { label: 'Equipment', link: '/products', icon: 'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9zM3 7.5l9 4.5 9-4.5M12 12v9' },
    { label: 'Services', link: '/services', icon: 'M12 3l2.2 5.2L20 9l-4.4 3.8L17 18.5 12 15.6 7 18.5l1.4-5.7L4 9l5.8-.8L12 3z' },
    { label: 'Venues', link: '/venues', icon: 'M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6M9 11h.01M15 11h.01' },
    { label: 'Catering', link: '/catering', icon: 'M4 3v8a3 3 0 0 0 3 3v7M7 3v7M10 3v8a3 3 0 0 1-3 3M17 21V3c-2 1.5-3 4-3 7s1 4 3 4' },
    { label: 'Companies', link: '/companies', icon: 'M4 21V7a1 1 0 0 1 1-1h6v15M11 10h8a1 1 0 0 1 1 1v10M2 21h20M7 10h1M7 14h1M7 18h1M15 14h1M15 18h1' },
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
      links: [
        ...this.mainLinks.map(({ label, link }) => ({ label, link })),
        { label: 'Advanced search', link: '/search' },
        { label: 'AI planner', link: '/ai' },
      ],
    },
    {
      title: 'Plan',
      links: [
        { label: 'Create an event', link: '/events/create' },
        { label: 'My events', link: '/events' },
        { label: 'Wishlist', link: '/wishlist' },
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
  /** First letter of the signed-in name for the avatar; null shows the person icon. */
  protected readonly initial = computed(() => {
    const role = this.session.role();
    if (role === 'guest' || role === 'loading') return null;
    return this.session.name().trim().charAt(0).toUpperCase() || null;
  });

  constructor() {
    this.router.events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeAll());
  }

  /** Global search: opens Advanced Search (page 10) with the text as ?q= (contract to confirm with Saif). */
  protected search(event: Event, input: HTMLInputElement, type: HTMLSelectElement | null): void {
    event.preventDefault();
    const q = input.value.trim();
    const queryParams: Record<string, string> = {};
    if (q) queryParams['q'] = q;
    if (type && type.value !== 'products') queryParams['type'] = type.value;
    this.closeAll();
    this.router.navigate(['/search'], { queryParams });
  }

  /** Close the account menu after a link inside it is chosen. */
  protected onMenuClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a')) this.closeAll();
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
