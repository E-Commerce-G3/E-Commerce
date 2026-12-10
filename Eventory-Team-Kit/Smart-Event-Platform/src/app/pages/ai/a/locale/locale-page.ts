import { UiPageHeader } from '../../../../shared/ui';
// Brief 31: Multi-Language & Multi-Currency Support. Agent A (taken over from B on 2026-12-09).
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CURRENCIES, LocaleService, LocaleSwitcher, MoneyPipe, RATES_NOTE } from '../../../../shared/i18n/locale';

@Component({
  selector: 'app-locale-page',
  imports: [RouterLink, LocaleSwitcher, MoneyPipe, UiPageHeader],
  styleUrl: '../../ai-page.css',
  template: `
    <div class="ai-page stack-6">
      <ui-page-header title="Language and currency" description="Pick how Eventory talks to you and which currency prices are shown in. Your choice is remembered on this device.">
        <span headerMeta class="eyebrow">Brief feature 31</span>
      </ui-page-header>
      <div class="card ai-result stack-3">
        <app-locale-switcher />
        <p class="body-meta">English is the only language for now; Arabic is planned. {{ note }}</p>
      </div>
      <div class="card ai-result stack-3">
        <h2>Example: a chair that rents for 2 JOD a day</h2>
        <p>{{ '2 JOD' | money }} per day · 120 chairs for 3 days: {{ 720 | money }}</p>
        <table class="ai-table">
          <thead><tr><th>Currency</th><th>1 JOD =</th></tr></thead>
          <tbody>@for (c of currencies; track c.code) {<tr [style.font-weight]="c.code === locale.currency().code ? 600 : 400"><td>{{ c.label }}</td><td>{{ c.perJod }} {{ c.code }}</td></tr>}</tbody>
        </table>
        <p class="ai-form-actions">
          <a class="btn btn-primary btn-sm" routerLink="/ai/shopping-assistant">Shop with these prices</a>
          <a class="btn btn-secondary btn-sm" routerLink="/ai">All AI tools</a>
        </p>
      </div>
    </div>
  `,
})
export class LocalePage {
  protected readonly locale = inject(LocaleService);
  protected readonly currencies = CURRENCIES;
  protected readonly note = RATES_NOTE;
}
