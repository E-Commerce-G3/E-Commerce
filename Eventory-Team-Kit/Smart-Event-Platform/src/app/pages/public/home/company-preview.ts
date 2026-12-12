import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Company } from '../../../models/company';
import { UiIcon, UiPhoto } from '../../../shared/ui';

export interface FeaturedCompany {
  company: Company;
  count: number;
  photos: string[];
}

@Component({
  selector: 'app-company-preview',
  imports: [RouterLink, UiIcon, UiPhoto],
  template: `
    @let company = entry().company;
    <a [routerLink]="['/companies', company.id]">
      <span class="portfolio">
        @for (photo of entry().photos; track photo) {
          <ui-photo [src]="photo" [label]="company.name" ratio="auto" [eager]="true" [rounded]="false" />
        } @empty {
          @if (company.logo) {
            <ui-photo [src]="company.logo" [label]="company.name" ratio="auto" />
          } @else {
            <ui-icon name="building" [size]="42" />
          }
        }
      </span>
      <strong>{{ company.name }} <ui-icon name="arrow-right" [size]="18" /></strong>
      @if (company.type) { <span class="specialty">{{ company.type }}</span> }
      <span class="meta">
        <ui-icon name="location" [size]="14" />
        {{ company.location || 'Jordan' }} · {{ entry().count }} {{ entry().count === 1 ? 'listing' : 'listings' }}
      </span>
    </a>
  `,
  styles: `
    :host { display: block; min-inline-size: 0; }
    a {
      display: grid; gap: 6px; color: var(--fg); text-decoration: none; text-transform: none;
      font: 400 14px/1.4 var(--font-body); letter-spacing: normal;
    }
    .portfolio {
      display: grid; grid-template-columns: 2fr 1fr; grid-template-rows: repeat(2, minmax(0, 1fr));
      gap: 3px; aspect-ratio: 1.85; overflow: hidden; margin-block-end: 6px;
      border-radius: var(--radius-md); background: var(--surface-warm);
    }
    .portfolio > :first-child, .portfolio > :nth-child(2):last-child { grid-row: span 2; }
    .portfolio > :only-child { grid-column: span 2; }
    .portfolio > ui-icon { place-self: center; }
    strong, .meta { display: flex; gap: 5px; align-items: center; overflow-wrap: anywhere; }
    strong { justify-content: space-between; font: 600 17px/1.3 var(--font-display); }
    .specialty { color: var(--brand-crimson); font-weight: 600; }
    .meta { color: var(--muted); }
    a:hover strong { color: var(--brand-crimson); }
    :host-context([dir=rtl]) strong ui-icon { transform: scaleX(-1); }
  `,
})
export class CompanyPreview {
  readonly entry = input.required<FeaturedCompany>();
}
