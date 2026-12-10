import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { deliveryAddressLine, type ProviderDeliveryAction } from '../../models/delivery';
import { StatusBadge } from '../../shared/status-badge/status-badge';
import { UiIcon } from '../../shared/ui';
import { DELIVERY_STEPS, type DeliveryRow, doneAt } from './delivery-workspace';

/**
 * Delivery provider · job card (rework 2026-12-10). One assigned order or rental delivery: what to
 * carry, where to pick it up and drop it off, who to call, the provider's fee, how far it has got,
 * and the next step as one button. Used by the dashboard and the Deliveries page.
 * Eventory theme tokens only; logical properties so it mirrors in RTL.
 */
@Component({
  selector: 'app-delivery-job',
  imports: [DatePipe, DecimalPipe, StatusBadge, UiIcon],
  template: `
    @let r = row();
    <article class="job" [class.done]="r.stage === 'done'" [attr.aria-labelledby]="'job-' + r.key">
      <div class="progress" aria-hidden="true">
        @for (s of steps; track s.status; let i = $index) {
          <span [class.on]="i <= stepIndex()"></span>
        }
      </div>

      <header class="head">
        <span class="kind">
          <ui-icon [name]="r.kind === 'order' ? 'box' : 'calendar'" [size]="14" />
          {{ r.kind === 'order' ? 'Order' : 'Rental' }}
        </span>
        <h3 class="ref" [id]="'job-' + r.key">{{ r.reference }}</h3>
        <app-status-badge class="status" kind="delivery" [status]="r.delivery.status" />
      </header>

      <p class="items">{{ r.items }}</p>
      <p class="step">Step {{ stepIndex() + 1 }} of {{ steps.length }} · {{ steps[stepIndex()].label }}
        @if (r.when) { · {{ r.when | date: 'mediumDate' }} }
      </p>

      <ol class="route">
        <li>
          <span class="dot" aria-hidden="true"></span>
          <span class="stop-label">Pick up</span>
          <span class="stop-main">{{ r.company }}</span>
        </li>
        <li>
          <span class="dot end" aria-hidden="true"></span>
          <span class="stop-label">Drop off</span>
          <span class="stop-main">{{ r.delivery.contact?.fullName || 'Customer' }}</span>
          <span class="stop-sub">{{ address() }}</span>
        </li>
      </ol>

      @if (!compact() && (r.delivery.contact?.phone || r.delivery.contact?.email)) {
        <div class="contact">
          @if (r.delivery.contact?.phone; as phone) {
            <a class="btn btn-outline btn-sm" [href]="'tel:' + phone"><ui-icon name="user" [size]="14" /> <span dir="ltr">{{ phone }}</span></a>
          }
          @if (r.delivery.contact?.email; as email) {
            <a class="btn btn-ghost btn-sm" [href]="'mailto:' + email"><ui-icon name="message" [size]="14" /> Email</a>
          }
        </div>
      }

      <footer class="foot">
        <span class="fee">
          <strong>{{ r.delivery.fee | number: '1.0-3' }} JOD</strong>
          <span>your fee</span>
        </span>
        <div class="acts">
          @if (r.stage === 'done') {
            <span class="finished"><ui-icon name="check" [size]="16" /> {{ finishedLabel() }} {{ doneAt(r) | date: 'mediumDate' }}</span>
          }
          @if (canReject()) {
            <button type="button" class="btn btn-ghost btn-sm" [disabled]="locked()" (click)="act.emit('reject')">Reject</button>
          }
          @if (primary(); as step) {
            <button type="button" class="btn" [class.btn-primary]="step.action === 'accept'" [class.btn-dark]="step.action !== 'accept'"
              [disabled]="locked()" [attr.aria-busy]="busy()" (click)="act.emit(step.action)">
              {{ busy() ? 'Saving…' : step.label }}
            </button>
          }
        </div>
      </footer>
    </article>
  `,
  styles: `
    :host { display: block; min-inline-size: 0; }
    .job {
      position: relative; display: grid; gap: var(--space-3); block-size: 100%;
      padding: var(--space-5); padding-block-start: calc(var(--space-5) + 4px);
      border-radius: var(--radius-lg); background: var(--bg); box-shadow: var(--elev-card); overflow: hidden;
    }
    .progress { position: absolute; inset-inline: 0; inset-block-start: 0; display: grid; grid-template-columns: repeat(5, 1fr); gap: 2px; }
    .progress span { block-size: 4px; background: var(--border-soft); }
    .progress span.on { background: var(--accent); }
    .done .progress span.on { background: var(--success); }

    .head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2) var(--space-3); }
    .kind {
      display: inline-flex; align-items: center; gap: 4px; padding: 2px 10px; border-radius: var(--radius-pill);
      background: var(--surface-warm); font-size: var(--text-xs); font-weight: 600;
    }
    .ref { margin: 0; font-family: var(--font-display); font-size: var(--text-base); font-weight: 600; }
    .status { margin-inline-start: auto; }

    .items { margin: 0; font-family: var(--font-display); font-size: var(--text-lg); font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
    .step { margin: 0; color: var(--muted); font-size: var(--text-xs); }

    .route { position: relative; display: grid; gap: var(--space-3); margin: 0; padding: var(--space-3) var(--space-4); padding-inline-start: calc(var(--space-4) + 20px);
      border-radius: var(--radius-md); background: var(--surface); list-style: none; }
    .route li { position: relative; display: grid; gap: 1px; min-inline-size: 0; }
    .route li + li::after {
      content: ''; position: absolute; inset-inline-start: -15px; inset-block-end: calc(100% - 4px); block-size: calc(var(--space-3) + 14px);
      border-inline-start: 2px dashed var(--muted);
    }
    .dot { position: absolute; inset-inline-start: -20px; inset-block-start: 4px; inline-size: 12px; block-size: 12px; border-radius: 50%;
      border: 3px solid var(--fg); background: var(--bg); }
    .dot.end { border-color: var(--accent); background: var(--accent); }
    .stop-label { color: var(--muted); font-size: var(--text-xs); }
    .stop-main { font-weight: 600; overflow-wrap: anywhere; }
    .stop-sub { color: var(--fg-2); font-size: var(--text-sm); overflow-wrap: anywhere; }

    .contact { display: flex; flex-wrap: wrap; gap: var(--space-2); }

    .foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3);
      margin-block-start: auto; padding-block-start: var(--space-3); border-block-start: 1px solid var(--border-soft); }
    .fee { display: grid; line-height: 1.2; }
    .fee strong { font-family: var(--font-display); font-size: var(--text-lg); color: var(--accent); font-variant-numeric: tabular-nums; }
    .fee span { color: var(--muted); font-size: var(--text-xs); }
    .acts { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--space-2); }
    .acts .btn { min-block-size: 44px; }
    .finished { display: inline-flex; align-items: center; gap: var(--space-1); color: var(--success); font-size: var(--text-sm); font-weight: 600; }
  `,
})
export class DeliveryJobCard {
  readonly row = input.required<DeliveryRow>();
  /** This card's step is being saved. */
  readonly busy = input(false);
  /** Any card is saving: buttons wait. */
  readonly locked = input(false);
  /** Hide the call and email buttons (dashboard preview). */
  readonly compact = input(false);
  readonly act = output<ProviderDeliveryAction>();

  protected readonly steps = DELIVERY_STEPS;
  protected readonly doneAt = doneAt;
  protected readonly stepIndex = computed(() =>
    Math.max(0, DELIVERY_STEPS.findIndex((s) => s.status === this.row().delivery.status)),
  );
  protected readonly address = computed(() => {
    const address = this.row().delivery.address;
    return address ? deliveryAddressLine(address) : 'Address not provided';
  });
  protected readonly primary = computed(() => this.row().actions.find((a) => a.action !== 'reject') ?? null);
  protected readonly canReject = computed(() => this.row().actions.some((a) => a.action === 'reject'));
  protected readonly finishedLabel = computed(() => (this.row().delivery.status === 'received' ? 'Receipt confirmed' : 'Delivered'));
}
