// AI tools hub (/ai): lists every AI and advanced page from both agents' route files,
// grouped by who it's for, with the brief section 8 numbers it delivers.
import { Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LocaleSwitcher, RATES_NOTE } from '../../../shared/i18n/locale';
import { aiAAdminRoutes, aiACompanyRoutes, aiAPublicRoutes } from '../ai-a.routes';
import { aiBAdminRoutes, aiBCompanyRoutes, aiBProviderRoutes, aiBPublicRoutes } from '../ai-b.routes';
import { aiLink, type AiRoute, type AiRouteInfo } from '../ai-route-info';

interface HubEntry extends AiRouteInfo {
  link: string;
}

const AUDIENCES: { key: AiRouteInfo['audience']; title: string; note: string }[] = [
  { key: 'customer', title: 'For customers', note: 'Plan events, find equipment and compare offers.' },
  { key: 'company', title: 'For companies and service providers', note: 'Open from your dashboard. Needs a company or service provider account.' },
  { key: 'admin', title: 'For admins', note: 'Needs an admin account.' },
];

@Component({
  selector: 'app-ai-hub',
  imports: [RouterLink, LocaleSwitcher],
  template: `
    <div class="hub stack-8">
      <header class="hub-head">
        <div class="stack-2">
          <h1>AI tools</h1>
          <p class="lead">Smart helpers that work with the real products, services and venues on Eventory.</p>
        </div>
        <div class="hub-currency stack-1"><app-locale-switcher /><p class="body-meta">Prices on AI pages follow this currency. {{ ratesNote }}</p></div>
      </header>
      @for (group of groups(); track group.key) {
        @if (group.entries.length) {
          <section class="stack-4" [attr.aria-labelledby]="'hub-' + group.key">
            <div class="stack-2">
              <h2 [id]="'hub-' + group.key">{{ group.title }}</h2>
              <p class="body-muted">{{ group.note }}</p>
            </div>
            <ul class="hub-grid">
              @for (entry of group.entries; track entry.link) {
                <li>
                  <a class="card card-link hub-card" [routerLink]="entry.link">
                    <span class="hub-title">{{ entry.title }} <span class="hub-arrow" aria-hidden="true">→</span></span>
                    <span class="body-muted">{{ entry.summary }}</span>
                    <span class="body-meta hub-brief">Brief feature {{ entry.brief.join(', ') }}</span>
                  </a>
                </li>
              }
            </ul>
          </section>
        }
      }
    </div>
  `,
  styles: `
    .hub { max-inline-size: var(--container-max); margin-inline: auto; }
    .hub-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--space-6); }
    .hub-head h1 { font-size: var(--text-3xl, 2rem); }
    .hub-head .lead { color: var(--muted); max-inline-size: 60ch; }
    .hub-currency { max-inline-size: min(100%, 360px); min-inline-size: 0; }
    h2 { font-size: var(--text-xl); }
    .hub-grid { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-4); grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); }
    .hub-card { display: flex; flex-direction: column; gap: var(--space-2); block-size: 100%; text-decoration: none; color: inherit; }
    .hub-title { display: flex; justify-content: space-between; gap: var(--space-3); font-weight: 600; font-size: var(--text-base); }
    .hub-arrow { color: var(--muted); transition: transform var(--motion-base) var(--ease-standard); }
    .hub-card:hover .hub-arrow { color: var(--fg); transform: translateX(3px); }
    [dir='rtl'] .hub-arrow { transform: scaleX(-1); }
    [dir='rtl'] .hub-card:hover .hub-arrow { transform: scaleX(-1) translateX(3px); }
    .hub-brief { margin-block-start: auto; padding-block-start: var(--space-2); }
    h1, h2, p { margin: 0; }
  `,
})
export class AiHub {
  protected readonly ratesNote = RATES_NOTE;
  protected readonly groups = computed(() => {
    const entries: HubEntry[] = [
      ...collect('public', [...aiAPublicRoutes, ...aiBPublicRoutes]),
      ...collect('company', [...aiACompanyRoutes, ...aiBCompanyRoutes]),
      ...collect('provider', aiBProviderRoutes),
      ...collect('admin', [...aiAAdminRoutes, ...aiBAdminRoutes]),
    ].filter((e) => e.brief.length > 0);
    entries.sort((a, b) => a.brief[0] - b.brief[0]);
    return AUDIENCES.map((a) => ({ ...a, entries: entries.filter((e) => e.audience === a.key) }));
  });
}

function collect(area: 'public' | 'company' | 'provider' | 'admin', routes: AiRoute[]): HubEntry[] {
  return routes
    .filter((r) => r.data?.ai && r.path && !r.path.includes(':'))
    .map((r) => ({ ...r.data.ai, link: aiLink(area, r.path!) }));
}
