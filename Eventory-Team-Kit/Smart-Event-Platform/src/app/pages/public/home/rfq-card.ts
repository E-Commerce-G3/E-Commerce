import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiIcon } from '../../../shared/ui';

/** Home card that leads customers to a quote request (RFQ): one request, offers from several companies. */
@Component({
  selector: 'app-rfq-card',
  imports: [RouterLink, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="rfq" aria-labelledby="rfq-card-title">
      <span class="rfq-icon" aria-hidden="true"><ui-icon name="message" [size]="26" /></span>
      <div class="rfq-copy">
        <h2 id="rfq-card-title">Ask several companies for a price at once</h2>
        <p>Describe your event once and compare offers from several companies.</p>
      </div>
      <a class="btn btn-primary btn-lg" routerLink="/rfqs/new">Request quotes <ui-icon name="arrow-right" [size]="18" /></a>
    </section>
  `,
  styles: `
    :host { display: block; }
    .rfq {
      display: flex;
      align-items: center;
      gap: 24px;
      padding: 28px 32px;
      border-radius: var(--radius-md);
      background: var(--brand-band);
      border-inline-start: 4px solid var(--brand-crimson);
    }
    .rfq-icon {
      display: grid;
      place-items: center;
      flex: none;
      inline-size: 56px;
      block-size: 56px;
      border-radius: 50%;
      background: var(--brand-navy);
      color: var(--brand-on-navy);
    }
    .rfq-copy { flex: 1; min-inline-size: 0; }
    h2 {
      margin: 0 0 4px;
      font-family: var(--font-display);
      font-size: var(--text-xl);
      line-height: var(--leading-tight);
      letter-spacing: var(--tracking-display);
      color: var(--fg);
    }
    p { margin: 0; color: var(--muted); line-height: var(--leading-body); }
    .btn { flex: none; min-block-size: 44px; }
    @media (max-width: 720px) {
      .rfq { flex-direction: column; align-items: flex-start; gap: 16px; padding: 24px 20px; }
      .btn { inline-size: 100%; justify-content: center; }
    }
  `,
})
export class RfqCard {}
