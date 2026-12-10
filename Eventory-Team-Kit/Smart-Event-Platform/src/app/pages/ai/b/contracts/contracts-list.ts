import { UiIcon, UiPageHeader } from '../../../../shared/ui';
// Brief 24 · Digital Contracts & Rental Deposits: list for the customer (/contracts) or the
// company (/company/contracts). Companies can also draft a contract for one of their rentals. Agent B.
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, of } from 'rxjs';
import type { Rental } from '../../../../models/rental';
import { RentalsApi } from '../../../../services/rentals-api';
import { RentalProducts } from '../../../rentals/rental-products';
import { AdvancedDataNote, AdvancedSession } from '../advanced/advanced-session';
import { AdvancedStore } from '../advanced/advanced-store';
import { CONTRACT_STATUS_LABELS, DEPOSIT_STATUS_LABELS, jod, type Contract } from '../advanced/advanced-models';
import { contractFromRental } from '../advanced/contract-drafts';

@Component({
  selector: 'app-contracts-list',
  imports: [RouterLink, AdvancedDataNote, UiPageHeader, UiIcon],
  template: `
    <div class="adv-page stack-6">
      <ui-page-header [title]="role === 'company' ? 'Rental contracts' : 'My contracts'" description="Rental agreements signed online, with the deposit, cancellation policy, payment terms and the equipment condition at delivery and return.">
        @if (role !== 'company') {
          <a routerLink="/ai/quote-analyzer" class="btn btn-secondary"><ui-icon name="sparkles" [size]="16" /> Analyze a quote or contract</a>
        }
      </ui-page-header>
      <app-advanced-data-note />
      @if (error()) { <p class="alert alert-danger" role="alert">{{ error() }}</p> }
      @if (state() === 'loading') {
        <p class="loading-row" role="status"><span class="spinner" aria-hidden="true"></span> Loading…</p>
      } @else if (state() === 'noAccount') {
        <p class="alert alert-danger" role="alert">{{ role === 'company' ? 'No company profile is linked to this account.' : 'Log in to see your contracts.' }}</p>
      } @else {
        <ul class="list">
          @for (c of contracts(); track c.id) {
            <li class="card stack-2">
              <div class="row spread">
                <a [routerLink]="[base, c.id]"><h2>{{ c.title }}</h2></a>
                <span class="badge" [class.badge-success]="c.status === 'signed' || c.status === 'active'" [class.badge-info]="c.status === 'sent' || c.status === 'draft'" [class.badge-muted]="c.status === 'closed' || c.status === 'cancelled'">{{ statusLabel[c.status] }}</span>
              </div>
              <p class="body-meta">
                {{ role === 'company' ? 'Customer ' + c.customerId.slice(0, 8) + '…' : names().get(c.companyId) ?? 'Company ' + c.companyId }}
                · {{ c.startDate }} → {{ c.endDate }} · total {{ jod(c.total) }} · deposit {{ jod(c.deposit.amount) }} ({{ depositLabel[c.deposit.status] }})
              </p>
            </li>
          } @empty {
            <li class="card body-muted">
              No contracts yet.
              @if (role === 'customer') { They're created when you accept an offer on a <a routerLink="/rfqs">quote request</a>. }
            </li>
          }
        </ul>

        @if (role === 'company') {
          <section class="card stack-3">
            <h2>Draft a contract for a rental</h2>
            <p class="body-muted">Rentals from Manage Rentals that don't have a contract yet. The draft copies the dates, quantity, price and deposit; you edit the terms before sending it to the customer.</p>
            @if (rentalsWithoutContract().length) {
              <div class="table-wrap">
                <table>
                  <thead><tr><th>Rental</th><th>Product</th><th>Dates</th><th class="num">Qty</th><th class="num">Total</th><th>Status</th><th></th></tr></thead>
                  <tbody>
                    @for (r of rentalsWithoutContract(); track r.id) {
                      <tr>
                        <td>#{{ r.id }}</td>
                        <td>{{ productName(r.productId) }}</td>
                        <td>{{ r.startDate }} → {{ r.endDate }}</td>
                        <td class="num">{{ r.quantity }}</td>
                        <td class="num">{{ jod(r.totalPrice) }}</td>
                        <td>{{ r.status }}</td>
                        <td><button type="button" class="btn btn-secondary btn-sm" (click)="draftFor(r)" [disabled]="busy()">Draft contract</button></td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="body-muted">Every open rental already has a contract.</p>
            }
          </section>
        }
      }
    </div>
  `,
  styleUrl: '../advanced/advanced.css',
})
export class ContractsListPage {
  private readonly store = inject(AdvancedStore);
  private readonly session = inject(AdvancedSession);
  private readonly rentalsApi = inject(RentalsApi);
  private readonly rentalProducts = inject(RentalProducts);
  private readonly router = inject(Router);
  protected readonly role: 'customer' | 'company' = inject(ActivatedRoute).snapshot.data['role'] ?? 'customer';
  protected readonly base = this.role === 'company' ? '/company/contracts' : '/contracts';

  protected readonly contracts = signal<Contract[]>([]);
  protected readonly rentals = signal<Rental[]>([]);
  protected readonly products = signal<Record<string, { name: string }>>({});
  protected readonly names = signal(new Map<string, string>());
  protected readonly state = signal<'loading' | 'ready' | 'noAccount'>('loading');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly statusLabel = CONTRACT_STATUS_LABELS;
  protected readonly depositLabel = DEPOSIT_STATUS_LABELS;
  protected readonly jod = jod;

  protected readonly rentalsWithoutContract = computed(() => {
    const linked = new Set(this.contracts().filter((c) => c.status !== 'cancelled').map((c) => c.rentalId));
    return this.rentals().filter((r) => ['pending', 'approved', 'delivered'].includes(r.status) && !linked.has(r.id));
  });

  constructor() {
    void this.load();
  }

  protected productName(id: string): string {
    return this.products()[id]?.name ?? `Product ${id}`;
  }

  private async load(): Promise<void> {
    try {
      const [uid, companyId, names] = await Promise.all([this.session.uid(), this.session.companyId(), this.session.companyNames()]);
      this.names.set(names);
      const filter = this.role === 'company' ? (companyId ? { companyId } : null) : uid ? { customerId: uid } : null;
      if (!filter) {
        this.state.set('noAccount');
        return;
      }
      const list = await firstValueFrom(this.store.list<Contract>('contracts', filter));
      this.contracts.set([...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      if (this.role === 'company' && companyId) {
        const [rentals, products] = await Promise.all([
          firstValueFrom(this.rentalsApi.listByCompany(companyId).pipe(catchError(() => of([] as Rental[])))),
          firstValueFrom(this.rentalProducts.byId().pipe(catchError(() => of({})))),
        ]);
        this.rentals.set(rentals);
        this.products.set(products as Record<string, { name: string }>);
      }
      this.state.set('ready');
    } catch {
      this.error.set('Contracts could not be loaded. Refresh to try again.');
      this.state.set('ready');
    }
  }

  protected async draftFor(rental: Rental): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const contract = await firstValueFrom(
        this.store.create<Contract>('contracts', contractFromRental(rental, this.productName(rental.productId))),
      );
      await this.router.navigate([this.base, contract.id]);
    } catch {
      this.error.set('The contract was not created. Try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
