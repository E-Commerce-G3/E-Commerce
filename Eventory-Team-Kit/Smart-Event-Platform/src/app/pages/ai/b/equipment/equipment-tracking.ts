import { UiPageHeader } from '../../../../shared/ui';
// Brief 23 · Smart Inventory & Equipment Tracking (company, /company/equipment). Agent B.
// Stock and availability come from Ahmad's InventoryApi and Ghaith's rentals (read-only).
// This page adds what exists nowhere else: individual units with an asset tag (QR code),
// location, condition and status, plus handover/return/maintenance history per unit.
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, of } from 'rxjs';
import type { Product } from '../../../../models/product';
import type { Rental } from '../../../../models/rental';
import { InventoryApi } from '../../../../services/inventory-api';
import type { InventoryBalance } from '../../../../services/inventory-stock';
import { ProductsApi } from '../../../../services/products-api';
import { RentalsApi } from '../../../../services/rentals-api';
import { AdvancedDataNote, AdvancedSession } from '../advanced/advanced-session';
import { AdvancedStore } from '../advanced/advanced-store';
import {
  CONDITION_LABELS, UNIT_STATUS_LABELS, isWholeQuantity, todayIso,
  type ConditionRating, type EquipmentUnit, type UnitStatus,
} from '../advanced/advanced-models';
import { ConditionCheck, type ConditionResult } from '../condition/condition-check';
import { qrDataUrl } from './qr-code';

interface ProductSummary {
  product: Product;
  balance: InventoryBalance | null;
  units: EquipmentUnit[];
  counts: Record<UnitStatus, number>;
}

/** Barcode detection exists in some browsers only (not in the TS DOM types). */
declare const BarcodeDetector: { new (o?: { formats: string[] }): { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> } } | undefined;

@Component({
  selector: 'app-equipment-tracking',
  imports: [FormsModule, RouterLink, AdvancedDataNote, ConditionCheck, UiPageHeader],
  templateUrl: './equipment-tracking.html',
  styleUrl: '../advanced/advanced.css',
  styles: `
    .labels { display: grid; gap: var(--space-4); grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); }
    .label { text-align: center; padding: var(--space-3); border: 1px dashed var(--border); border-radius: var(--radius-md); }
    .label img { inline-size: 132px; block-size: 132px; }
    .label p { font-family: var(--font-mono); font-size: var(--text-sm); }
    .unit-head { display: grid; grid-template-columns: auto 1fr; gap: var(--space-4); align-items: start; }
    tr.picked { background: var(--surface-warm); box-shadow: inset 3px 0 0 var(--fg); }
    @media print {
      .labels { grid-template-columns: repeat(4, 1fr); }
    }
  `,
})
export class EquipmentTrackingPage {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(AdvancedStore);
  private readonly session = inject(AdvancedSession);
  private readonly productsApi = inject(ProductsApi);
  private readonly inventory = inject(InventoryApi);
  private readonly rentalsApi = inject(RentalsApi);

  protected readonly companyId = signal<string | null>(null);
  protected readonly products = signal<Product[]>([]);
  protected readonly balances = signal<Map<string, InventoryBalance>>(new Map());
  protected readonly rentals = signal<Rental[]>([]);
  protected readonly units = signal<EquipmentUnit[]>([]);
  protected readonly state = signal<'loading' | 'ready' | 'noCompany' | 'error'>('loading');
  protected readonly busy = signal('');
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly selectedId = signal<string | null>(null);
  protected readonly labelsFor = signal<string | null>(null);
  protected readonly canScan = typeof BarcodeDetector !== 'undefined';
  protected readonly statusLabels = UNIT_STATUS_LABELS;
  protected readonly conditionLabels = CONDITION_LABELS;
  protected readonly ratings = Object.keys(CONDITION_LABELS) as ConditionRating[];
  protected readonly statuses = Object.keys(UNIT_STATUS_LABELS) as UnitStatus[];

  // Filters
  protected readonly filterProduct = signal('');
  protected readonly filterStatus = signal('');
  protected search = signal('');

  // Forms
  protected addForm = { productId: '', count: 1 as number | null, location: '', condition: 'good' as ConditionRating, notes: '' };
  protected lookup = '';
  protected action = { rentalId: '', location: '', condition: 'good' as ConditionRating, note: '' };
  /** Condition handed over from the AI Condition Checker page (brief 11). */
  protected readonly pendingCondition = signal<{ productId: string; rating: ConditionRating; note: string } | null>(null);

