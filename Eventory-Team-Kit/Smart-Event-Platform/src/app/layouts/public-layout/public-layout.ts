import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AiLauncher } from '../../shared/ai/ai-launcher';
import { AnnouncementBar } from '../../shared/ads/announcement-bar';
import { LoginReminder } from '../../shared/ads/login-reminder';
import { Logo } from '../../shared/logo/logo';
import { CURRENCIES, LANGUAGES, LocaleService, LocaleSwitcher, RATES_NOTE } from '../../shared/i18n/locale';
import { Session } from '../../shared/session';
import { IconName, UiIcon } from '../../shared/ui';

interface NavLink {
  label: string;
  link: string;
}

interface CategoryLink extends NavLink {
  icon: IconName;
}

// Wraps public, marketplace, customer account and transaction pages (01–40).
// Public theme (2026-12-09, inspired by MasterPiece): navy header, transparent over the home hero.
// Owner: Ghaith (P2), shared UI. Brief page 01: logo, section links, Login and Register buttons and
// global search. Signed-in state comes from Abdallah's auth service (shared/session.ts): guests see
// Login/Register; customers get their account links; companies and admins get their dashboard.
@Component({
  selector: 'app-public-layout',
  imports: [AiLauncher, AnnouncementBar, LocaleSwitcher, LoginReminder, Logo, RouterLink, RouterLinkActive, RouterOutlet, UiIcon],
  templateUrl: './public-layout.html',
  styleUrls: ['./public-header.css', './public-search.css', './public-layout-footer.css'],
  host: {
    '(document:keydown.escape)': 'closeAll()',
    '(document:click)': 'onDocumentClick($event)',
    '(window:scroll)': 'onScroll()',
  },
})
export class PublicLayout {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly router = inject(Router);
  protected readonly session = inject(Session);
  protected readonly locale = inject(LocaleService);
  protected readonly languages = LANGUAGES;
  protected readonly currencies = CURRENCIES;
  protected readonly ratesNote = RATES_NOTE;
  protected readonly currentLanguage = computed(
    () => LANGUAGES.find((l) => l.code === this.locale.language())?.label ?? 'English',
  );

  protected readonly mainLinks: CategoryLink[] = [
    { label: 'Equipment', link: '/products', icon: 'equipment' },
    { label: 'Services', link: '/services', icon: 'services' },
    { label: 'Venues', link: '/venues', icon: 'venues' },
    { label: 'Catering', link: '/catering', icon: 'catering' },
    { label: 'Companies', link: '/companies', icon: 'companies' },
  ];

  protected readonly accountLinks: NavLink[] = [
    { label: 'My events', link: '/events' },
    { label: 'My orders', link: '/account/orders' },
    { label: 'My rentals', link: '/account/rentals' },
    { label: 'My bookings', link: '/account/bookings' },
    { label: 'Quote requests', link: '/rfqs' },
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
      ],
    },
    {
      title: 'Plan',
      links: [
        { label: 'Create an event', link: '/events/create' },
        { label: 'My events', link: '/events' },
        { label: 'Request quotes', link: '/rfqs/new' },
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
  protected readonly localeOpen = signal(false);
  /** View state only. The header is transparent over the home hero until the page scrolls. */
  private readonly scrolled = signal(false);
  private readonly onHome = signal(this.isHome(this.router.url));
  protected readonly overHero = computed(() => this.onHome() && !this.scrolled() && !this.menuOpen());
  /** The full-screen search panel. */
  protected readonly expanded = signal(false);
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
      .subscribe((event) => {
        this.onHome.set(this.isHome((event as NavigationEnd).urlAfterRedirects));
        this.closeAll();
      });
    this.scrolled.set(typeof window !== 'undefined' && window.scrollY > 24);
  }

  private isHome(url: string): boolean {
    return ['/', '/home'].includes(url.split(/[?#]/)[0]);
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
    this.localeOpen.set(false);
    this.menuOpen.update((open) => !open);
  }

  protected toggleAccount(): void {
    this.localeOpen.set(false);
    this.accountOpen.update((open) => !open);
  }

  protected toggleLocale(): void {
    this.accountOpen.set(false);
    this.localeOpen.update((open) => !open);
  }

  /** Picking a currency is the usual last step, so the panel closes and focus returns to the pill. */
  protected pickCurrency(code: string): void {
    this.locale.setCurrency(code);
    this.localeOpen.set(false);
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('.locale-pill')?.focus(), 0);
  }

  protected signOut(): void {
    this.closeAll();
    void this.session.signOut();
  }

  protected closeAll(): void {
    this.menuOpen.set(false);
    this.accountOpen.set(false);
    this.localeOpen.set(false);
    this.expanded.set(false);
  }

  protected onScroll(): void {
    this.scrolled.set(window.scrollY > 24);
  }

  protected openSearch(): void {
    this.closeAll();
    this.expanded.set(true);
    setTimeout(() => document.getElementById('site-search')?.focus(), 0);
  }

  protected collapse(): void {
    const wasOpen = this.expanded();
    this.expanded.set(false);
    if (wasOpen) setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('[aria-controls="search-panel"]')?.focus(), 0);
  }

  protected onDocumentClick(event: MouseEvent): void {
    const header = this.host.nativeElement.querySelector('.site-header');
    const panel = this.host.nativeElement.querySelector('.search-panel');
    const target = event.target as Node;
    if (header && !header.contains(target) && !panel?.contains(target)) {
      this.menuOpen.set(false);
      this.accountOpen.set(false);
      this.localeOpen.set(false);
    }
  }
}
