import { UiEmptyState, UiIcon, UiSheet } from '../../../shared/ui';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { Company } from '../../../models/company';
import type { ProviderDeliveryAction } from '../../../models/delivery';
import { DeliveryPartners, partnershipWith } from '../../../services/delivery-partners';
import { DELIVERY_SHARE_RATE } from '../../../services/delivery-pricing';
import { DeliveryWorkflow } from '../../../services/delivery-workflow';
import { DeliveryJobCard } from '../delivery-job-card';
import { DeliveryPartnerCard } from '../delivery-partner-card';
import {
  type DeliveryData,
  type DeliveryRow,
  DeliveryWorkspace,
  type PartnerWork,
  delivered,
  doneAt,
  partnerEarnings,
  partnerStats,
  rowsOf,
} from '../delivery-workspace';

type State = 'loading' | 'error' | 'no-provider' | 'ready';

// Delivery provider · Dashboard. Integration 2026-12-09 (Ahmad, P1).
// Rework 2026-12-10: a navy summary banner with the four key figures; partner requests answered
// right here; the next jobs as job cards with their one-click step (or one calm all-caught-up
// card); then partners and recent deliveries. Writes use DeliveryPartners.respond and
// DeliveryWorkflow.handle, the same paths as the Requests and Deliveries pages.
@Component({
  selector: 'app-delivery-dashboard',
  imports: [DatePipe, DecimalPipe, RouterLink, DeliveryJobCard, DeliveryPartnerCard, UiIcon, UiEmptyState, UiSheet],
  templateUrl: './delivery-dashboard.html',
  styleUrls: ['../../company/dashboard.css', '../../company/dashboard-kit.css', '../delivery.css', './delivery-dashboard.css'],
})
export class DeliveryDashboard {
  private readonly workspace = inject(DeliveryWorkspace);
  private readonly workflow = inject(DeliveryWorkflow);
  private readonly partnersApi = inject(DeliveryPartners);
  private readonly router = inject(Router);

  protected readonly percent = Math.round(DELIVERY_SHARE_RATE * 100);
  protected readonly state = signal<State>('loading');
  protected readonly data = signal<DeliveryData | null>(null);
  protected readonly work = signal<PartnerWork[]>([]);
  protected readonly busyKey = signal('');
  protected readonly notice = signal<{ ok: boolean; message: string } | null>(null);
  /** Partner request waiting for the decline confirmation. */
  protected readonly declining = signal<Company | null>(null);

  protected readonly today = new Date();
  private readonly month = this.today.toISOString().slice(0, 7);
  protected readonly greeting = greetingFor(this.today.getHours());
  protected readonly doneAt = doneAt;

  private readonly rows = computed(() =>
    this.work()
      .flatMap((w) => rowsOf(w))
      .sort((a, b) => a.when.localeCompare(b.when)),
  );
  private readonly openRows = computed(() => this.rows().filter((row) => row.actions.length));
  protected readonly nextJobs = computed(() => this.openRows().slice(0, 4));
  protected readonly moreJobs = computed(() => Math.max(0, this.openRows().length - this.nextJobs().length));

  protected readonly requests = computed(() => this.data()?.requests ?? []);
  protected readonly shownRequests = computed(() => this.requests().slice(0, 3));

  /** Stage links to the Deliveries page, with counts (status filters are tabs with counts). */
  protected readonly stages = computed(() => {
    const count = (stage: DeliveryRow['stage']) => this.rows().filter((r) => r.stage === stage).length;
    return [
      { value: 'todo', label: 'To deliver', count: count('todo') },
      { value: 'out', label: 'On the way', count: count('out') },
      { value: 'done', label: 'Done', count: count('done') },
    ];
  });

  private readonly doneRows = computed(() => this.rows().filter((r) => delivered(r.delivery)));
  private readonly doneThisMonth = computed(() => this.doneRows().filter((r) => doneAt(r).startsWith(this.month)));
  private readonly earnings = computed(() =>
    this.work().reduce((sum, w) => sum + Math.round(partnerEarnings(w).share * 1000), 0) / 1000,
  );
  private readonly earningsThisMonth = computed(
    () => this.doneThisMonth().reduce((sum, r) => sum + Math.round((Number(r.delivery.fee) || 0) * 1000), 0) / 1000,
  );

  /** The four key figures (AGENTS.md: at most four), shown in the banner. */
  protected readonly figures = computed(() => [
    { label: 'Active deliveries', value: String(this.openRows().length), unit: '', note: 'New, accepted or on the way' },
    { label: 'Delivered this month', value: String(this.doneThisMonth().length), unit: '', note: `${this.doneRows().length} in total` },
    { label: 'Earned this month', value: formatJod(this.earningsThisMonth()), unit: 'JOD', note: `${formatJod(this.earnings())} JOD in total` },
    { label: 'Partner companies', value: String(this.data()?.partners.length ?? 0), unit: '', note: `You earn ${this.percent}% per delivery` },
  ]);

  protected readonly lead = computed(() => {
    const requests = this.requests().length;
    const open = this.openRows().length;
    const parts: string[] = [];
    if (requests) parts.push(`${requests} ${requests === 1 ? 'company wants' : 'companies want'} to partner with you`);
    if (open) parts.push(`${open} ${open === 1 ? 'delivery needs' : 'deliveries need'} your next step`);
    return parts.length ? parts.join(', and ') + '.' : 'Nothing is waiting for you right now.';
  });

  protected readonly partners = computed(() =>
    this.work()
      .map((w) => ({ company: w.company, ...partnerStats(w) }))
      .sort((a, b) => b.open - a.open || b.earned - a.earned),
  );
  protected readonly recent = computed(() =>
    [...this.doneRows()].sort((a, b) => doneAt(b).localeCompare(doneAt(a))).slice(0, 5),
  );

  constructor() {
    void this.load();
  }

  protected requestedOn(company: Company): string | undefined {
    return partnershipWith(company, this.data()?.provider.id ?? '')?.requestedAt;
  }

  protected async step(row: DeliveryRow, action: ProviderDeliveryAction): Promise<void> {
    if (action === 'reject') {
      // Rejecting needs a confirmation: the Deliveries page opens it for this delivery.
      void this.router.navigate(['/delivery/deliveries'], { queryParams: { stage: row.stage, reject: row.key } });
      return;
    }
    await this.save(row.key, `${row.reference} updated.`, () => this.workflow.handle(row.kind, row.id, action));
  }

  protected async respond(company: Company, accept: boolean): Promise<void> {
    this.declining.set(null);
    await this.save(
      'partner-' + company.id,
      accept ? `${company.name} is now your partner.` : `You declined ${company.name}'s request.`,
      () => this.partnersApi.respond(company.id, accept),
    );
  }

  private async save(key: string, success: string, write: () => Promise<unknown>): Promise<void> {
    if (this.busyKey()) return;
    this.busyKey.set(key);
    this.notice.set(null);
    try {
      await write();
      this.notice.set({ ok: true, message: success });
    } catch (error) {
      this.notice.set({ ok: false, message: error instanceof Error ? error.message : 'Nothing was changed. Refresh and try again.' });
    } finally {
      await this.load(false);
      this.busyKey.set('');
    }
  }

  protected async load(showLoading = true): Promise<void> {
    if (showLoading) this.state.set('loading');
    try {
      const data = await this.workspace.load();
      if (!data) {
        this.state.set('no-provider');
        return;
      }
      this.data.set(data);
      this.work.set(await this.workspace.work(data));
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }
}

function greetingFor(hour: number): string {
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

function formatJod(value: number): string {
  return value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 3 });
}
