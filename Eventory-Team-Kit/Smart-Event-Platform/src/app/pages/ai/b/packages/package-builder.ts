import { UiPageHeader } from '../../../../shared/ui';
// Brief 12 · AI Package Builder (company). The company gives the event type and attendee count;
// AI proposes a package from its own products and services with an initial total. The company edits
// items and prices, then publishes it through Lujain's PackagesApi. Agent B.
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiApiB, type PackageLine, type PackageSuggestion } from '../../../../services/ai-api.b';
import { PackagesApi } from '../../../../services/packages-api';
import { AdvancedSession } from '../advanced/advanced-session';
import { isAmount, isWholeQuantity, jod, roundJod } from '../advanced/advanced-models';

@Component({
  selector: 'app-package-builder',
  imports: [FormsModule, RouterLink, UiPageHeader],
  templateUrl: './package-builder.html',
  styleUrl: '../advanced/advanced.css',
})
export class PackageBuilderPage {
  private readonly ai = inject(AiApiB);
  private readonly packagesApi = inject(PackagesApi);
  private readonly session = inject(AdvancedSession);
  private readonly router = inject(Router);

  protected input = { eventType: '', attendees: null as number | null, days: 1 as number | null, budget: null as number | null, notes: '' };
  protected readonly suggestion = signal<PackageSuggestion | null>(null);
  protected lines: PackageLine[] = [];
  protected name = '';
  protected description = '';
  protected price: number | null = null;
  protected readonly busy = signal('');
  protected readonly error = signal('');
  protected readonly published = signal('');
  protected readonly jod = jod;

  protected subtotal(): number {
    return roundJod(this.lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0));
  }

  protected async build(): Promise<void> {
    const i = this.input;
    this.error.set('');
    if (!i.eventType.trim()) return void this.error.set('Enter the event type.');
    if (!isWholeQuantity(i.attendees)) return void this.error.set('Enter the number of attendees as a whole number (at least 1).');
    if (!isWholeQuantity(i.days) || i.days! > 30) return void this.error.set('Enter between 1 and 30 days.');
    if (i.budget !== null && !isAmount(i.budget)) return void this.error.set('The budget must be 0 JOD or more.');
    const companyId = await this.session.companyId();
    if (!companyId) return void this.error.set('No company profile is linked to this account.');
    this.busy.set('ai');
    try {
      const s = await firstValueFrom(
        this.ai.packageBuilder({
          companyId,
          eventType: i.eventType.trim(),
          attendees: i.attendees!,
          days: i.days!,
          budget: i.budget ?? undefined,
          notes: i.notes.trim() || undefined,
        }),
      );
      this.suggestion.set(s);
      this.lines = s.items.map((l) => ({ ...l }));
      this.name = s.name;
      this.description = s.description;
      this.price = s.suggestedPrice;
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.busy.set('');
    }
  }

  protected remove(index: number): void {
    this.lines = this.lines.filter((_, i) => i !== index);
  }

  protected addCustom(): void {
    this.lines = [...this.lines, { kind: 'custom', id: null, name: '', quantity: 1, unitPrice: 0, lineTotal: 0, note: '' }];
  }

  protected async publish(): Promise<void> {
    this.error.set('');
    if (!this.name.trim() || this.name.length > 80) return void this.error.set('Enter a package name (up to 80 characters).');
    if (!this.description.trim()) return void this.error.set('Enter a description.');
    if (!this.lines.length) return void this.error.set('Keep at least one item in the package.');
    for (const [i, l] of this.lines.entries()) {
      if (!l.name.trim()) return void this.error.set(`Item ${i + 1}: enter a name.`);
      if (!isWholeQuantity(l.quantity)) return void this.error.set(`Item ${i + 1}: the quantity must be a whole number of at least 1.`);
      if (!isAmount(l.unitPrice)) return void this.error.set(`Item ${i + 1}: the unit price must be 0 JOD or more.`);
    }
    if (!isAmount(this.price) || this.price === 0) return void this.error.set('Enter a package price above 0 JOD.');
    const companyId = await this.session.companyId();
    if (!companyId) return void this.error.set('No company profile is linked to this account.');
    if (!confirm(`Publish "${this.name.trim()}" for ${jod(this.price)}?`)) return;
    this.busy.set('publish');
    try {
      const saved = await firstValueFrom(
        this.packagesApi.create({
          companyId,
          name: this.name.trim(),
          description: this.description.trim(),
          // Lujain's packages store items as text lines.
          items: this.lines.map((l) => `${l.quantity} × ${l.name.trim()}`),
          price: roundJod(this.price!),
        }),
      );
      this.published.set(saved.id);
    } catch {
      this.error.set('The package was not published. Try again.');
    } finally {
      this.busy.set('');
    }
  }

  protected openServices(): void {
    void this.router.navigate(['/provider/services']);
  }
}