  protected readonly summaries = computed<ProductSummary[]>(() =>
    this.products().map((product) => {
      const units = this.units().filter((u) => u.productId === product.id);
      const counts = { inStock: 0, rented: 0, maintenance: 0, retired: 0 } as Record<UnitStatus, number>;
      units.forEach((u) => counts[u.status]++);
      return { product, balance: this.balances().get(product.id) ?? null, units, counts };
    }),
  );
  protected readonly filteredUnits = computed(() => {
    const q = this.search().trim().toLowerCase();
    const product = this.filterProduct();
    const status = this.filterStatus();
    return this.units()
      .filter((u) => (!product || u.productId === product) && (!status || u.status === status))
      .filter((u) => !q || u.assetTag.toLowerCase().includes(q) || u.location.toLowerCase().includes(q) || this.productName(u.productId).toLowerCase().includes(q))
      .sort((a, b) => a.assetTag.localeCompare(b.assetTag, undefined, { numeric: true }));
  });
  protected readonly selected = computed(() => this.units().find((u) => u.id === this.selectedId()) ?? null);
  protected readonly selectedQr = computed(() => {
    const u = this.selected();
    return u ? qrDataUrl(this.tagLink(u.assetTag)) : '';
  });
  /** Rentals this unit could be handed over for: same product, approved or delivered, not ended. */
  protected readonly handoverRentals = computed(() => {
    const u = this.selected();
    if (!u) return [];
    const today = todayIso();
    return this.rentals().filter((r) => r.productId === u.productId && (r.status === 'approved' || r.status === 'delivered') && r.endDate >= today);
  });
  protected readonly labelSheet = computed(() => {
    const productId = this.labelsFor();
    if (!productId) return [];
    return this.units()
      .filter((u) => u.productId === productId && u.status !== 'retired')
      .map((u) => ({ tag: u.assetTag, qr: qrDataUrl(this.tagLink(u.assetTag), 4) }));
  });

  constructor() {
    void this.load();
  }

  protected productName(id: string): string {
    return this.products().find((p) => p.id === id)?.name ?? `Product ${id}`;
  }

  /** What the QR code holds: a link that opens this unit on this page. */
  protected tagLink(tag: string): string {
    return `${location.origin}/company/equipment?tag=${encodeURIComponent(tag)}`;
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    try {
      const companyId = await this.session.companyId();
      this.companyId.set(companyId);
      if (!companyId) {
        this.state.set('noCompany');
        return;
      }
      const [products, inventory, rentals, units] = await Promise.all([
        firstValueFrom(this.productsApi.list({ companyId })),
        firstValueFrom(this.inventory.readCompany(companyId).pipe(catchError(() => of(null)))),
        firstValueFrom(this.rentalsApi.listByCompany(companyId).pipe(catchError(() => of([] as Rental[])))),
        firstValueFrom(this.store.list<EquipmentUnit>('equipment-units', { companyId })),
      ]);
      this.products.set(products);
      this.balances.set(new Map((inventory?.rows ?? []).map((row) => [row.product.id, row])));
      this.rentals.set(rentals);
      this.units.set(units);
      this.state.set('ready');
      this.readQuery();
    } catch {
      this.state.set('error');
    }
  }

  private readQuery(): void {
    const q = this.route.snapshot.queryParamMap;
    const tag = q.get('tag');
    if (tag) this.find(tag);
    const productId = q.get('product') ?? '';
    const rating = q.get('condition') as ConditionRating | null;
    // From Inventory Management (page 44): `?product=<id>` alone opens the page filtered to it.
    if (productId && !rating) {
      this.filterProduct.set(productId);
      this.addForm.productId = productId;
    }
    if (productId && rating && rating in CONDITION_LABELS) {
      this.pendingCondition.set({ productId, rating, note: (q.get('note') ?? '').slice(0, 900) });
      this.filterProduct.set(productId);
      this.addForm.productId = productId;
      this.addForm.condition = rating;
    }
  }

  // ---- Lookup and scanning ----

