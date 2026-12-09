import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, from, map, of, startWith, switchMap } from 'rxjs';
import { deliveryAddressLine } from '../models/delivery';
import type { Order } from '../models/order';
import type { Rental } from '../models/rental';
import { CompaniesApi } from '../services/companies-api';
import { DeliveryPartners } from '../services/delivery-partners';
import { DeliveryWorkflow } from '../services/delivery-workflow';
import { FulfillmentTimeline } from './fulfillment-timeline/fulfillment-timeline';
import { StatusBadge } from './status-badge/status-badge';

@Component({
  selector: 'app-delivery-tracking',
  imports: [DatePipe, DecimalPipe, FulfillmentTimeline, RouterLink, StatusBadge],
  styles: [':host { display: grid; gap: 16px; } .delivery-actions { display: grid; gap: 8px; justify-items: start; }'],
  template: `
    @if (record().delivery; as delivery) {
      <div>
        <app-status-badge kind="delivery" [status]="delivery.status" />
        <p>Delivery provider <strong>{{ names().get(delivery.providerId) || 'Provider #' + delivery.providerId }}</strong></p>
        <p>{{ addressLine(delivery.address) }}</p>
        <p>Delivery fee <strong>{{ delivery.fee | number:'1.2-3' }} JOD</strong></p>
      </div>
      <app-fulfillment-timeline kind="delivery" [status]="delivery.status"
        [dispatchedAt]="delivery.shippedAt" [deliveredOn]="delivery.deliveredAt" [receivedAt]="delivery.receivedAt" />
      @if (companyView() && delivery.rejected.length) {
        <details>
          <summary>Delivery rejection history</summary>
          <ul>
            @for (entry of delivery.rejected; track entry.providerId) {
              <li>{{ names().get(entry.providerId) || 'Provider #' + entry.providerId }} rejected on {{ entry.rejectedAt | date:'medium' }}</li>
            }
          </ul>
        </details>
      }
      @if (companyView() && delivery.status === 'reassignmentRequired') {
        <div class="delivery-actions">
          @switch (alternatives()?.kind) {
            @case ('loading') { <p role="status">Checking approved delivery partners…</p> }
            @case ('error') { <p role="alert">Delivery partners could not be loaded. Refresh this order to try again.</p> }
            @case ('ready') {
              @if (alternatives()?.partners?.length) {
                <label class="field">
                  <span>Reassign delivery provider</span>
                  <select #partner (change)="replacement.set(partner.value)" [disabled]="busy()">
                    <option value="">Choose an approved partner</option>
                    @for (option of alternatives()!.partners; track option.id) {
                      <option [value]="option.id">{{ option.name }}</option>
                    }
                  </select>
                </label>
                <button class="btn btn-primary btn-sm" type="button" [disabled]="!replacement() || busy()" (click)="act()">
                  Send delivery request
                </button>
              } @else {
                <p role="status">No alternative approved partner is available. This delivery is waiting for reassignment.</p>
                <a routerLink="/company/delivery-partner">Find delivery providers</a>
              }
            }
          }
        </div>
      }
      @if (!companyView() && delivery.status === 'delivered') {
        <div><button class="btn btn-primary btn-sm" type="button" [disabled]="busy()" (click)="act()">Confirm receipt</button></div>
      }
      @if (message(); as feedback) {
        <p class="alert" [class.alert-success]="feedback.ok" [class.alert-danger]="!feedback.ok" role="status">{{ feedback.text }}</p>
      }
    }
  `,
})
export class DeliveryTracking {
  readonly record = input.required<Order | Rental>();
  readonly companyView = input(false);
  readonly saved = output<Order | Rental>();
  private readonly workflow = inject(DeliveryWorkflow);
  private readonly partners = inject(DeliveryPartners);
  protected readonly addressLine = deliveryAddressLine;
  protected readonly replacement = signal('');
  protected readonly busy = signal(false);
  protected readonly message = signal<{ ok: boolean; text: string } | null>(null);

  protected readonly names = toSignal(inject(CompaniesApi).getCompanies().pipe(
    map(companies => new Map(companies.map(company => [company.id, company.name]))),
    catchError(() => of(new Map<string, string>())),
  ), { initialValue: new Map<string, string>() });

  private readonly reassignment = computed(() => {
    const record = this.record();
    if (!this.companyView() || record.delivery?.status !== 'reassignmentRequired') return null;
    const companyId = 'items' in record ? record.items[0]?.companyId : record.companyId;
    return companyId ? { companyId, excluded: new Set(record.delivery.rejected.map(entry => entry.providerId)) } : null;
  });

  protected readonly alternatives = toSignal(toObservable(this.reassignment).pipe(
    switchMap(request => {
      if (!request) return of(null);
      this.replacement.set('');
      return from(this.partners.approved(request.companyId).then(partners => ({
        kind: 'ready' as const, partners: partners.filter(partner => !request.excluded.has(partner.id)),
      }))).pipe(
        startWith({ kind: 'loading' as const, partners: [] }),
        catchError(() => of({ kind: 'error' as const, partners: [] })),
      );
    }),
  ));

  protected async act(): Promise<void> {
    if (this.busy()) return;
    const record = this.record();
    const kind = 'items' in record ? 'order' : 'rental';
    const reassign = this.companyView();
    if (reassign && !this.replacement()) return;
    if (!reassign && !confirm('Confirm that you received the delivery?')) return;
    this.busy.set(true);
    this.message.set(null);
    try {
      const updated = reassign
        ? await this.workflow.reassign(kind, record.id, this.replacement())
        : await this.workflow.receive(kind, record.id);
      this.saved.emit(updated);
      this.message.set({ ok: true, text: reassign ? 'Delivery request sent.' : 'Receipt confirmed.' });
    } catch (error) {
      this.message.set({ ok: false, text: error instanceof Error ? error.message : 'Check the saved delivery and try again.' });
    } finally {
      this.busy.set(false);
    }
  }
}
