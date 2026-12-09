import { UiPageHeader } from '../../../../shared/ui';
// Brief 22 · RFQ & Vendor Bidding: the customer writes a Request for Quotation (with AI help)
// and sends it to several suppliers at once. Agent B.
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Company } from '../../../../models/company';
import { AiApiB } from '../../../../services/ai-api.b';
import { AdvancedDataNote, AdvancedSession } from '../advanced/advanced-session';
import { AdvancedStore } from '../advanced/advanced-store';
import { isAmount, isIsoDate, isWholeQuantity, todayIso, type Rfq, type RfqItem } from '../advanced/advanced-models';

@Component({
  selector: 'app-rfq-new',
  imports: [FormsModule, RouterLink, AdvancedDataNote, UiPageHeader],
  templateUrl: './rfq-new.html',
  styleUrl: '../advanced/advanced.css',
})
export class RfqNewPage {
  private readonly ai = inject(AiApiB);
  private readonly store = inject(AdvancedStore);
  private readonly session = inject(AdvancedSession);
  private readonly router = inject(Router);

  protected readonly today = todayIso();
  protected form = {
    title: '',
    eventType: '',
    eventDate: '',
    location: '',
    attendees: null as number | null,
    budget: null as number | null,
    deadline: '',
  };
  protected readonly items = signal<RfqItem[]>([{ label: '', quantity: 1, notes: '' }]);
  protected readonly companies = signal<Company[]>([]);
  protected readonly invited = signal<Set<string>>(new Set());
  protected description = '';
  protected readonly drafting = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly aiError = signal('');
  protected readonly errors = signal<Record<string, string>>({});

  constructor() {
    void this.session.companies().then((list) => this.companies.set(list.filter((c) => c.status !== 'hidden')));
  }

  protected addItem(): void {
    this.items.update((list) => [...list, { label: '', quantity: 1, notes: '' }]);
  }

  protected removeItem(index: number): void {
    this.items.update((list) => (list.length > 1 ? list.filter((_, i) => i !== index) : list));
  }

  protected setItem(index: number, field: keyof RfqItem, value: string): void {
    this.items.update((list) =>
      list.map((item, i) => (i === index ? { ...item, [field]: field === 'quantity' ? Number(value) : value } : item)),
    );
  }

  protected toggleInvite(id: string, on: boolean): void {
    this.invited.update((set) => {
      const next = new Set(set);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  protected async draftWithAi(): Promise<void> {
    this.aiError.set('');
    if (this.description.trim().length < 10) {
      this.aiError.set('Describe your event in a sentence or two first.');
      return;
    }
    if (this.form.attendees !== null && !isWholeQuantity(this.form.attendees)) {
      this.aiError.set('Attendees must be a whole number of at least 1.');
      return;
    }
    this.drafting.set(true);
    try {
      const draft = await firstValueFrom(
        this.ai.rfqDraft({ description: this.description, eventType: this.form.eventType, attendees: this.form.attendees }),
      );
      this.items.set(draft.items);
      if (!this.form.title.trim() && draft.title) this.form.title = draft.title;
    } catch (e) {
      this.aiError.set((e as Error).message);
    } finally {
      this.drafting.set(false);
    }
  }

  private validate(): Record<string, string> {
    const f = this.form;
    const e: Record<string, string> = {};
    if (!f.title.trim()) e['title'] = 'Enter a title.';
    else if (f.title.length > 80) e['title'] = 'Keep the title under 80 characters.';
    if (!f.eventType.trim()) e['eventType'] = 'Enter the event type.';
    if (!isIsoDate(f.eventDate)) e['eventDate'] = 'Enter a valid event date.';
    else if (f.eventDate <= this.today) e['eventDate'] = 'The event date must be after today.';
    if (!f.location.trim()) e['location'] = 'Enter the event location.';
    if (!isWholeQuantity(f.attendees)) e['attendees'] = 'Enter a whole number of attendees (at least 1).';
    if (!isAmount(f.budget)) e['budget'] = 'Enter a budget of 0 JOD or more.';
    if (!isIsoDate(f.deadline)) e['deadline'] = 'Enter a valid deadline for offers.';
    else if (f.deadline < this.today) e['deadline'] = "The deadline can't be in the past.";
    else if (isIsoDate(f.eventDate) && f.deadline >= f.eventDate) e['deadline'] = 'Offers must be due before the event date.';
    const items = this.items();
    if (!items.length) e['items'] = 'Add at least one item.';
    items.forEach((item, i) => {
      if (!item.label.trim()) e['items'] = `Item ${i + 1}: enter what you need.`;
      else if (!isWholeQuantity(item.quantity)) e['items'] = `Item ${i + 1}: the quantity must be a whole number of at least 1.`;
    });
    return e;
  }

  protected async submit(): Promise<void> {
    this.error.set('');
    const errors = this.validate();
    this.errors.set(errors);
    if (Object.keys(errors).length) {
      this.error.set('Fix the highlighted fields.');
      return;
    }
    const uid = await this.session.uid();
    if (!uid) {
      this.error.set('Log in with a customer account to send an RFQ.');
      return;
    }
    this.saving.set(true);
    try {
      const f = this.form;
      const saved = await firstValueFrom(
        this.store.create<Rfq>('rfqs', {
          customerId: uid,
          title: f.title.trim(),
          eventType: f.eventType.trim(),
          eventDate: f.eventDate,
          location: f.location.trim(),
          attendees: f.attendees!,
          budget: f.budget!,
          deadline: f.deadline,
          items: this.items().map((i) => ({ label: i.label.trim(), quantity: i.quantity, notes: i.notes.trim() })),
          invitedCompanyIds: [...this.invited()],
          status: 'open',
          bids: [],
          awardedBidId: null,
          contractId: null,
        }),
      );
      await this.router.navigate(['/rfqs', saved.id]);
    } catch {
      this.error.set('The RFQ was not saved. Try again.');
    } finally {
      this.saving.set(false);
    }
  }
}