  protected find(raw: string): void {
    this.error.set('');
    let tag = raw.trim();
    try {
      if (/^https?:\/\//i.test(tag)) tag = new URL(tag).searchParams.get('tag') ?? tag;
    } catch {
      /* not a URL: use as typed */
    }
    const unit = this.units().find((u) => u.assetTag.toLowerCase() === tag.toLowerCase());
    if (!unit) {
      this.error.set(tag ? `No unit with the tag "${tag}" belongs to your company.` : 'Type or scan an asset tag.');
      return;
    }
    this.open(unit);
  }

  protected async scanPhoto(event: Event): Promise<void> {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file || typeof BarcodeDetector === 'undefined') return;
    try {
      const bitmap = await createImageBitmap(file);
      const codes = await new BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13'] }).detect(bitmap);
      bitmap.close();
      if (!codes.length) {
        this.error.set('No QR code or barcode was found in that photo. Try a closer, sharper photo.');
        return;
      }
      this.find(codes[0].rawValue);
    } catch {
      this.error.set('The photo could not be scanned.');
    }
  }

  protected open(unit: EquipmentUnit): void {
    this.selectedId.set(unit.id);
    this.action = { rentalId: '', location: unit.location, condition: unit.condition, note: '' };
    this.notice.set('');
  }

  // ---- Adding units ----

  protected async addUnits(): Promise<void> {
    const f = this.addForm;
    const companyId = this.companyId();
    this.error.set('');
    this.notice.set('');
    if (!companyId) return;
    const product = this.products().find((p) => p.id === f.productId);
    if (!product) return void this.error.set('Choose a product.');
    if (!isWholeQuantity(f.count) || f.count! > 50) return void this.error.set('Add between 1 and 50 units at a time.');
    if (!f.location.trim()) return void this.error.set('Enter where the units are stored.');
    if (f.location.length > 80 || f.notes.length > 300) return void this.error.set('Keep the location under 80 and the notes under 300 characters.');
    const existing = this.units().filter((u) => u.productId === product.id && u.status !== 'retired').length;
    const stock = Number(product.quantity) || 0;
    if (existing + f.count! > stock) {
      return void this.error.set(
        `${product.name} has ${stock} in stock (set in Manage Products) and ${existing} tracked units. You can add at most ${Math.max(0, stock - existing)} more.`,
      );
    }
    this.busy.set('add');
    try {
      const prefix = `EV-${companyId}-${product.id}-`;
      let seq = this.units()
        .filter((u) => u.assetTag.startsWith(prefix))
        .reduce((max, u) => Math.max(max, Number(u.assetTag.slice(prefix.length)) || 0), 0);
      const at = new Date().toISOString();
      const created: EquipmentUnit[] = [];
      for (let i = 0; i < f.count!; i++) {
        seq++;
        created.push(
          await firstValueFrom(
            this.store.create<EquipmentUnit>('equipment-units', {
              companyId,
              productId: product.id,
              assetTag: `${prefix}${String(seq).padStart(4, '0')}`,
              location: f.location.trim(),
              condition: f.condition,
              status: 'inStock',
              currentRentalId: null,
              notes: f.notes.trim(),
              history: [{ at, action: 'Registered', note: `${CONDITION_LABELS[f.condition]} · ${f.location.trim()}` }],
            }),
          ),
        );
      }
      this.units.update((list) => [...list, ...created]);
      this.labelsFor.set(product.id);
      this.notice.set(`${created.length} unit${created.length === 1 ? '' : 's'} added. Print the QR labels below and stick them on the items.`);
      this.addForm = { ...this.addForm, count: 1, notes: '' };
    } catch {
      this.error.set('Some units were not saved. Refresh to see which ones exist, then try again.');
    } finally {
      this.busy.set('');
    }
  }

  // ---- Unit actions ----

  private async change(label: string, unit: EquipmentUnit, changes: Partial<EquipmentUnit>, action: string, note: string, done: string): Promise<void> {
    this.busy.set(label);
    this.error.set('');
    this.notice.set('');
    try {
      const fresh = await firstValueFrom(this.store.get<EquipmentUnit>('equipment-units', unit.id));
      if (!fresh) throw new Error('This unit no longer exists.');
      if (fresh.status !== unit.status) throw new Error(`This unit changed meanwhile (now ${UNIT_STATUS_LABELS[fresh.status]}). Check it again.`);
      const history = [...fresh.history, { at: new Date().toISOString(), action, note }].slice(-50);
      const saved = await firstValueFrom(this.store.update<EquipmentUnit>('equipment-units', unit.id, { ...changes, history }));
      this.units.update((list) => list.map((u) => (u.id === saved.id ? saved : u)));
      this.action = { rentalId: '', location: saved.location, condition: saved.condition, note: '' };
      this.notice.set(done);
    } catch (e) {
      this.error.set((e as Error).message || 'The change was not saved. Try again.');
      void this.load();
    } finally {
      this.busy.set('');
    }
  }

