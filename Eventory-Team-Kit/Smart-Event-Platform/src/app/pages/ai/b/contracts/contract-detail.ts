import { UiIcon, UiPageHeader } from '../../../../shared/ui';
// Brief 24 · one digital contract, for the company (/company/contracts/:id) or the customer
// (/contracts/:id). Lifecycle: draft → sent (company signed) → signed (customer signed) →
// active (condition before delivery recorded) → closed (condition after return, deposit settled).
// Signatures are typed names with a timestamp: a demo, not a legally binding e-signature. Agent B.
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdvancedDataNote, AdvancedSession } from '../advanced/advanced-session';
import { AdvancedStore } from '../advanced/advanced-store';
import {
  CONDITION_LABELS, CONTRACT_STATUS_LABELS, DEPOSIT_STATUS_LABELS, isAmount, isIsoDate, jod, roundJod,
  type ConditionRating, type Contract,
} from '../advanced/advanced-models';
import { ConditionCheck, type ConditionResult } from '../condition/condition-check';
import { QuoteInsight } from '../quotes/quote-insight';

@Component({
  selector: 'app-contract-detail',
  imports: [FormsModule, RouterLink, AdvancedDataNote, QuoteInsight, ConditionCheck, UiPageHeader, UiIcon],
  templateUrl: './contract-detail.html',
  styleUrl: '../advanced/advanced.css',
})
export class ContractDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(AdvancedStore);
  private readonly session = inject(AdvancedSession);
  protected readonly role: 'customer' | 'company' = this.route.snapshot.data['role'] ?? 'customer';
  protected readonly listLink = this.role === 'company' ? '/company/contracts' : '/contracts';

  protected readonly contract = signal<Contract | null>(null);
  protected readonly companyName = signal('');
  protected readonly state = signal<'loading' | 'ready' | 'missing' | 'error'>('loading');
  protected readonly busy = signal('');
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly statusLabel = CONTRACT_STATUS_LABELS;
  protected readonly depositLabel = DEPOSIT_STATUS_LABELS;
  protected readonly conditionLabels = CONDITION_LABELS;
  protected readonly ratings = Object.keys(CONDITION_LABELS) as ConditionRating[];
  protected readonly jod = jod;

  /** Editable copy of the draft terms (company, draft only). */
  protected terms = { startDate: '', endDate: '', deposit: 0 as number | null, cancellationPolicy: '', paymentTerms: '', conditions: '' };
  protected signName = '';
  protected agree = false;
  protected report = { rating: 'good' as ConditionRating, notes: '' };
  protected deductions: { reason: string; amount: number | null }[] = [];

  protected readonly analysisDoc = computed(() => {
    const c = this.contract();
    if (!c) return [];
    return [{
      name: c.title,
      text: [
        `Rental contract between ${this.companyName() || 'the supplier'} and the customer.`,
        `Period: ${c.startDate} to ${c.endDate}.`,
        ...c.lines.map((l) => `${l.label}: ${l.quantity} × ${l.unitPrice} JOD`),
        `Total: ${c.total} JOD. Security deposit: ${c.deposit.amount} JOD.`,
        `Cancellation policy: ${c.cancellationPolicy}`,
        `Payment terms: ${c.paymentTerms}`,
        `Rental conditions: ${c.conditions}`,
      ].join('\n'),
    }];
  });
  protected readonly deductionTotal = () => roundJod(this.deductions.reduce((s, d) => s + (Number(d.amount) || 0), 0));

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const id = this.route.snapshot.paramMap.get('id') ?? '';
      const [c, uid, companyId, names] = await Promise.all([
        firstValueFrom(this.store.get<Contract>('contracts', id)),
        this.session.uid(),
        this.session.companyId(),
        this.session.companyNames(),
      ]);
      const mine = c && (this.role === 'company' ? c.companyId === companyId : c.customerId === uid);
      if (!c || !mine) {
        this.state.set('missing');
        return;
      }
      this.companyName.set(names.get(c.companyId) ?? `Company ${c.companyId}`);
      this.set(c);
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }

  private set(c: Contract): void {
    this.contract.set(c);
    this.terms = {
      startDate: c.startDate,
      endDate: c.endDate,
      deposit: c.deposit.amount,
      cancellationPolicy: c.cancellationPolicy,
      paymentTerms: c.paymentTerms,
      conditions: c.conditions,
    };
  }

  /** Re-reads the contract, checks the expected status, applies the change and saves it. */
  private async mutate(label: string, expected: Contract['status'][], change: (c: Contract) => string | null, done: string): Promise<boolean> {
    const current = this.contract();
    if (!current) return false;
    this.busy.set(label);
    this.error.set('');
    this.notice.set('');
    try {
      const fresh = await firstValueFrom(this.store.get<Contract>('contracts', current.id));
      if (!fresh) throw new Error('This contract no longer exists.');
      if (!expected.includes(fresh.status)) {
        this.set(fresh);
        this.error.set(`The contract changed meanwhile (now: ${CONTRACT_STATUS_LABELS[fresh.status]}). Review it and try again.`);
        return false;
      }
      const copy = structuredClone(fresh);
      const problem = change(copy);
      if (problem) {
        this.error.set(problem);
        return false;
      }
      this.set(await firstValueFrom(this.store.update<Contract>('contracts', copy.id, copy)));
      this.notice.set(done);
      return true;
    } catch (e) {
      this.error.set((e as Error).message || 'The change was not saved. Try again.');
      return false;
    } finally {
      this.busy.set('');
    }
  }

  private validTerms(): string {
    const t = this.terms;
    if (!isIsoDate(t.startDate) || !isIsoDate(t.endDate)) return 'Enter valid start and end dates.';
    if (t.endDate < t.startDate) return "The end date can't be before the start date.";
    if (!isAmount(t.deposit)) return 'Enter a deposit of 0 JOD or more.';
    if (t.deposit! > this.contract()!.total) return "The deposit can't be more than the contract total.";
    if (!t.cancellationPolicy.trim() || !t.paymentTerms.trim() || !t.conditions.trim()) return 'Fill in the cancellation policy, payment terms and rental conditions.';
    if ([t.cancellationPolicy, t.paymentTerms, t.conditions].some((s) => s.length > 2000)) return 'Keep each section under 2000 characters.';
    return '';
  }

  private validSignature(): string {
    if (this.signName.trim().length < 3) return 'Type your full name to sign.';
    if (this.signName.length > 80) return 'The name is too long.';
    if (!this.agree) return 'Tick the box to confirm you agree to the contract.';
    return '';
  }

  protected async saveDraft(): Promise<void> {
    const problem = this.validTerms();
    if (problem) return void this.error.set(problem);
    await this.mutate('save', ['draft'], (c) => this.applyTerms(c), 'Draft saved.');
  }

  private applyTerms(c: Contract): null {
    const t = this.terms;
    Object.assign(c, {
      startDate: t.startDate,
      endDate: t.endDate,
      cancellationPolicy: t.cancellationPolicy.trim(),
      paymentTerms: t.paymentTerms.trim(),
      conditions: t.conditions.trim(),
    });
    c.deposit.amount = roundJod(t.deposit!);
    return null;
  }

  protected async signAndSend(): Promise<void> {
    const problem = this.validTerms() || this.validSignature();
    if (problem) return void this.error.set(problem);
    const ok = await this.mutate('send', ['draft'], (c) => {
      this.applyTerms(c);
      c.signatures.company = { name: this.signName.trim(), at: new Date().toISOString() };
      c.status = 'sent';
      return null;
    }, 'Signed and sent to the customer.');
    if (ok) this.resetSignature();
  }

  protected async customerSign(): Promise<void> {
    const problem = this.validSignature();
    if (problem) return void this.error.set(problem);
    const ok = await this.mutate('sign', ['sent'], (c) => {
      c.signatures.customer = { name: this.signName.trim(), at: new Date().toISOString() };
      c.status = 'signed';
      return null;
    }, 'You signed the contract. Pay the deposit to confirm the rental.');
    if (ok) this.resetSignature();
  }

  /** Mock payment only: no card details are asked for or stored. */
  protected async payDeposit(): Promise<void> {
    await this.mutate('pay', ['signed', 'active'], (c) => {
      if (c.deposit.status !== 'pending') return 'The deposit is already paid.';
      c.deposit.status = 'held';
      return null;
    }, 'Deposit paid (simulated). The supplier holds it until the equipment is returned.');
  }

  protected async recordDelivery(): Promise<void> {
    if (this.report.notes.length > 1000) return void this.error.set('Keep the notes under 1000 characters.');
    const ok = await this.mutate('deliver', ['signed'], (c) => {
      if (c.deposit.amount > 0 && c.deposit.status !== 'held') return 'The customer has not paid the deposit yet.';
      c.conditionReports.before = { rating: this.report.rating, notes: this.report.notes.trim(), at: new Date().toISOString() };
      c.status = 'active';
      return null;
    }, 'Condition at delivery recorded. The rental is active.');
    if (ok) this.report = { rating: 'good', notes: '' };
  }

  protected addDeduction(): void {
    this.deductions = [...this.deductions, { reason: '', amount: null }];
  }

  protected removeDeduction(i: number): void {
    this.deductions = this.deductions.filter((_, j) => j !== i);
  }

  protected async recordReturn(): Promise<void> {
    const c = this.contract();
    if (!c) return;
    if (this.report.notes.length > 1000) return void this.error.set('Keep the notes under 1000 characters.');
    for (const [i, d] of this.deductions.entries()) {
      if (!d.reason.trim()) return void this.error.set(`Deduction ${i + 1}: give a reason.`);
      if (!isAmount(d.amount) || d.amount === 0) return void this.error.set(`Deduction ${i + 1}: enter an amount above 0 JOD.`);
    }
    const deducted = this.deductionTotal();
    const held = c.deposit.status === 'held' ? c.deposit.amount : 0;
    if (deducted > held) return void this.error.set(`Deductions (${jod(deducted)}) can't exceed the deposit held (${jod(held)}).`);
    if (deducted > 0 && !this.report.notes.trim()) return void this.error.set('Describe the damage in the return notes to justify the deductions.');
    const ok = await this.mutate('return', ['active'], (fresh) => {
      fresh.conditionReports.after = { rating: this.report.rating, notes: this.report.notes.trim(), at: new Date().toISOString() };
      fresh.deposit.deductions = this.deductions.map((d) => ({ reason: d.reason.trim(), amount: roundJod(d.amount!) }));
      if (fresh.deposit.status === 'held') {
        fresh.deposit.status = deducted === 0 ? 'refunded' : deducted >= fresh.deposit.amount ? 'forfeited' : 'partiallyRefunded';
      }
      fresh.status = 'closed';
      return null;
    }, deducted ? `Return recorded. ${jod(roundJod(held - deducted))} of the deposit is refunded.` : 'Return recorded. The full deposit is refunded.');
    if (ok) this.deductions = [];
  }

  protected async cancel(): Promise<void> {
    if (!confirm('Cancel this contract? This cannot be undone.')) return;
    await this.mutate('cancel', ['draft', 'sent', 'signed'], (c) => {
      if (c.deposit.status === 'held') c.deposit.status = 'refunded';
      c.status = 'cancelled';
      return null;
    }, 'The contract was cancelled. Any deposit paid is refunded under the cancellation policy.');
  }

  protected useAiCondition(result: ConditionResult): void {
    this.report = { rating: result.rating, notes: [result.summary, ...result.findings.map((f) => `• ${f}`)].join('\n').slice(0, 1000) };
  }

  protected print(): void {
    window.print();
  }

  private resetSignature(): void {
    this.signName = '';
    this.agree = false;
  }
}
