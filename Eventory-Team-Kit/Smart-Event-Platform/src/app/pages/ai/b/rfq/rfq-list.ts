import { UiIcon, UiPageHeader } from '../../../../shared/ui';
// Brief 22 · the customer's RFQs. Agent B.
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdvancedDataNote, AdvancedSession } from '../advanced/advanced-session';
import { AdvancedStore } from '../advanced/advanced-store';
import { jod, type Rfq } from '../advanced/advanced-models';

@Component({
  selector: 'app-rfq-list',
  imports: [RouterLink, AdvancedDataNote, UiPageHeader, UiIcon],
  template: `
    <div class="adv-page stack-6">
      <ui-page-header title="My quote requests" description="Ask several suppliers at once, compare their offers, negotiate and pick the best one.">
        <a routerLink="/rfqs/new" class="btn btn-primary"><ui-icon name="plus" [size]="16" /> New request</a>
        <a routerLink="/ai/quote-analyzer" class="btn btn-secondary"><ui-icon name="sparkles" [size]="16" /> Analyze a quote or contract</a>
      </ui-page-header>
      <app-advanced-data-note />
      @if (state() === 'loading') {
        <p class="loading-row" role="status"><span class="spinner" aria-hidden="true"></span> Loading…</p>
      } @else if (state() === 'error') {
        <p class="alert alert-danger" role="alert">Your requests could not be loaded. Refresh to try again.</p>
      } @else {
        <ul class="list">
          @for (r of rfqs(); track r.id) {
            <li class="card card-link stack-2">
              <div class="row spread">
                <a [routerLink]="['/rfqs', r.id]"><h2>{{ r.title }}</h2></a>
                <span class="badge" [class]="badgeFor(r.status)">{{ r.status }}</span>
              </div>
              <p class="body-meta">
                {{ r.eventType }} · {{ r.eventDate }} · {{ r.attendees }} guests · budget {{ jod(r.budget) }} · offers due {{ r.deadline }}
              </p>
              <p>{{ r.bids.length }} offer{{ r.bids.length === 1 ? '' : 's' }} received</p>
            </li>
          } @empty {
            <li class="card stack-2">
              <p>You haven't sent any quote requests yet.</p>
              <p><a routerLink="/rfqs/new" class="btn btn-secondary btn-sm">Write your first request</a></p>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styleUrl: '../advanced/advanced.css',
})
export class RfqListPage {
  private readonly store = inject(AdvancedStore);
  private readonly session = inject(AdvancedSession);
  protected readonly rfqs = signal<Rfq[]>([]);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly jod = jod;

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const uid = await this.session.uid();
      const list = uid ? await firstValueFrom(this.store.list<Rfq>('rfqs', { customerId: uid })) : [];
      this.rfqs.set([...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }

  protected badgeFor(status: Rfq['status']): string {
    return 'badge ' + (status === 'open' ? 'badge-info' : status === 'awarded' ? 'badge-success' : 'badge-muted');
  }
}
