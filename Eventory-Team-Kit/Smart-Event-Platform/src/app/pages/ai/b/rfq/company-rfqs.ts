import { UiPageHeader } from '../../../../shared/ui';
// Brief 22 · RFQ & Vendor Bidding, supplier side: see open requests, send or revise an offer
// (with AI pricing from the company's own catalog), answer the customer's negotiation. Agent B.
import { Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiApiB, type QuoteDocument } from '../../../../services/ai-api.b';
import { QuoteInsight } from '../quotes/quote-insight';
import { AdvancedDataNote, AdvancedSession } from '../advanced/advanced-session';
import { AdvancedStore } from '../advanced/advanced-store';
import {
  bidTotal, isAmount, isIsoDate, jod, newId, roundJod, todayIso, type Bid, type BidLine, type Rfq,
} from '../advanced/advanced-models';

interface BidForm {
  lines: (BidLine & { note?: string })[];
  deliveryFee: number | null;
  deposit: number | null;
  validUntil: string;
  terms: string;
  message: string;
}

@Component({
  selector: 'app-company-rfqs',
  imports: [FormsModule, RouterLink, AdvancedDataNote, QuoteInsight, UiPageHeader],
  templateUrl: './company-rfqs.html',
  styleUrl: '../advanced/advanced.css',
})
export class CompanyRfqsPage {
  private readonly store = inject(AdvancedStore);
  private readonly session = inject(AdvancedSession);
  private readonly ai = inject(AiApiB);

  protected readonly companyId = signal<string | null>(null);
  protected readonly rfqs = signal<Rfq[]>([]);
  protected readonly state = signal<'loading' | 'ready' | 'noCompany' | 'error'>('loading');
  protected readonly selectedId = signal<string | null>(null);
  protected readonly busy = signal('');
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly today = todayIso();
  protected readonly jod = jod;
  protected form: BidForm = emptyForm();
  /** Shown inside another page (Manage Orders, page 48): no page header of its own. */
  readonly embedded = input(false);
  /** Service providers (/provider/rfqs) bid too, but rental contracts live under /company only. */
  protected readonly isProvider = inject(ActivatedRoute).snapshot.data['area'] === 'provider';
  /** #18 on the draft offer: a snapshot taken when "Check my offer with AI" is pressed. */
  protected readonly draftDoc = signal<QuoteDocument[]>([]);
  private readonly draftInsight = viewChild<QuoteInsight>('draftInsight');