  protected handOver(unit: EquipmentUnit): Promise<void> | void {
    const rental = this.rentals().find((r) => r.id === this.action.rentalId);
    if (!rental) return void this.error.set('Choose the rental this unit goes out for.');
    if (unit.status !== 'inStock') return void this.error.set('Only units in stock can be handed over.');
    if (unit.condition === 'damaged') return void this.error.set("Damaged units can't be rented out. Send it to maintenance first.");
    const out = this.units().filter((u) => u.currentRentalId === rental.id && u.status === 'rented').length;
    if (out >= rental.quantity) return void this.error.set(`Rental #${rental.id} is for ${rental.quantity} unit(s), and ${out} are already handed over.`);
    return this.change('handover', unit, { status: 'rented', currentRentalId: rental.id }, 'Handed over',
      `Rental #${rental.id} (${rental.startDate} → ${rental.endDate})${this.action.note.trim() ? ' · ' + this.action.note.trim() : ''}`,
      `Handed over for rental #${rental.id}. Mark the rental as delivered in Manage Rentals.`);
  }

  protected receive(unit: EquipmentUnit): Promise<void> | void {
    if (unit.status !== 'rented') return void this.error.set('This unit is not rented out.');
    if (!this.action.location.trim()) return void this.error.set('Enter where the unit is stored after return.');
    const needsWork = this.action.condition === 'damaged';
    return this.change('return', unit,
      { status: needsWork ? 'maintenance' : 'inStock', currentRentalId: null, condition: this.action.condition, location: this.action.location.trim() },
      'Returned',
      `From rental #${unit.currentRentalId} · ${CONDITION_LABELS[this.action.condition]}${this.action.note.trim() ? ' · ' + this.action.note.trim() : ''}`,
      needsWork ? 'Returned damaged: the unit is now in maintenance.' : 'Returned and back in stock.');
  }

  protected move(unit: EquipmentUnit): Promise<void> | void {
    const to = this.action.location.trim();
    if (!to || to.length > 80) return void this.error.set('Enter the new location (up to 80 characters).');
    if (to === unit.location) return void this.error.set('The unit is already there.');
    return this.change('move', unit, { location: to }, 'Moved', `${unit.location} → ${to}`, `Moved to ${to}.`);
  }

  protected setCondition(unit: EquipmentUnit, rating: ConditionRating, note: string): Promise<void> {
    return this.change('condition', unit, { condition: rating }, 'Condition checked', `${CONDITION_LABELS[rating]}${note ? ' · ' + note : ''}`.slice(0, 900),
      `Condition set to ${CONDITION_LABELS[rating]}.`);
  }

  protected applyPending(unit: EquipmentUnit): void {
    const p = this.pendingCondition();
    if (!p) return;
    void this.setCondition(unit, p.rating, p.note).then(() => this.pendingCondition.set(null));
  }

  protected useAi(unit: EquipmentUnit, r: ConditionResult): void {
    void this.setCondition(unit, r.rating, [r.summary, ...r.findings].join(' · '));
  }

  protected maintenance(unit: EquipmentUnit): Promise<void> | void {
    if (unit.status !== 'inStock') return void this.error.set('Only units in stock can go to maintenance.');
    return this.change('maint', unit, { status: 'maintenance' }, 'Sent to maintenance', this.action.note.trim(), 'Sent to maintenance.');
  }

  protected backInStock(unit: EquipmentUnit): Promise<void> | void {
    return this.change('restock', unit, { status: 'inStock', condition: this.action.condition }, 'Back in stock',
      `${CONDITION_LABELS[this.action.condition]}${this.action.note.trim() ? ' · ' + this.action.note.trim() : ''}`, 'Back in stock.');
  }

  protected retire(unit: EquipmentUnit): Promise<void> | void {
    if (unit.status === 'rented') return void this.error.set('Receive the unit back before retiring it.');
    if (!confirm(`Retire ${unit.assetTag}? It will no longer count as usable stock. Lower the stock in Manage Products if it's gone for good.`)) return;
    return this.change('retire', unit, { status: 'retired' }, 'Retired', this.action.note.trim(), 'Unit retired.');
  }

  protected printLabels(): void {
    window.print();
  }
}
