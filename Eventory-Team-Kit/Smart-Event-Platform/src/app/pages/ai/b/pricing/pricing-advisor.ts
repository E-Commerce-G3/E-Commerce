import { UiPageHeader } from '../../../../shared/ui';
// Brief 19 · AI Dynamic Pricing Advisor (company). The server measures demand, stock use, competitor
// prices and the season for each of the company's products; the AI turns them into suggested prices
// with reasons. Nothing is written here: the company applies a price in Saif's Manage Products. Agent B.
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiApiB, type PricingAdvice } from '../../../../services/ai-api.b';
import { AdvancedSession } from '../advanced/advanced-session';
import { jod } from '../advanced/advanced-models';

@Component({
  selector: 'app-pricing-advisor',
  imports: [RouterLink, UiPageHeader],
  templateUrl: './pricing-advisor.html',
  styleUrl: '../advanced/advanced.css',
})
export class PricingAdvisorPage {
  private readonly ai = inject(AiApiB);
  private readonly session = inject(AdvancedSession);

  protected readonly advice = signal<PricingAdvice | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly jod = jod;

  /** "+10%" / "−8%" / "no change" between the current and the suggested price. */
  protected change(current: number, suggested: number | null): string {
    if (suggested === null || !current) return '';
    const pct = Math.round(((suggested - current) / current) * 100);
    return pct === 0 ? 'no change' : `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`;
  }

  protected async run(): Promise<void> {
    this.error.set('');
    const companyId = await this.session.companyId();
    if (!companyId) return void this.error.set('No company profile is linked to this account.');
    this.busy.set(true);
    try {
      this.advice.set(await firstValueFrom(this.ai.pricingAdvisor({ companyId })));
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