  protected readonly selected = computed(() => this.rfqs().find((r) => r.id === this.selectedId()) ?? null);
  protected readonly myBid = computed(() => this.selected()?.bids.find((b) => b.companyId === this.companyId()) ?? null);
  protected readonly visible = computed(() => {
    const me = this.companyId();
    return this.rfqs()
      .filter((r) => r.bids.some((b) => b.companyId === me) || (r.status === 'open' && (!r.invitedCompanyIds.length || r.invitedCompanyIds.includes(me ?? ''))))
      .sort((a, b) => a.deadline.localeCompare(b.deadline));
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    try {
      const id = await this.session.companyId();
      this.companyId.set(id);
      if (!id) {
        this.state.set('noCompany');
        return;
      }
      this.rfqs.set(await firstValueFrom(this.store.list<Rfq>('rfqs')));
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }

  protected myStatus(r: Rfq): string {
    const bid = r.bids.find((b) => b.companyId === this.companyId());
    if (!bid) return r.deadline < this.today ? 'Closed for offers' : 'No offer yet';
    return bid.status === 'countered' ? 'Customer replied' : bid.status;
  }

  protected open(r: Rfq): void {
    this.selectedId.set(r.id);
    this.draftDoc.set([]);
    this.error.set('');
    this.notice.set('');
    const bid = r.bids.find((b) => b.companyId === this.companyId());
    this.form = bid
      ? {
          lines: bid.lines.map((l) => ({ ...l })),
          deliveryFee: bid.deliveryFee,
          deposit: bid.deposit,
          validUntil: bid.validUntil,
          terms: bid.terms,
          message: '',
        }
      : { ...emptyForm(), lines: r.items.map((i) => ({ label: i.label, quantity: i.quantity, unitPrice: 0 })), validUntil: r.deadline };
  }

  /** Brief 18 on the company side: the AI reads the offer as the customer will see it. */
  protected checkDraft(): void {
    const r = this.selected();
    if (!r) return;
    const f = this.form;
    const lines = f.lines.map((l) => `${l.quantity} x ${l.label} @ ${Number(l.unitPrice) || 0} JOD = ${jod(l.quantity * (Number(l.unitPrice) || 0))}`);
    const text = [
      `Offer for "${r.title}"`,
      ...lines,
      `Delivery: ${Number(f.deliveryFee) || 0} JOD`,
      `Security deposit: ${Number(f.deposit) || 0} JOD`,
      `Total: ${jod(this.total())}`,
      f.validUntil ? `Valid until ${f.validUntil}` : '',
      f.terms.trim() ? `Terms: ${f.terms.trim()}` : 'No terms written yet.',
    ].filter(Boolean).join('\n');
    this.draftDoc.set([{ name: 'Your draft offer', text }]);
    setTimeout(() => void this.draftInsight()?.run());
  }

  protected total(): number {
    const fee = isAmount(this.form.deliveryFee) ? this.form.deliveryFee : 0;
    return bidTotal(this.form.lines.map((l) => ({ ...l, unitPrice: Number(l.unitPrice) || 0 })), fee);
  }

  protected async suggest(): Promise<void> {
    const r = this.selected();
    const companyId = this.companyId();
    if (!r || !companyId) return;
    this.busy.set('ai');
    this.error.set('');
    try {
      const s = await firstValueFrom(
        this.ai.rfqSuggestBid({ companyId, days: 1, budget: r.budget, items: r.items.map((i) => ({ label: i.label, quantity: i.quantity })) }),
      );
      this.form.lines = s.lines.map((l) => ({ label: l.label, quantity: l.quantity, unitPrice: l.unitPrice, note: l.note }));
      if (!this.form.terms.trim()) this.form.terms = s.terms;
      this.notice.set('AI filled in prices from your catalog. Check every line before sending.');
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.busy.set('');
    }
  }

  private validate(r: Rfq): string {
    const f = this.form;
    if (r.status !== 'open') return 'This request is no longer open.';
    if (r.deadline < this.today) return 'The deadline for offers has passed.';
    for (const [i, l] of f.lines.entries()) {
      if (!isAmount(Number(l.unitPrice)) || l.unitPrice === null || (l.unitPrice as unknown) === '') return `Line ${i + 1}: enter a unit price of 0 JOD or more.`;
    }
    if (!isAmount(f.deliveryFee)) return 'Enter a delivery fee of 0 JOD or more.';
    if (!isAmount(f.deposit)) return 'Enter a deposit of 0 JOD or more.';
    if (f.deposit! > this.total()) return "The deposit can't be more than the total.";
    if (!isIsoDate(f.validUntil)) return 'Enter a valid "valid until" date.';
    if (f.validUntil < this.today) return 'The offer must be valid until today or later.';
    if (f.validUntil > r.eventDate) return 'The offer should not be valid after the event date.';
    if (f.terms.length > 1000) return 'Keep the terms under 1000 characters.';
    if (this.total() <= 0) return 'The offer total must be more than 0 JOD.';
    return '';
  }

  protected async submit(): Promise<void> {
    const r = this.selected();
    const me = this.companyId();
    if (!r || !me) return;
    const problem = this.validate(r);
    if (problem) {
      this.error.set(problem);
      return;
    }
    await this.save('submit', (fresh) => {
      const problemNow = this.validate(fresh);
      if (problemNow) return problemNow;
      const at = new Date().toISOString();
      const lines = this.form.lines.map((l) => ({ label: l.label, quantity: l.quantity, unitPrice: roundJod(Number(l.unitPrice)) }));
      const fields = {
        lines,
        deliveryFee: roundJod(this.form.deliveryFee!),
        deposit: roundJod(this.form.deposit!),
        total: bidTotal(lines, this.form.deliveryFee!),
        terms: this.form.terms.trim(),
        validUntil: this.form.validUntil,
        status: 'submitted' as const,
        updatedAt: at,
      };
      const existing = fresh.bids.find((b) => b.companyId === me);
      if (existing) {
        if (existing.status === 'accepted' || existing.status === 'rejected') return 'This offer is already decided.';
        Object.assign(existing, fields);
        if (this.form.message.trim()) existing.messages.push({ from: 'company', text: this.form.message.trim(), at });
      } else {
        const bid: Bid = { id: newId(), companyId: me, messages: [], createdAt: at, ...fields };
        if (this.form.message.trim()) bid.messages.push({ from: 'company', text: this.form.message.trim(), at });
        fresh.bids.push(bid);
      }
      return null;
    }, 'Your offer was sent to the customer.');
    this.form.message = '';
  }

  protected async withdraw(): Promise<void> {
    if (!confirm('Withdraw your offer? The customer will no longer be able to accept it.')) return;
    const me = this.companyId();
    await this.save('withdraw', (fresh) => {
      const bid = fresh.bids.find((b) => b.companyId === me);
      if (!bid || fresh.status !== 'open') return 'There is no open offer to withdraw.';
      bid.status = 'withdrawn';
      bid.updatedAt = new Date().toISOString();
      return null;
    }, 'Your offer was withdrawn.');
  }

  private async save(label: string, change: (rfq: Rfq) => string | null, done: string): Promise<void> {
    const r = this.selected();
    if (!r) return;
    this.busy.set(label);
    this.error.set('');
    this.notice.set('');
    try {
      const fresh = await firstValueFrom(this.store.get<Rfq>('rfqs', r.id));
      if (!fresh) throw new Error('This request no longer exists.');
      const copy = structuredClone(fresh);
      const problem = change(copy);
      if (problem) {
        this.error.set(problem);
        this.rfqs.update((list) => list.map((x) => (x.id === fresh.id ? fresh : x)));
        return;
      }
      const saved = await firstValueFrom(this.store.update<Rfq>('rfqs', copy.id, copy));
      this.rfqs.update((list) => list.map((x) => (x.id === saved.id ? saved : x)));
      this.notice.set(done);
    } catch (e) {
      this.error.set((e as Error).message || 'The offer was not saved. Try again.');
    } finally {
      this.busy.set('');
    }
  }
}

function emptyForm(): BidForm {
  return { lines: [], deliveryFee: 0, deposit: 0, validUntil: '', terms: '', message: '' };
}
