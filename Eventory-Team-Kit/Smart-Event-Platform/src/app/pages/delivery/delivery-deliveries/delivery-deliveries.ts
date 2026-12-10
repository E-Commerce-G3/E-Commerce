import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import type { ProviderDeliveryAction } from '../../../models/delivery';
import { DeliveryWorkflow } from '../../../services/delivery-workflow';
import { pagedList, UiEmptyState, UiIcon, UiPageHeader, UiPager, UiSheet } from '../../../shared/ui';
import { DeliveryJobCard } from '../delivery-job-card';
import { type DeliveryRow, DeliveryWorkspace, type PartnerWork, rowsOf, type Stage } from '../delivery-workspace';

type State = 'loading' | 'error' | 'no-provider' | 'ready';

const STAGES = [
  { value: 'todo', label: 'To deliver', empty: 'No deliveries are waiting for you to accept or ship.' },
  { value: 'out', label: 'On the way', empty: 'Nothing is on the way right now.' },
  { value: 'done', label: 'Done', empty: 'Finished deliveries show up here.' },
  { value: '', label: 'All', empty: 'Deliveries appear once a partner company assigns an order or rental to you.' },
] as const;

// Delivery provider · Deliveries: orders and rentals assigned to this provider. The provider accepts or
// rejects each delivery, then marks it shipped and delivered (DeliveryWorkflow, integrate branch).
// Rework 2026-12-10: job cards instead of the seven-column table; stage tabs with counts; the stage and
// a delivery to reject can come from the link (?stage=todo&reject=order-12, used by the dashboard).
@Component({
  selector: 'app-delivery-deliveries',
  imports: [DeliveryJobCard, UiPageHeader, UiIcon, UiEmptyState, UiPager, UiSheet],
  templateUrl: './delivery-deliveries.html',
  styleUrls: ['../../company/dashboard.css', '../../company/dashboard-kit.css', '../delivery.css'],
})
export class DeliveryDeliveries {
  private readonly workspace = inject(DeliveryWorkspace);
  private readonly workflow = inject(DeliveryWorkflow);
  private readonly router = inject(Router);

  protected readonly state = signal<State>('loading');
  protected readonly work = signal<PartnerWork[]>([]);
  protected readonly stage = signal<Stage | ''>('todo');
  protected readonly stages = STAGES;

  private readonly allRows = computed(() =>
    this.work()
      .flatMap((w) => rowsOf(w))
      .sort((a, b) => a.when.localeCompare(b.when)),
  );
  /** Rows per stage tab; '' counts every row. */
  protected readonly counts = computed(() => {
    const counts: Record<string, number> = { '': this.allRows().length, todo: 0, out: 0, done: 0 };
    for (const row of this.allRows()) counts[row.stage]++;
    return counts;
  });
  protected readonly rows = computed(() => {
    const stage = this.stage();
    const rows = this.allRows().filter((row) => !stage || row.stage === stage);
    // Finished work reads newest first; open work oldest first.
    return stage === 'done' ? [...rows].reverse() : rows;
  });
  protected readonly emptyText = computed(() => STAGES.find((s) => s.value === this.stage())?.empty ?? '');
  protected readonly pagedRows = pagedList(this.rows, 8);
  protected readonly busyKey = signal('');
  protected readonly notice = signal<{ ok: boolean; message: string } | null>(null);
  /** Delivery waiting for the reject confirmation sheet. */
  protected readonly rejecting = signal<DeliveryRow | null>(null);
  /** A delivery to reject named in the link; opened once the rows are loaded. */
  private pendingReject = '';

  constructor() {
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((params) => {
        const stage = params.get('stage');
        if (stage === 'todo' || stage === 'out' || stage === 'done' || stage === '') this.stage.set(stage);
        this.pendingReject = params.get('reject') ?? '';
      });
    void this.load();
  }

  protected selectStage(stage: Stage | ''): void {
    this.stage.set(stage);
    void this.router.navigate([], { queryParams: { stage }, replaceUrl: true });
  }

  protected run(row: DeliveryRow, action: ProviderDeliveryAction): void {
    if (action === 'reject') {
      this.rejecting.set(row);
      return;
    }
    void this.handle(row, action);
  }

  protected confirmReject(): void {
    const row = this.rejecting();
    this.rejecting.set(null);
    if (row) void this.handle(row, 'reject');
  }

  private async handle(row: DeliveryRow, action: ProviderDeliveryAction): Promise<void> {
    if (this.busyKey()) return;
    this.busyKey.set(row.key);
    this.notice.set(null);
    try {
      await this.workflow.handle(row.kind, row.id, action);
      this.notice.set({ ok: true, message: action === 'reject' ? `${row.reference} rejected. The company can assign another provider.` : `${row.reference} updated.` });
    } catch (error) {
      this.notice.set({ ok: false, message: error instanceof Error ? error.message : 'Check the saved delivery and try again.' });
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
      this.work.set(await this.workspace.work(data));
      this.state.set('ready');
      if (this.pendingReject) {
        const row = this.allRows().find((r) => r.key === this.pendingReject && r.actions.some((a) => a.action === 'reject'));
        this.pendingReject = '';
        if (row) this.rejecting.set(row);
      }
    } catch {
      this.state.set('error');
    }
  }
}
