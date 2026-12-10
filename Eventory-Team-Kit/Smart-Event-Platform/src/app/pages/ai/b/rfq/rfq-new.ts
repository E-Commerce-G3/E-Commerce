import { UiPageHeader } from '../../../../shared/ui';
// Brief 22 · RFQ & Vendor Bidding: the customer writes a Request for Quotation (with AI help)
// and sends it to several suppliers at once. Agent B.
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, catchError, firstValueFrom, forkJoin, of } from 'rxjs';
import type { Company } from '../../../../models/company';
import { AiApiB } from '../../../../services/ai-api.b';
import { DeliveryPartners } from '../../../../services/delivery-partners';
import { CateringApi } from '../../../../services/catering-api';
import { EventsApi } from '../../../../services/events-api';
import { ProductsApi } from '../../../../services/products-api';
import { ServicesApi } from '../../../../services/services-api';
import { VenuesApi } from '../../../../services/venues-api';
import { locationLabel } from '../../../booking-flow/booking-rules';
import { AdvancedDataNote, AdvancedSession } from '../advanced/advanced-session';
import { AdvancedStore } from '../advanced/advanced-store';
import { isAmount, isIsoDate, isWholeQuantity, todayIso, type Rfq, type RfqItem } from '../advanced/advanced-models';

/** A Firebase uid: letters and digits only. Seed listings use placeholders such as `firebase-demo-cedar-001`. */
const FIREBASE_UID = /^[A-Za-z0-9]{20,128}$/;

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
  private readonly route = inject(ActivatedRoute);
  private readonly events = inject(EventsApi);
  private readonly delivery = inject(DeliveryPartners);
  private readonly productsApi = inject(ProductsApi);
  private readonly servicesApi = inject(ServicesApi);
  private readonly venuesApi = inject(VenuesApi);
  private readonly cateringApi = inject(CateringApi);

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
  /** Name of the event the form was filled from (`?eventId=`), shown above the form. */
  protected readonly fromEvent = signal('');

  constructor() {
    void this.loadSuppliers();
    const eventId = this.route.snapshot.queryParamMap.get('eventId');
    if (eventId) void this.prefillFromEvent(eventId);
  }

  /**
   * Equipment companies and service providers customers can invite:
   * - visible: admin approval publishes a listing and suspension hides it (customers can't read the account
   *   status itself, which only admins can read in Firebase);
   * - not a delivery provider (the Delivery service category): they don't quote on event items;
   * - linked to a real sign-in account (a Firebase uid), so someone can open the request and bid;
   * - with at least one product, service, venue or catering listing, so there is a catalog to quote from.
   *   If no catalog could be loaded at all, this last rule is skipped rather than hiding everyone.
   */
  private async loadSuppliers(): Promise<void> {
    const owners = <T extends { companyId?: string }>(list$: Observable<T[]>) =>
      list$.pipe(catchError(() => of(null as T[] | null)));
    const [list, deliveryId, listings] = await Promise.all([
      this.session.companies(),
      this.delivery.deliveryCategoryId().catch(() => null),
      firstValueFrom(
        forkJoin([
          owners(this.productsApi.listForCustomers()),
          owners(this.servicesApi.list()),
          owners(this.venuesApi.list()),
          owners(this.cateringApi.list()),
        ]),
      ).catch(() => [null, null, null, null]),
    ]);
    const loaded = listings.filter((rows) => rows !== null);
    const listed = new Set(loaded.flat().map((row) => String(row?.companyId ?? '')));
    this.companies.set(
      list.filter(
        (c) =>
          c.status === 'visible' &&
          !!c.name?.trim() &&
          !(deliveryId && c.categoryId === deliveryId) &&
          FIREBASE_UID.test(c.userId ?? '') &&
          (!loaded.length || listed.has(String(c.id))),
      ),
    );
  }

  /** Fills the form from one of the customer's own events (Event details → Request quotes for this event). */
  private async prefillFromEvent(eventId: string): Promise<void> {
    try {
      const uid = await this.session.uid();
      const event = uid ? await this.events.findForCustomer(eventId, uid) : null;
      if (!event) return;
      const f = this.form;
      f.title = (event.name ?? '').slice(0, 80);
      f.eventType = event.type ?? '';
      f.eventDate = isIsoDate(event.date) ? event.date : '';
      f.location = locationLabel(event.location).slice(0, 120);
      f.attendees = isWholeQuantity(event.attendees) ? event.attendees : null;
      f.budget = isAmount(event.budget) ? event.budget : null;
      const items = (event.requirements ?? []).flatMap((entry): RfqItem[] => {
        const row = entry as { label?: unknown; quantity?: unknown; fulfilled?: unknown };
        if (typeof row?.label !== 'string' || !row.label.trim() || row.fulfilled === true) return [];
        const quantity = isWholeQuantity(row.quantity) ? (row.quantity as number) : 1;
        return [{ label: row.label.trim().slice(0, 80), quantity, notes: '' }];
      });
      if (items.length) this.items.set(items);
      this.fromEvent.set(event.name || 'your event');
    } catch {
      // Prefill is a convenience: the customer can still fill the form in by hand.
    }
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
