import { UiPageHeader } from '../../../../shared/ui';
// Brief 22 · one RFQ for the customer: compare the suppliers' bids, negotiate, accept one.
// Accepting creates the draft digital contract (brief 24). Agent B.
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdvancedDataNote, AdvancedSession } from '../advanced/advanced-session';
import { AdvancedStore } from '../advanced/advanced-store';
import { jod, todayIso, type Bid, type Contract, type Rfq } from '../advanced/advanced-models';
import { contractFromBid } from '../advanced/contract-drafts';
import { QuoteInsight } from '../quotes/quote-insight';

@Component({
  selector: 'app-rfq-detail',
  imports: [FormsModule, RouterLink, AdvancedDataNote, QuoteInsight, UiPageHeader],
  templateUrl: './rfq-detail.html',
  styleUrl: '../advanced/advanced.css',
})
export class RfqDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(AdvancedStore);
  private readonly session = inject(AdvancedSession);

  protected readonly rfq = signal<Rfq | null>(null);
  protected readonly names = signal(new Map<string, string>());
  protected readonly state = signal<'loading' | 'ready' | 'missing' | 'error'>('loading');
  protected readonly busy = signal('');
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly drafts: Record<string, string> = {};
  protected readonly today = todayIso();
  protected readonly jod = jod;

  /** Bids still in play, cheapest first. */
  protected readonly bids = computed(() =>
    [...(this.rfq()?.bids ?? [])].filter((b) => b.status !== 'withdrawn').sort((a, b) => a.total - b.total),
  );
  protected readonly winner = computed(() => {
    const rfq = this.rfq();
    return rfq?.bids.find((b) => b.id === rfq.awardedBidId) ?? null;
  });
  protected readonly cheapestId =computed(() => this.bids().find((b) => b.status !== 'rejected')?.id ?? null);
  /** Item × supplier unit-price matrix for the comparison table. */
  protected readonly matrix = computed(() => {
    const rfq = this.rfq();
    if (!rfq) return [];
    return rfq.items.map((item) => ({
      item,
      prices: this.bids().map((b) => b.lines.find((l) => l.label === item.label)?.unitPrice ?? null),
    }));
  });
  /** Text the AI analyzer compares (brief 18 reuses the bids). */
  protected readonly offersForAi = computed(() =>
    this.bids().map((b) => ({
      name: this.company(b.companyId),
      text: [
        ...b.lines.map((l) => `${l.label}: ${l.quantity} × ${l.unitPrice} JOD`),
        `Delivery fee: ${b.deliveryFee} JOD`,
        `Security deposit: ${b.deposit} JOD`,
        `Total: ${b.total} JOD`,
        `Valid until: ${b.validUntil}`,
        `Terms: ${b.terms || 'none given'}`,
      ].join('\n'),
    })),
  );

  constructor() {
    void this.load();
  }

  protected company(id: string): string {
    return this.names().get(id) ?? `Company ${id}`;
  }

  private async load(): Promise<void> {
    try {
      const id = this.route.snapshot.paramMap.get('id') ?? '';
      const [rfq, uid, names] = await Promise.all([
        firstValueFrom(this.store.get<Rfq>('rfqs', id)),
        this.session.uid(),
        this.session.companyNames(),
      ]);
      this.names.set(names);
      if (!rfq || rfq.customerId !== uid) {
        this.state.set('missing');
        return;
      }
      this.rfq.set(rfq);
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }

  /** Re-reads the RFQ, applies the change and saves it (MockAPI has no transactions). */
  private async mutate(label: string, change: (rfq: Rfq) => string | null): Promise<Rfq | null> {
    const current = this.rfq();
    if (!current) return null;
    this.busy.set(label);
    this.error.set('');
    this.notice.set('');
    try {
      const fresh = await firstValueFrom(this.store.get<Rfq>('rfqs', current.id));
      if (!fresh) throw new Error('This request no longer exists.');
      const copy: Rfq = structuredClone(fresh);
      const problem = change(copy);
      if (problem) {
        this.error.set(problem);
        this.rfq.set(fresh);
        return null;
      }
      const saved = await firstValueFrom(this.store.update<Rfq>('rfqs', copy.id, copy));
      this.rfq.set(saved);
      return saved;
    } catch (e) {
      this.error.set((e as Error).message || 'The change was not saved. Try again.');
      return null;
    } finally {
      this.busy.set('');
    }
  }

  protected async sendMessage(bid: Bid): Promise<void> {
    const textValue = (this.drafts[bid.id] ?? '').trim();
    if (!textValue) {
      this.error.set('Write a message to the supplier first.');
      return;
    }
    if (textValue.length > 600) {
      this.error.set('Keep the message under 600 characters.');
      return;
    }
    const saved = await this.mutate('msg' + bid.id, (rfq) => {
      if (rfq.status !== 'open') return 'This request is no longer open.';
      const target = rfq.bids.find((b) => b.id === bid.id);
      if (!target || target.status === 'withdrawn' || target.status === 'rejected') return 'This offer is no longer active.';
      const at = new Date().toISOString();
      target.messages.push({ from: 'customer', text: textValue, at });
      target.status = 'countered';
      target.updatedAt = at;
      return null;
    });
    if (saved) {
      this.drafts[bid.id] = '';
      this.notice.set(`Message sent to ${this.company(bid.companyId)}. They can revise their offer.`);
    }
  }

  protected async accept(bid: Bid): Promise<void> {
    if (bid.validUntil < this.today) {
      this.error.set('This offer has expired. Ask the supplier to renew it first.');
      return;
    }
    if (!confirm(`Accept ${this.company(bid.companyId)}'s offer for ${jod(bid.total)}? The other offers will be declined.`)) return;
    const saved = await this.mutate('accept' + bid.id, (rfq) => {
      if (rfq.status !== 'open') return 'This request is no longer open.';
      const target = rfq.bids.find((b) => b.id === bid.id);
      if (!target || target.status === 'withdrawn' || target.status === 'rejected') return 'This offer is no longer active.';
      if (target.updatedAt !== bid.updatedAt) return 'The supplier just changed this offer. Review it and accept again.';
      const at = new Date().toISOString();
      for (const b of rfq.bids) {
        if (b.id === target.id) b.status = 'accepted';
        else if (b.status !== 'withdrawn') b.status = 'rejected';
        b.updatedAt = at;
      }
      rfq.status = 'awarded';
      rfq.awardedBidId = target.id;
      return null;
    });
    if (!saved) return;
    // The contract is a separate record: create it, then link it back to the RFQ.
    try {
      const winner = saved.bids.find((b) => b.id === saved.awardedBidId)!;
      const contract = await firstValueFrom(this.store.create<Contract>('contracts', contractFromBid(saved, winner)));
      await firstValueFrom(this.store.update<Rfq>('rfqs', saved.id, { contractId: contract.id }));
      await this.router.navigate(['/contracts', contract.id]);
    } catch {
      this.error.set('The offer was accepted, but the contract was not created. Use "Create the contract" to try again.');
    }
  }

  protected async createMissingContract(): Promise<void> {
    const rfq = this.rfq();
    const winner = rfq?.bids.find((b) => b.id === rfq.awardedBidId);
    if (!rfq || !winner || rfq.contractId) return;
    this.busy.set('contract');
    try {
      const contract = await firstValueFrom(this.store.create<Contract>('contracts', contractFromBid(rfq, winner)));
      await firstValueFrom(this.store.update<Rfq>('rfqs', rfq.id, { contractId: contract.id }));
      await this.router.navigate(['/contracts', contract.id]);
    } catch {
      this.error.set('The contract was not created. Try again.');
    } finally {
      this.busy.set('');
    }
  }

  protected async cancelRfq(): Promise<void> {
    if (!confirm('Cancel this request? Suppliers will no longer be able to send offers.')) return;
    await this.mutate('cancel', (rfq) => {
      if (rfq.status !== 'open') return 'Only open requests can be cancelled.';
      rfq.status = 'cancelled';
      return null;
    });
  }

  protected statusBadge(status: string): string {
    return (
      'badge ' +
      (status === 'accepted' ? 'badge-success' : status === 'countered' ? 'badge-warn' : status === 'rejected' || status === 'withdrawn' ? 'badge-muted' : 'badge-info')
    );
  }
}
