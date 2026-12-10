import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import type { Company } from '../../models/company';
import { UiIcon } from '../../shared/ui';

/**
 * Delivery provider · partner card (rework 2026-12-10). One company: logo or initial, name, where it
 * is, how to reach it, a dated note ("Partner since …", "Asked on …"), optional delivery figures,
 * and the page's own buttons projected into [cardActions]. Used on the dashboard, Partner requests
 * and Partner companies. Eventory theme tokens only; logical properties for RTL.
 */
@Component({
  selector: 'app-delivery-partner',
  imports: [DecimalPipe, UiIcon],
  template: `
    @let c = company();
    <article class="partner" [class.muted]="muted()" [attr.aria-labelledby]="'partner-' + c.id">
      <header class="head">
        <span class="mark" aria-hidden="true">
          @if (c.logo) { <img [src]="c.logo" alt="" /> } @else { {{ initial() }} }
        </span>
        <div class="who">
          <h3 [id]="'partner-' + c.id">{{ c.name || 'Unnamed company' }}</h3>
          <p>
            @if (c.location) { <ui-icon name="location" [size]="12" /> {{ c.location }} · }
            {{ note() }}
          </p>
        </div>
      </header>

      @if (c.description && showAbout()) {
        <p class="about">{{ c.description }}</p>
      }

      @if (stats(); as s) {
        <dl class="stats">
          <div><dt>Active</dt><dd>{{ s.open }}</dd></div>
          <div><dt>Delivered</dt><dd>{{ s.done }}</dd></div>
          <div><dt>You earned</dt><dd>{{ s.earned | number: '1.0-3' }} <small>JOD</small></dd></div>
        </dl>
      }

      @if (c.contactInfo.email || c.contactInfo.phone) {
        <div class="contact">
          @if (c.contactInfo.phone) {
            <a class="btn btn-outline btn-sm" [href]="'tel:' + c.contactInfo.phone"><ui-icon name="user" [size]="14" /> <span dir="ltr">{{ c.contactInfo.phone }}</span></a>
          }
          @if (c.contactInfo.email) {
            <a class="btn btn-ghost btn-sm" [href]="'mailto:' + c.contactInfo.email"><ui-icon name="message" [size]="14" /> Email</a>
          }
        </div>
      }

      <div class="acts"><ng-content select="[cardActions]" /></div>
    </article>
  `,
  styles: `
    :host { display: block; min-inline-size: 0; }
    .partner { display: grid; gap: var(--space-4); block-size: 100%; padding: var(--space-5); border-radius: var(--radius-lg); background: var(--bg); box-shadow: var(--elev-card); }
    .partner.muted { box-shadow: none; border: 1px solid var(--border); background: var(--surface); }
    .head { display: flex; align-items: center; gap: var(--space-3); min-inline-size: 0; }
    .mark {
      display: grid; place-items: center; flex: none; inline-size: 52px; block-size: 52px; overflow: hidden;
      border-radius: var(--radius-md); background: var(--brand-navy); color: var(--brand-on-navy);
      font-family: var(--font-display); font-size: var(--text-xl); font-weight: 700; text-transform: uppercase;
    }
    .mark img { inline-size: 100%; block-size: 100%; object-fit: cover; }
    .who { min-inline-size: 0; }
    .who h3 { margin: 0; font-family: var(--font-display); font-size: var(--text-lg); font-weight: 600; overflow-wrap: anywhere; }
    .who p { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin: 2px 0 0; color: var(--muted); font-size: var(--text-sm); }
    .about { margin: 0; color: var(--fg-2); font-size: var(--text-sm); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
    .stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; border-radius: var(--radius-md); background: var(--surface); }
    .stats div { display: grid; gap: 2px; padding: var(--space-3) var(--space-4); }
    .stats div + div { border-inline-start: 1px solid var(--border-soft); }
    .stats dt { color: var(--muted); font-size: var(--text-xs); }
    .stats dd { margin: 0; font-family: var(--font-display); font-size: var(--text-lg); font-weight: 700; font-variant-numeric: tabular-nums; }
    .stats small { font-size: var(--text-xs); font-weight: 600; color: var(--muted); }
    .contact { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .acts { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--space-2); margin-block-start: auto; }
    .acts:empty { display: none; }
    .acts ::ng-deep .btn { min-block-size: 44px; }
  `,
})
export class DeliveryPartnerCard {
  readonly company = input.required<Company>();
  /** The dated line under the name, e.g. "Partner since 10 Dec 2026". */
  readonly note = input('');
  readonly stats = input<{ open: number; done: number; earned: number } | null>(null);
  readonly showAbout = input(true);
  /** Quieter style for history (rejected requests). */
  readonly muted = input(false);

  protected readonly initial = computed(() => (this.company().name || '?').trim().charAt(0));
}
